const test = require('node:test');
const assert = require('node:assert');
const { isElearningPassed, getElearningStatus, furthestStatus } = require('../lib/elearning');

const CASES = [
  // registration, expected status
  [{ Status: 'Approved' }, 'not_started'],
  [{ Status: 'Approved', ProgressPercent: '0' }, 'not_started'],
  [{ Status: 'Approved', ProgressPercent: '40' }, 'in_progress'],
  [{ Status: 'Approved', ProgressStatus: 'InProgress' }, 'in_progress'],
  [{ Status: 'Approved', Outcome: 'Pass' }, 'passed'],
  [{ Status: 'PendingApproval', Outcome: 'Pass' }, 'passed'], // seen in Arlo (registration 31)
  [{ Status: 'Approved', CompletedDateTime: '2026-08-20T02:56:29' }, 'passed'],
  [{ Status: 'Approved', CompletedDateTime: '' }, 'not_started'],
  [{ Status: 'Approved', Outcome: 'Fail' }, 'in_progress'],
  [{ Status: 'Cancelled' }, 'not_started'],
  [{ Status: 'Completed' }, 'passed'],
  [{ Status: 'Completed', Outcome: 'Pass' }, 'passed'],
  [{ Status: 'Completed', Outcome: 'Fail' }, 'in_progress'],
  [{ Status: 'Approved', CertificateSentDateTime: '2026-12-01T00:00:00Z' }, 'passed'],
  [{ Status: 'Approved', CertificateSentDateTime: '2026-12-01T00:00:00Z', Outcome: 'Fail' }, 'in_progress'],
  // Empty XML elements, which the parser turns into '' or an object
  [{ Status: 'Approved', CertificateSentDateTime: '', Outcome: '' }, 'not_started'],
  [{ Status: 'Approved', CertificateSentDateTime: { $: { 'i:nil': 'true' } } }, 'not_started'],
];

for (const [registration, expected] of CASES) {
  test(`${JSON.stringify(registration)} → ${expected}`, () => {
    assert.strictEqual(getElearningStatus(registration), expected);
    assert.strictEqual(isElearningPassed(registration), expected === 'passed');
  });
}

test('furthestStatus only moves forward', () => {
  assert.strictEqual(furthestStatus(['passed', 'in_progress']), 'passed');
  assert.strictEqual(furthestStatus([]), 'not_started');
});
