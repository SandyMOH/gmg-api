const { log } = require('./logger');

const toTitleCase = (str) =>
  str ? str.replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()) : '';
const { arlo } = require('./clients');
const { sendFailEmail, sendWelcomeEmail, sendNextStepsEmail, sendErrorAlert } = require('./emailSender');
const {
  createApplicant, createSubmission, getApplicantsByRegistration, deleteApplicant, updateElearning,
  markWelcomeEmailSent, markNextStepsEmailSent, setFailEmailSent,
} = require('./db');
const { getElearningStatus, furthestStatus, elearningEmailsEnabled, welcomeEmailEnabled } = require('./elearning');
const { elementText } = require('./registrationStatus');
const { withRegistrationLock } = require('./registrationLock');

// Handles an Arlo webhook for a registration. Safe to call any number of times: Arlo sends
// Registration.Updated for every change, and may send the same event more than once.
async function handleRegistration(registrationId) {
  const id = String(registrationId);
  log(`Processing registration ${id}...`);
  if (!/^\d+$/.test(id)) return { ok: false, reason: 'invalid_id' };

  try {
    return await withRegistrationLock(id, () => processRegistration(id));
  } catch (err) {
    log(`  ERROR processing registration ${id}: ${err.message}`);
    await sendErrorAlert('Process Registration', err.message, { arloRegistrationId: id });
    return { ok: false, reason: 'processing_failed', error: err.message };
  }
}

// Re-reads a registration we already have an applicant for (used by the poller).
// Throws if Arlo can't be reached.
async function checkRegistration(registrationId, options) {
  const id = String(registrationId);
  return withRegistrationLock(id, async () => {
    const applicants = await getApplicantsByRegistration(id);
    if (!applicants.length) return { ok: true, action: 'none', reason: 'no_applicant' };

    const reg = await arlo.fetchRegistrationOnly(id);
    if (!reg) return { ok: false, reason: 'no_data' };
    return updateApplicants(id, applicants, reg, options);
  });
}

async function processRegistration(id) {
  let applicants = await getApplicantsByRegistration(id);
  const isNew = applicants.length === 0;

  let reg;
  try {
    reg = isNew ? await arlo.fetchRegistration(id) : await arlo.fetchRegistrationOnly(id);
  } catch (err) {
    log(`  ERROR fetching registration ${id}: ${err.message}`);
    if (err.code === 'ARLO_AUTH_FAILED') {
      await sendErrorAlert(
        arlo.authFailureStep(),
        `${arlo.authFailureMessage()} Registration ${id} was not processed — replay it once the token is fixed.`,
        { arloRegistrationId: id }
      );
    } else {
      await sendErrorAlert('Fetch Registration', err.message, { arloRegistrationId: id });
    }
    return { ok: false, reason: 'fetch_failed', error: err.message };
  }

  if (!reg) {
    log(`  No data for registration ${id}`);
    return { ok: false, reason: 'no_data' };
  }

  if (isNew) {
    const data = arlo.extractApplicator(reg);
    if (!data) {
      log(`  No data extracted for registration ${id}`);
      return { ok: false, reason: 'no_data' };
    }

    const name = `${data.firstName} ${data.lastName}`.trim();
    const failed = data.outcome === 'Fail';
    log(`  ${name} | ${data.courseCode} | status: ${data.status} | outcome: ${data.outcome}`);

    if (data.status !== 'Approved' && !failed) {
      return { ok: true, action: 'none', reason: 'no_action_taken', name, email: data.email, courseCode: data.courseCode };
    }

    try {
      const applicantId = await createApplicant({
        arloRegistrationId: id,
        courseCode: data.courseCode,
        name,
        email: data.email,
        phoneNumber: data.phone,
        company: data.company,
        address: data.streetAddress,
        country: toTitleCase(data.country),
        suburb: toTitleCase(data.suburb),
        city: toTitleCase(data.city),
        state: toTitleCase(data.state),
        postCode: data.postCode,
        welcomeEmailPending: !failed && welcomeEmailEnabled(), // failed: they get the fail email instead
      });
      const { id: submissionId } = await createSubmission(applicantId);
      log(`  Created applicant ${applicantId} and submission ${submissionId}`);
    } catch (dbErr) {
      log(`  ERROR creating applicant/submission: ${dbErr.message}`);
      await sendErrorAlert('Create Applicant/Submission (DB)', `Registration was NOT saved to the database, so no email was sent: ${dbErr.message}`, {
        name,
        email: data.email,
        company: data.company,
        courseCode: data.courseCode,
        outcome: data.outcome,
        arloRegistrationId: id,
      });
      return { ok: false, action: 'db_error', error: dbErr.message };
    }

    applicants = await getApplicantsByRegistration(id);
  }

  return updateApplicants(id, applicants, reg, { isNew });
}

/**
 * Brings our records up to date with the Arlo registration and sends any email now due.
 *
 * @param {object[]} applicants - rows for this registration, newest first. More than one only
 *   where an older version of this code created duplicates: all get the status, one the emails
 * @param {object} reg - the Arlo registration
 * @param {boolean} [options.isNew] - the applicant was only just created
 * @param {boolean} [options.nextStepsEmail] - false: don't email people found to have passed
 * @param {boolean} [options.failEmail] - false: don't email people found to have failed
 */
async function updateApplicants(id, applicants, reg, { isNew = false, nextStepsEmail = true, failEmail = true } = {}) {
  if (elementText(reg.Status) === 'Cancelled') return removeCancelled(id, applicants);

  const applicant = applicants[0];
  const failed = elementText(reg.Outcome) === 'Fail';

  // Once passed, always passed: later changes in Arlo don't undo it
  const before = furthestStatus(applicants.map((a) => a.elearning_status));
  const status = furthestStatus([before, getElearningStatus(reg)]);
  const justPassed = status === 'passed' && before !== 'passed';

  // Anyone who has already sent us their photo and video doesn't need to be told to
  const nothingSubmitted = applicants.every((a) => a.submission_status === 'pending');
  const queueNextSteps = justPassed && nextStepsEmail && elearningEmailsEnabled() && nothingSubmitted;

  const certificateSentAt = elementText(reg.CertificateSentDateTime) || null;
  await updateElearning(id, {
    status,
    passedAt: status === 'passed' ? certificateSentAt || elementText(reg.LastModifiedDateTime) || new Date() : null,
    certificateSentAt,
    nextStepsApplicantId: queueNextSteps ? applicant.id : null,
  });
  if (status !== before) log(`  eLearning for registration ${id}: ${before} → ${status}`);

  const nextStepsFor = queueNextSteps ? applicant : applicants.find((a) => a.next_steps_email_pending);
  const actions = [];

  if (nextStepsFor) {
    if (await deliver('Send Next Steps Email', sendNextStepsEmail, nextStepsFor, id, queueNextSteps)) {
      await markNextStepsEmailSent(nextStepsFor.id); // also cancels an unsent welcome
      actions.push('next_steps_email');
    }
  } else if (applicant.welcome_email_pending && !welcomeEmailEnabled()) {
    // Queued before the welcome email was switched off: drop it rather than send it late
    await markWelcomeEmailSent(applicant.id);
    log(`  Welcome email switched off: not sending it for registration ${id}`);
  } else if (applicant.welcome_email_pending) {
    if (await deliver('Send Welcome Email', sendWelcomeEmail, applicant, id, isNew)) {
      await markWelcomeEmailSent(applicant.id);
      actions.push('welcome_email');
    }
  }

  const failEmailSent = applicants.some((a) => a.fail_email_sent_at);
  if (failed && failEmail && !failEmailSent && status !== 'passed') {
    if (await deliver('Send Fail Email', sendFailEmail, applicant, id, true)) {
      await setFailEmailSent(id, true);
      actions.push('fail_email');
    }
  } else if (!failed && failEmailSent) {
    await setFailEmailSent(id, false); // if they fail another attempt, they're told again
  }

  return {
    ok: true,
    action: actions.join(',') || 'none',
    name: applicant.name,
    email: applicant.email,
    courseCode: applicant.course_code,
    outcome: elementText(reg.Outcome) || '',
    elearningStatus: status,
  };
}

// The registration was cancelled in Arlo: delete its applicants, except anyone already approved
async function removeCancelled(id, applicants) {
  let deleted = 0;
  for (const applicant of applicants) {
    if (applicant.submission_status !== 'approved' && await deleteApplicant(applicant.id)) {
      deleted++;
    } else {
      log(`  Registration ${id} was cancelled in Arlo, but ${applicant.name} is already approved: keeping them`);
    }
  }
  if (deleted) log(`  Registration ${id} was cancelled in Arlo: deleted ${applicants[0].name} (${deleted} applicant${deleted > 1 ? 's' : ''})`);

  return {
    ok: true,
    action: deleted ? 'deleted' : 'none',
    reason: 'cancelled',
    name: applicants[0].name,
    email: applicants[0].email,
    courseCode: applicants[0].course_code,
  };
}

// Sends one applicant email; returns whether it was sent. Only the first try alerts anyone:
// unsent welcome and next steps emails are tried again by the hourly poller.
async function deliver(step, send, applicant, arloRegistrationId, isFirstTry) {
  let result;
  try {
    result = await send({
      fullName: applicant.name,
      email: applicant.email,
      uniqueCode: applicant.unique_code,
      courseCode: applicant.course_code,
      arloRegistrationId,
    });
  } catch (err) {
    result = { sent: false, error: err.message };
  }
  if (result.sent) return true;

  const reason = result.error || result.reason || 'unknown';
  log(`  ${step} failed for registration ${arloRegistrationId}: ${reason}`);
  if (isFirstTry) {
    await sendErrorAlert(step, failureMessage(step, reason, result.code), {
      name: applicant.name,
      email: applicant.email,
      company: applicant.company,
      courseCode: applicant.course_code,
      arloRegistrationId,
      submissionId: applicant.submission_id,
    });
  }
  return false;
}

// What the error alert tells the team about an applicant email that wasn't confirmed as sent
function failureMessage(step, reason, code) {
  const retry = step === 'Send Fail Email'
    ? 'It will be sent again the next time Arlo updates this registration'
    : 'It will be sent again within the hour';

  // The connection dropped after the email may already have gone: the mail server can accept it
  // and still close before telling us so. Then a retry means the applicant gets it twice.
  if (code === 'ECONNECTION') {
    return `The applicant is saved, but this email MAY OR MAY NOT have arrived: the connection to the mail server dropped before it confirmed (${reason}). ${retry}, so they may get it twice.`;
  }
  return `The applicant is saved but did NOT get this email: ${reason}. ${retry}.`;
}

// Development only: what would happen if Arlo said this person had passed
async function simulateElearningPassed(registrationId) {
  const id = String(registrationId);
  return withRegistrationLock(id, async () => {
    const applicants = await getApplicantsByRegistration(id);
    if (!applicants.length) return { ok: false, reason: 'no_applicant' };
    return updateApplicants(id, applicants, { Status: 'Completed', Outcome: 'Pass' });
  });
}

module.exports = { handleRegistration, checkRegistration, simulateElearningPassed };
