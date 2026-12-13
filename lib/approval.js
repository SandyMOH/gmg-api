/**
 * approval.js
 *
 * Approving an application: certificate number, PDF certificate, directory listing and the
 * "You're certified" email. Each step is recorded once done, so approving again (a retry,
 * or a double click) only does the steps still missing: no second number, PDF or email.
 */

const { log } = require('./logger');
const db = require('./db');
const { uploadCertificate } = require('./storage');
const { generateCertificatePdf, certificateFileName } = require('./certificate');
const { sendApprovalEmail, sendErrorAlert, submissionAlertData } = require('./emailSender');
const { elearningRequired } = require('./elearning');
const { wp, geocoder } = require('./clients');

const LOCK_TIMEOUT_SECONDS = 120;

// Approve and reject take the same lock, so they can't run on one submission at once
const reviewLockName = (submissionId) => `review:${submissionId}`;

/**
 * Approves a submitted application, or finishes an approval that didn't complete.
 * @returns {object} { ok, status, error } on refusal; otherwise { ok, licenseNumber,
 *   certificationDate, steps, complete } - complete is false if a step failed (alerts sent)
 */
async function approveSubmission(submissionId, reviewerNotes) {
  return db.withLock(reviewLockName(submissionId), LOCK_TIMEOUT_SECONDS, async () => {
    let submission = await db.getSubmission(submissionId);
    if (!submission) return { ok: false, status: 404, error: 'Submission not found' };

    if (submission.status === 'submitted') {
      if (elearningRequired(submission)) {
        return { ok: false, status: 400, error: "The applicant hasn't passed the Spray Academy eLearning yet" };
      }
      // Number first: if anything fails after this, a retry reuses it
      await db.assignLicenseNumber(submission.applicant_id, new Date().toISOString().split('T')[0]);
      await db.updateSubmissionStatus(submissionId, 'approved', reviewerNotes);
      submission = await db.getSubmission(submissionId);
      log(`[APPROVE] Submission ${submissionId} approved: ${submission.license_number}`);
    } else if (submission.status === 'approved') {
      log(`[APPROVE] Submission ${submissionId} already approved: finishing any steps still missing`);
      if (!submission.license_number) {
        await db.assignLicenseNumber(submission.applicant_id, new Date().toISOString().split('T')[0]);
        submission = await db.getSubmission(submissionId);
      }
    } else {
      return { ok: false, status: 400, error: `Cannot review — current status is "${submission.status}"` };
    }

    const steps = await completeApproval(submission);
    const complete = Object.values(steps).every((step) => step !== 'failed');
    return {
      ok: true,
      licenseNumber: submission.license_number,
      certificationDate: submission.certification_date,
      steps,
      complete,
    };
  });
}

// Does each step not yet done. Returns { certificate, directory, email }: 'done' (earlier),
// 'stored' / 'added' / 'sent' (now), 'failed', or for directory 'no_consent'
async function completeApproval(submission) {
  const alertData = submissionAlertData(submission, { status: 'approved', licenseNumber: submission.license_number });
  const fail = async (step, err, what) => {
    log(`[APPROVE] ${step} failed for ${submission.license_number}: ${err.message}`);
    await sendErrorAlert(step, `Application was approved (certificate ${submission.license_number}) but ${what}: ${err.message}. Approve it again to retry.`, alertData).catch(() => {});
    return 'failed';
  };

  // Made when first needed. It's built from the database, so it's the same every time
  let pdf;
  const getPdf = async () => {
    pdf ??= await generateCertificatePdf({
      name: submission.name,
      company: submission.company,
      certificateNumber: submission.license_number,
      certificationDate: submission.certification_date,
    });
    return pdf;
  };

  const steps = {};

  // 1. Keep a copy of the certificate
  if (submission.certificate_url) {
    steps.certificate = 'done';
  } else {
    try {
      const folder = submission.arlo_registration_id || submission.applicant_id;
      const { url } = await uploadCertificate(await getPdf(), certificateFileName(submission.license_number), folder);
      await db.setCertificateUrl(submission.applicant_id, url);
      steps.certificate = 'stored';
    } catch (err) {
      steps.certificate = await fail('Store Certificate', err, 'the certificate PDF was NOT stored');
    }
  }

  // 2. The public directory, if they agreed to be listed
  if (!submission.consent_directory_listing) {
    steps.directory = 'no_consent';
  } else if (submission.directory_added_at) {
    steps.directory = 'done';
  } else {
    try {
      const postId = await addToDirectory(submission);
      await db.markAddedToDirectory(submission.applicant_id, postId);
      steps.directory = 'added';
    } catch (err) {
      steps.directory = await fail('Add to WordPress Directory', err, 'was NOT added to the WordPress directory');
    }
  }

  // 3. Email, with the certificate attached. Last, so it can say whether they're in the directory
  if (submission.certificate_email_sent_at) {
    steps.email = 'done';
  } else {
    try {
      const result = await sendApprovalEmail({
        name: submission.name,
        email: submission.email,
        licenseNumber: submission.license_number,
        certificationDate: submission.certification_date,
        inDirectory: ['done', 'added'].includes(steps.directory),
        courseCode: submission.course_code,
        certificatePdf: await getPdf(),
      });
      if (!result.sent) throw new Error(result.error || 'unknown');
      await db.markCertificateEmailSent(submission.applicant_id);
      steps.email = 'sent';
    } catch (err) {
      steps.email = await fail('Send Approval Email', err, 'the applicant was NOT emailed their certificate');
    }
  }

  return steps;
}

// Adds the applicant to the WordPress directory, or updates them if they're already there
// (e.g. from the old bulk sync). Returns the WordPress post ID.
async function addToDirectory(submission) {
  const gmapLocation = [
    submission.address, submission.suburb, submission.city, submission.state, submission.post_code, submission.country,
  ].filter(Boolean).join(', ');

  const geo = await geocoder.geocode({
    street: submission.address,
    suburb: submission.suburb,
    city: submission.city,
    state: submission.state,
    postCode: submission.post_code,
    country: submission.country,
  });

  const data = {
    title: submission.name,
    arloRegistrationId: submission.arlo_registration_id,
    licenseNumber: submission.license_number,
    phone: submission.phone_number,
    email: submission.email,
    certDate: submission.certification_date,
    company: submission.company,
    streetAddress: submission.address,
    suburb: submission.suburb,
    city: submission.city,
    state: submission.state,
    postCode: submission.post_code,
    country: submission.country,
    displayAddress: submission.address,
    gmapLocation,
    ...(geo ? { lat: geo.lat, lng: geo.lng } : {}),
  };

  const existing = submission.arlo_registration_id ? await wp.findByArloIdLive(submission.arlo_registration_id) : null;
  if (existing) {
    await wp.updateApplicator(existing.id, data);
    log(`[WP] Updated applicator post #${existing.id} for ${submission.license_number}`);
    return existing.id;
  }
  const post = await wp.createApplicator(data);
  log(`[WP] Added ${submission.license_number} to the directory (post #${post.id})`);
  return post.id;
}

module.exports = { approveSubmission, reviewLockName, LOCK_TIMEOUT_SECONDS };
