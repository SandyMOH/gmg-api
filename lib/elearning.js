/**
 * elearning.js
 *
 * Works out from an Arlo registration how far someone has got with the eLearning.
 */

const { elementText } = require('./registrationStatus');

const ELEARNING_LINK = 'https://graphenemanufacturinggroup.arlo.co/w/portal/elearnings';

// In order: someone only ever moves forward
const ELEARNING_STATUSES = ['not_started', 'in_progress', 'passed'];

// THE rule for "passed the eLearning". Change it here and nowhere else.
// From real Arlo data: a pass sets Outcome=Pass, usually with Status=Completed and a
// CompletedDateTime, but Outcome=Pass also shows up on registrations still PendingApproval.
function isElearningPassed(registration) {
  const outcome = elementText(registration.Outcome);
  if (outcome === 'Fail') return false;
  if (outcome === 'Pass') return true;
  return (
    elementText(registration.Status) === 'Completed' ||
    Boolean(elementText(registration.CompletedDateTime)) ||
    Boolean(elementText(registration.CertificateSentDateTime))
  );
}

function getElearningStatus(registration) {
  if (isElearningPassed(registration)) return 'passed';

  const started =
    Number(elementText(registration.ProgressPercent)) > 0 ||
    /^in\s?progress$/i.test(elementText(registration.ProgressStatus) || '') ||
    elementText(registration.Outcome) === 'Fail';
  return started ? 'in_progress' : 'not_started';
}

function furthestStatus(statuses) {
  return ELEARNING_STATUSES[Math.max(0, ...statuses.map((s) => ELEARNING_STATUSES.indexOf(s)))];
}

// The "passed" emails: off until we know isElearningPassed matches what Arlo really sends.
// Off = the welcome email has every step, including the submission link.
// On  = the welcome email only covers the eLearning; the rest comes in the "Next steps" email.
function elearningEmailsEnabled() {
  return process.env.ELEARNING_EMAILS_ENABLED === 'true';
}

// Our welcome email: WELCOME_EMAIL_ENABLED=false stops it, leaving Arlo's own eLearning email.
// Only with the "passed" emails on: otherwise the welcome email is how applicants get their
// submission link, so it's still sent.
function welcomeEmailEnabled() {
  return process.env.WELCOME_EMAIL_ENABLED !== 'false' || !elearningEmailsEnabled();
}

// The gate: applicants must pass the eLearning before they can upload, submit or be approved.
// On unless REQUIRE_ELEARNING_BEFORE_SUBMISSION=false. Keep it off until isElearningPassed
// is known to match what Arlo sends, or nobody can submit.
function elearningGateEnabled() {
  return process.env.REQUIRE_ELEARNING_BEFORE_SUBMISSION !== 'false';
}

const ELEARNING_REQUIRED_MESSAGE = 'Please complete the Spray Academy eLearning first';

// Whether the gate stops this applicant. Takes a row from getSubmission / getSubmissionByCode
function elearningRequired(submission) {
  return elearningGateEnabled() && submission.elearning_status !== 'passed';
}

module.exports = {
  ELEARNING_LINK, ELEARNING_REQUIRED_MESSAGE, isElearningPassed, getElearningStatus, furthestStatus,
  elearningEmailsEnabled, welcomeEmailEnabled, elearningGateEnabled, elearningRequired,
};
