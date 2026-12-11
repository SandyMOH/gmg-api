/**
 * processor.js
 *
 * The shared core logic for processing Spray Academy registrations.
 *
 * ROUTING:
 *   Pass + no certificate yet  → send congratulations email (no WP post)
 *   Has certificate            → skip. Only reviewer approval adds people to the directory
 *   Fail                       → send fail email [placeholder] (no WP post)
 *   Other (in progress, etc.)  → skip
 */

const { log } = require('./logger');
const { sendWelcomeEmail } = require('./emailSender');
const { isSprayAcademyCourse } = require('./courseCodes');

// ===== Helpers =====

function hasCertificate(data) {
  return data.certDate && data.certDate.trim() !== '';
}

// ===== Fail email placeholder =====
async function sendFailEmail(applicant) {
  // TODO: implement fail email template
  log(`  [EMAIL] FAIL email placeholder - would send to ${applicant.email}`);
  return { sent: false, reason: 'not_implemented_yet' };
}

/**
 * Process one applicator's data.
 *
 * @param {object} data    - extracted applicator data from Arlo
 * @param {object} options - { dryRun, sendEmail }
 * @returns {object} result
 */
async function processApplicator(data, options = {}) {
  const { dryRun = false, sendEmail = true } = options;

  if (!data) {
    return { ok: false, reason: 'no_data' };
  }

  const fullName = `${data.firstName} ${data.lastName}`.trim();

  // ===== FILTER: Spray Academy only =====
  if (!isSprayAcademyCourse(data.courseCode)) {
    log(`  SKIP ${fullName}: not Spray Academy (course: ${data.courseCode || 'none'})`);
    return { ok: true, skipped: true, reason: 'not_spray_academy' };
  }

  // ===== ROUTE based on outcome + certificate =====

  // CASE 1: FAIL → send fail email, do NOT add to WP
  if (data.outcome === 'Fail') {
    log(`  FAIL ${fullName}: outcome is Fail`);

    let emailResult = { sent: false, reason: 'disabled' };
    if (sendEmail && !dryRun) {
      emailResult = await sendFailEmail({
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
      });
    } else if (dryRun) {
      log(`  [DRY RUN] Would send fail email to ${data.email}`);
    }

    return {
      ok: true,
      action: 'fail_email',
      name: fullName,
      email: data.email,
      emailResult,
    };
  }

  // CASE 2: PASS but NO certificate yet → send congrats email, do NOT add to WP
  if (data.outcome === 'Pass' && !hasCertificate(data)) {
    log(`  PASS (no cert yet) ${fullName}: sending congrats email only`);

    let emailResult = { sent: false, reason: 'disabled' };
    if (sendEmail && !dryRun) {
      emailResult = await sendWelcomeEmail({
        fullName,
        email: data.email,
        uniqueCode: null,
        courseCode: data.courseCode,
      });
    } else if (dryRun) {
      log(`  [DRY RUN] Would send congrats email to ${data.email}`);
    }

    return {
      ok: true,
      action: 'congrats_email',
      name: fullName,
      email: data.email,
      emailResult,
    };
  }

  // CASE 3: HAS CERTIFICATE → nothing to do. An Arlo certificate only means the course was
  // completed; people join the WP directory when a reviewer approves their photo and video.
  if (hasCertificate(data)) {
    log(`  SKIP ${fullName}: has a certificate, but only reviewer approval adds to the directory`);
    return { ok: true, skipped: true, reason: 'directory_on_approval_only' };
  }

  // CASE 4: No outcome yet (in progress, not graded) → skip
  log(`  SKIP ${fullName}: no actionable outcome (outcome: ${data.outcome || 'none'}, cert: ${data.certDate ? 'yes' : 'no'})`);
  return { ok: true, skipped: true, reason: 'no_actionable_outcome' };
}

module.exports = { processApplicator, hasCertificate };
