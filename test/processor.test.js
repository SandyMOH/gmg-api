const test = require('node:test');
const assert = require('node:assert');
const { processApplicator } = require('../lib/processor');
const { getSprayAcademyCodes } = require('../lib/courseCodes');

test('an Arlo certificate alone does not add anyone to the directory', async () => {
  const result = await processApplicator({
    firstName: 'Test', lastName: 'Applicant', email: 'a@example.com',
    courseCode: getSprayAcademyCodes()[0], outcome: 'Pass', certDate: '2026-12-01T00:00:00Z',
  });
  assert.deepStrictEqual(result, { ok: true, skipped: true, reason: 'directory_on_approval_only' });
});
