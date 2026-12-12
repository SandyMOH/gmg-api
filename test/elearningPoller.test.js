const test = require('node:test');
const assert = require('node:assert');
const world = require('./helpers/fakes').setup();
const { handleRegistration } = require('../lib/registrationHandler');
const { pollElearning } = require('../lib/elearningPoller');

const poll = (options) => pollElearning({ delayMs: 0, ...options });

// Registered applicants whose welcome email has gone out
async function register(...ids) {
  for (const id of ids) {
    world.registrations[id] = { Status: 'Approved' };
    await handleRegistration(id);
  }
  world.sent = [];
}

test.beforeEach(() => world.reset());

test('finds people who passed when the webhook was missed', async () => {
  await register('1', '2');
  world.registrations['2'] = { Status: 'Completed' };
  const summary = await poll();
  assert.deepStrictEqual([summary.checked, summary.passed], [2, 1]);
  assert.deepStrictEqual(world.sent, ['next-steps:2']);
});

test('a backfill records who passed without emailing them, then or later', async () => {
  await register('1');
  world.registrations['1'] = { Status: 'Completed' };
  await poll({ backfill: true });
  await poll();
  assert.strictEqual(world.applicants[0].elearning_status, 'passed');
  assert.deepStrictEqual(world.sent, []);
});

test('never sends fail emails, as existing applicants may already have had one', async () => {
  await register('1');
  world.registrations['1'] = { Status: 'Completed', Outcome: 'Fail' };
  await poll();
  assert.deepStrictEqual(world.sent, []);
});

test('stops when Arlo says to slow down', async () => {
  await register('1', '2', '3');
  world.arloError = Object.assign(new Error('Too many requests'), { response: { status: 429 } });
  const summary = await poll();
  assert.strictEqual(summary.errors, 1);
  assert.match(summary.stopped, /rate limit/);
});

test('does not run twice at the same time', async () => {
  await register('1');
  const [first, second] = await Promise.all([poll(), poll()]);
  assert.strictEqual(first.checked, 1);
  assert.strictEqual(second, null);
});
