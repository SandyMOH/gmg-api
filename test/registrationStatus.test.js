const test = require('node:test');
const assert = require('node:assert');
const ArloClient = require('../lib/arloClient');
const { pickRegistrationStatus, logRegistrationStatus } = require('../lib/registrationStatus');

const { parseXml, fetchRegistrationOnly } = ArloClient.prototype;

// An Arlo client that returns the given XML instead of calling Arlo
const fakeArlo = (xml) => ({ parseXml, fetchRegistrationOnly, get: async () => xml });

const XML = `<?xml version="1.0"?>
<Registration xmlns:i="http://www.w3.org/2001/XMLSchema-instance">
  <RegistrationID>62</RegistrationID>
  <Status>Completed</Status>
  <Outcome />
  <Grade i:nil="true" />
  <ProgressPercent>100</ProgressPercent>
  <Comments>private note</Comments>
  <Link rel="x" title="Contact" href="https://example.com" />
</Registration>`;

test('reads status fields, telling missing ones from empty ones', async () => {
  const reg = await fakeArlo(XML).fetchRegistrationOnly('62');
  const { fields } = pickRegistrationStatus(reg);
  assert.strictEqual(fields.Status, 'Completed');
  assert.strictEqual(fields.ProgressPercent, '100');
  assert.strictEqual(fields.Outcome, '(empty)');
  assert.strictEqual(fields.Grade, '(empty)');
  assert.strictEqual(fields.CertificateSentDateTime, '(not returned)');
});

test('lists other fields by name only, never their values', async () => {
  const picked = pickRegistrationStatus(await fakeArlo(XML).fetchRegistrationOnly('62'));
  assert.deepStrictEqual(picked.otherFields, ['RegistrationID', 'Comments']);
  assert.ok(!JSON.stringify(picked).includes('private note'));
});

test('debug logging never throws when Arlo fails', async () => {
  const arlo = { fetchRegistrationOnly: async () => { throw new Error('Arlo is down'); } };
  await logRegistrationStatus(arlo, '62');
});
