/**
 * Sends a sample of every email to EMAIL_TEST_RECIPIENT, or with --preview saves them as
 * HTML files in previews/ instead. Doesn't touch the database, Arlo or WordPress.
 *
 *   npm run test:emails                  all emails in all languages
 *   npm run test:emails -- fr            French only
 *   npm run test:emails -- approve       approval email only, in all languages
 *   npm run test:emails -- it reject     Italian rejection email only
 *   npm run preview:emails               save them all, sending nothing (same options)
 *
 * "welcome" is the email as sent when ELEARNING_EMAILS_ENABLED=true, "welcome-old" when not.
 */

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const PREVIEW = process.argv.includes('--preview');
let previewed = null; // the last email "sent" in preview mode

if (PREVIEW) {
  // Nothing can be sent: replace the mailer before emailSender gets to it
  require('nodemailer').createTransport = () => ({
    sendMail: async (email) => { previewed = email; return { messageId: 'preview' }; },
  });
  process.env.EMAIL_TEST_MODE = 'false'; // no "test mode" banner
  process.env.SMTP_USER = process.env.SMTP_PASSWORD = 'preview';
} else {
  if (!process.env.EMAIL_TEST_RECIPIENT) {
    console.error('Set EMAIL_TEST_RECIPIENT in .env first.');
    process.exit(1);
  }
  // Always on here, whatever .env says, so these can only go to the test address
  process.env.EMAIL_TEST_MODE = 'true';
}
process.env.REVIEWER_EMAIL = process.env.REVIEWER_EMAIL || 'reviewer@example.com';

const fs = require('fs');
const path = require('path');
const { COURSE_LANGUAGES } = require('../lib/courseCodes');
const { buildApplyLink } = require('../lib/applyLink');
const { generateCertificatePdf } = require('../lib/certificate');
const {
  sendWelcomeEmail, sendNextStepsEmail, sendFailEmail, sendApprovalEmail, sendRejectionEmail, notifyReviewer,
} = require('../lib/emailSender');

const name = 'Test Applicant';
const email = 'applicant@example.com';
const today = new Date().toISOString().split('T')[0];

function sendWelcome(elearningEmails, courseCode) {
  process.env.ELEARNING_EMAILS_ENABLED = elearningEmails;
  return sendWelcomeEmail({ fullName: name, email, uniqueCode: 'TEST', courseCode });
}

const APPLICANT_EMAILS = {
  welcome: (courseCode) => sendWelcome('true', courseCode),
  'welcome-old': (courseCode) => sendWelcome('false', courseCode),
  'next-steps': (courseCode) => sendNextStepsEmail({ fullName: name, email, uniqueCode: 'TEST', courseCode }),
  fail: (courseCode) => sendFailEmail({ fullName: name, email, arloRegistrationId: 'TEST', courseCode }),
  approve: async (courseCode) => sendApprovalEmail({
    name, email, licenseNumber: 'GMG-TXR-2026-0001', certificationDate: today, inDirectory: true, courseCode,
    certificatePdf: await generateCertificatePdf({
      name, company: 'Test Company', certificateNumber: 'GMG-TXR-2026-0001', certificationDate: today,
    }),
  }),
  reject: (courseCode) => sendRejectionEmail({
    name, email, reviewerNotes: 'Sample feedback from the reviewer.', newApplyLink: buildApplyLink('TEST', courseCode), courseCode,
  }),
};

const sendReviewerEmail = () => notifyReviewer({
  name, email, phone_number: '0400 000 000', company: 'Test Company', address: '1 Test Street',
  city: 'Brisbane', state: 'Queensland', post_code: '4000', unique_code: 'TEST',
}, 'TEST');

const PREVIEW_DIR = path.join(__dirname, '..', 'previews');

function savePreview(label) {
  fs.mkdirSync(PREVIEW_DIR, { recursive: true });
  const file = path.join(PREVIEW_DIR, label.replace(' ', '-'));
  fs.writeFileSync(`${file}.html`, previewed.html);
  fs.writeFileSync(`${file}.txt`, `Subject: ${previewed.subject}\n\n${previewed.text}`);
  for (const attachment of previewed.attachments || []) {
    fs.writeFileSync(path.join(PREVIEW_DIR, attachment.filename), attachment.content);
  }
}

// One page linking to every preview saved so far
function savePreviewIndex() {
  const links = fs.readdirSync(PREVIEW_DIR)
    .filter((file) => file.endsWith('.html') && file !== 'index.html')
    .sort()
    .map((file) => `<li><a href="${file}">${file.replace('.html', '')}</a> (<a href="${file.replace('.html', '.txt')}">text</a>)</li>`);
  const index = path.join(PREVIEW_DIR, 'index.html');
  fs.writeFileSync(index, `<!DOCTYPE html><meta charset="utf-8"><title>Email previews</title><ul>${links.join('')}</ul>`);
  return index;
}

async function main() {
  const args = process.argv.slice(2).filter((arg) => arg !== '--preview').map((arg) => arg.toLowerCase());
  const allLanguages = Object.values(COURSE_LANGUAGES);
  const allTypes = [...Object.keys(APPLICANT_EMAILS), 'reviewer'];

  const unknown = args.filter((arg) => !allLanguages.includes(arg) && !allTypes.includes(arg));
  if (unknown.length) {
    console.error(`Unknown option: ${unknown.join(', ')}\nUse: ${[...allLanguages, ...allTypes].join(', ')}`);
    process.exit(1);
  }

  const pickedLanguages = args.filter((arg) => allLanguages.includes(arg));
  const pickedTypes = args.filter((arg) => allTypes.includes(arg));

  const jobs = [];
  for (const [courseCode, language] of Object.entries(COURSE_LANGUAGES)) {
    if (pickedLanguages.length && !pickedLanguages.includes(language)) continue;
    for (const [type, send] of Object.entries(APPLICANT_EMAILS)) {
      if (pickedTypes.length && !pickedTypes.includes(type)) continue;
      jobs.push({ label: `${language} ${type}`, send: () => send(courseCode) });
    }
  }
  // One English email whatever the course, so a language on its own leaves it out
  if (pickedTypes.includes('reviewer') || !args.length) {
    jobs.push({ label: 'en reviewer', send: sendReviewerEmail });
  }

  console.log(PREVIEW ? `Saving ${jobs.length} email preview(s)\n` : `Sending ${jobs.length} test email(s) to ${process.env.EMAIL_TEST_RECIPIENT}\n`);

  let failed = 0;
  for (const { label, send } of jobs) {
    const result = await send();
    if (!result.sent) failed++;
    else if (PREVIEW) savePreview(label);
    console.log(`${result.sent ? 'OK    ' : 'FAILED'} ${label}${result.sent ? '' : ` - ${result.error}`}`);
  }

  console.log(`\n${jobs.length - failed} ${PREVIEW ? `saved. Open ${savePreviewIndex()}` : 'sent'}, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main();
