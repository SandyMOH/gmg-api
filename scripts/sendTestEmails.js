/**
 * Sends a sample of every email to EMAIL_TEST_RECIPIENT. Doesn't touch the database,
 * Arlo or WordPress.
 *
 *   npm run test:emails                  all emails in all languages
 *   npm run test:emails -- fr            French only
 *   npm run test:emails -- approve       approval email only, in all languages
 *   npm run test:emails -- it reject     Italian rejection email only
 */

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

if (!process.env.EMAIL_TEST_RECIPIENT) {
  console.error('Set EMAIL_TEST_RECIPIENT in .env first.');
  process.exit(1);
}

// Always on here, whatever .env says, so these can only go to the test address
process.env.EMAIL_TEST_MODE = 'true';
process.env.REVIEWER_EMAIL = process.env.REVIEWER_EMAIL || 'reviewer@example.com';

const { COURSE_LANGUAGES } = require('../lib/courseCodes');
const { buildApplyLink } = require('../lib/applyLink');
const {
  sendWelcomeEmail, sendFailEmail, sendApprovalEmail, sendRejectionEmail, notifyReviewer,
} = require('../lib/emailSender');

const name = 'Test Applicant';
const email = 'applicant@example.com';
const today = new Date().toISOString().split('T')[0];

const APPLICANT_EMAILS = {
  welcome: (courseCode) => sendWelcomeEmail({ fullName: name, email, uniqueCode: 'TEST', courseCode }),
  fail: (courseCode) => sendFailEmail({ fullName: name, email, arloRegistrationId: 'TEST', courseCode }),
  approve: (courseCode) => sendApprovalEmail({
    name, email, licenseNumber: 'GMG-TXR-TEST', certificationDate: today, inDirectory: true, courseCode,
  }),
  reject: (courseCode) => sendRejectionEmail({
    name, email, reviewerNotes: 'Sample feedback from the reviewer.', newApplyLink: buildApplyLink('TEST', courseCode), courseCode,
  }),
};

const sendReviewerEmail = () => notifyReviewer({
  name, email, phone_number: '0400 000 000', company: 'Test Company', address: '1 Test Street',
  city: 'Brisbane', state: 'Queensland', post_code: '4000', unique_code: 'TEST',
}, 'TEST');

async function main() {
  const args = process.argv.slice(2).map((arg) => arg.toLowerCase());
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

  console.log(`Sending ${jobs.length} test email(s) to ${process.env.EMAIL_TEST_RECIPIENT}\n`);

  let failed = 0;
  for (const { label, send } of jobs) {
    const result = await send();
    if (!result.sent) failed++;
    console.log(`${result.sent ? 'OK    ' : 'FAILED'} ${label}${result.sent ? '' : ` - ${result.error}`}`);
  }

  console.log(`\n${jobs.length - failed} sent, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main();
