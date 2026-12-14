const test = require('node:test');
const assert = require('node:assert');
const world = require('./helpers/fakes').setup();
const { handleRegistration, checkRegistration } = require('../lib/registrationHandler');

const PASSED = { Status: 'Completed', Outcome: 'Pass' };
const FAILED = { Status: 'Completed', Outcome: 'Fail' };
const APPROVED = { Status: 'Approved' };
const CANCELLED = { Status: 'Cancelled' };

async function arloSays(registration, times = 1) {
  world.registrations['1'] = registration;
  for (let i = 0; i < times; i++) await handleRegistration('1');
}

test.beforeEach(() => world.reset());

test('repeated webhooks create one applicant and send one welcome email', async () => {
  await arloSays(APPROVED, 3);
  assert.strictEqual(world.applicants.length, 1);
  assert.deepStrictEqual(world.sent, ['welcome:1']);
});

test('webhooks arriving at the same time do too', async () => {
  world.registrations['1'] = APPROVED;
  await Promise.all([1, 2, 3, 4].map(() => handleRegistration('1')));
  assert.strictEqual(world.applicants.length, 1);
  assert.deepStrictEqual(world.sent, ['welcome:1']);
});

test('passing sends the next steps email once', async () => {
  await arloSays(APPROVED);
  await arloSays(PASSED, 3);
  assert.strictEqual(world.applicants[0].elearning_status, 'passed');
  assert.deepStrictEqual(world.sent, ['welcome:1', 'next-steps:1']);
});

test('once passed, a later change in Arlo does not undo it or send anything', async () => {
  await arloSays(APPROVED);
  await arloSays(PASSED);
  await arloSays(APPROVED);
  await arloSays(FAILED);
  assert.strictEqual(world.applicants[0].elearning_status, 'passed');
  assert.deepStrictEqual(world.sent, ['welcome:1', 'next-steps:1']);
});

test('the status is tracked but nothing is emailed while the emails are switched off', async () => {
  process.env.ELEARNING_EMAILS_ENABLED = 'false';
  await arloSays(APPROVED);
  await arloSays(PASSED);
  // Switching them on later doesn't email people who had already passed
  process.env.ELEARNING_EMAILS_ENABLED = 'true';
  await arloSays(PASSED);
  assert.strictEqual(world.applicants[0].elearning_status, 'passed');
  assert.deepStrictEqual(world.sent, ['welcome:1']);
});

test('with the welcome email switched off, only the next steps email is sent', async () => {
  process.env.WELCOME_EMAIL_ENABLED = 'false';
  await arloSays(APPROVED, 2);
  assert.strictEqual(world.applicants.length, 1);
  assert.deepStrictEqual(world.sent, []);
  await arloSays(PASSED);
  assert.deepStrictEqual(world.sent, ['next-steps:1']);
});

test('a welcome email still waiting to go out is dropped once it is switched off', async () => {
  world.emailWorks = false;
  await arloSays(APPROVED);
  world.emailWorks = true;
  process.env.WELCOME_EMAIL_ENABLED = 'false';
  await arloSays(APPROVED);
  assert.deepStrictEqual(world.sent, []);
  assert.strictEqual(world.applicants[0].welcome_email_pending, 0);
});

test('the welcome email is still sent while the next steps email is off', async () => {
  // Without the next steps email, the welcome email is how they get their submission link
  process.env.WELCOME_EMAIL_ENABLED = 'false';
  process.env.ELEARNING_EMAILS_ENABLED = 'false';
  await arloSays(APPROVED);
  assert.deepStrictEqual(world.sent, ['welcome:1']);
});

test('cancelling the registration in Arlo deletes the applicant', async () => {
  await arloSays(APPROVED);
  const result = await (world.registrations['1'] = CANCELLED, handleRegistration('1'));
  assert.strictEqual(result.action, 'deleted');
  assert.strictEqual(world.applicants.length, 0);
  // and a webhook for it afterwards creates nothing
  await arloSays(CANCELLED);
  assert.strictEqual(world.applicants.length, 0);
  assert.deepStrictEqual(world.sent, ['welcome:1']);
});

test('someone who has submitted is deleted too when cancelled', async () => {
  await arloSays(APPROVED);
  world.applicants[0].submission_status = 'submitted';
  await arloSays(CANCELLED);
  assert.strictEqual(world.applicants.length, 0);
});

test('an approved applicant is kept when cancelled', async () => {
  await arloSays(APPROVED);
  world.applicants[0].submission_status = 'approved';
  const result = await (world.registrations['1'] = CANCELLED, handleRegistration('1'));
  assert.strictEqual(result.action, 'none');
  assert.strictEqual(world.applicants.length, 1);
});

test('the hourly check deletes a cancelled registration the webhook missed', async () => {
  await arloSays(APPROVED);
  world.registrations['1'] = CANCELLED;
  await checkRegistration('1');
  assert.strictEqual(world.applicants.length, 0);
});

test('someone who has already submitted is not sent next steps', async () => {
  await arloSays(APPROVED);
  world.applicants[0].submission_status = 'submitted';
  await arloSays(PASSED);
  assert.deepStrictEqual(world.sent, ['welcome:1']);
});

test('duplicate applicants all get the status but only one email', async () => {
  await arloSays(APPROVED);
  world.applicants.push({ ...world.applicants[0], id: 'duplicate' });
  await arloSays(PASSED, 2);
  assert.deepStrictEqual(world.applicants.map((a) => a.elearning_status), ['passed', 'passed']);
  assert.deepStrictEqual(world.sent, ['welcome:1', 'next-steps:1']);
});

test('failing sends one fail email per failed attempt', async () => {
  await arloSays(APPROVED);
  await arloSays(FAILED, 3);
  assert.deepStrictEqual(world.sent, ['welcome:1', 'fail:1']);
  await arloSays(APPROVED);
  await arloSays(FAILED);
  assert.deepStrictEqual(world.sent, ['welcome:1', 'fail:1', 'fail:1']);
  await arloSays(PASSED);
  assert.strictEqual(world.sent.at(-1), 'next-steps:1');
});

test('an email that fails is retried, and alerts only once', async () => {
  world.emailWorks = false;
  await arloSays(APPROVED, 3);
  assert.deepStrictEqual(world.alerts, ['Send Welcome Email']);
  world.emailWorks = true;
  await checkRegistration('1');
  assert.deepStrictEqual(world.sent, ['welcome:1']);
});

test('the alert says a failed email was not sent', async () => {
  world.emailWorks = false;
  await arloSays(APPROVED);
  assert.match(world.alertMessages[0], /did NOT get this email: SMTP is down\. It will be sent again within the hour/);
});

test('when the connection drops, the alert says the email may have arrived', async () => {
  world.emailWorks = false;
  world.emailError = { error: 'Connection closed unexpectedly', code: 'ECONNECTION' };
  await arloSays(APPROVED);
  assert.match(world.alertMessages[0], /MAY OR MAY NOT have arrived/);
  assert.match(world.alertMessages[0], /within the hour, so they may get it twice/);
  assert.doesNotMatch(world.alertMessages[0], /did NOT get/);
});

test('next steps that fail are retried, replacing a welcome that never went out', async () => {
  world.emailWorks = false;
  await arloSays(APPROVED);
  await arloSays(PASSED);
  assert.deepStrictEqual(world.alerts, ['Send Welcome Email', 'Send Next Steps Email']);
  world.emailWorks = true;
  await arloSays(PASSED, 2);
  assert.deepStrictEqual(world.sent, ['next-steps:1']);
});

test('a registration that was never approved is ignored', async () => {
  await arloSays({ Status: 'Cancelled' });
  await arloSays(PASSED); // e.g. someone from before this system
  assert.strictEqual(world.applicants.length, 0);
  assert.deepStrictEqual(world.sent, []);
});

test('an Arlo failure raises an alert and changes nothing', async () => {
  world.arloError = new Error('Arlo is down');
  const result = await handleRegistration('1');
  assert.strictEqual(result.ok, false);
  assert.deepStrictEqual(world.alerts, ['Fetch Registration']);
});

test('an ID that is not a number never reaches Arlo', async () => {
  assert.deepStrictEqual(await handleRegistration('1/../contacts'), { ok: false, reason: 'invalid_id' });
});
