/**
 * registrationStatus.js
 *
 * Reads the fields of an Arlo registration that show how far a learner has got.
 * Used to find out what Arlo really sends when someone passes the eLearning.
 */

const { log } = require('./logger');

const STATUS_FIELDS = [
  'Status',
  'Outcome',
  'Grade',
  'ProgressStatus',
  'ProgressPercent',
  'CompletedDateTime',
  'CertificateSentDateTime',
  'LastModifiedDateTime',
];

// Plain value of a parsed XML element. One with attributes is an object, with its text in `_`
function elementText(element) {
  if (element && typeof element === 'object') return element._ ?? '';
  return element;
}

// fields: the values of STATUS_FIELDS. "(not returned)" means Arlo left the field out,
// "(empty)" that it sent the field without a value.
// otherFields: names only, as the values may be personal.
function pickRegistrationStatus(reg) {
  const fields = {};
  for (const name of STATUS_FIELDS) {
    const value = elementText(reg[name]);
    fields[name] = value === undefined ? '(not returned)' : value === '' ? '(empty)' : value;
  }
  const otherFields = Object.keys(reg).filter((key) => key !== '$' && key !== 'Link' && !STATUS_FIELDS.includes(key));
  return { fields, otherFields };
}

// Logs the status fields of a registration. Never throws, so debugging can't break the webhook.
async function logRegistrationStatus(arlo, registrationId, event = {}) {
  try {
    const reg = await arlo.fetchRegistrationOnly(registrationId);
    if (!reg) {
      log(`  [ARLO DEBUG] Registration ${registrationId}: not found`);
      return;
    }
    const { fields, otherFields } = pickRegistrationStatus(reg);
    log(`  [ARLO DEBUG] Registration ${registrationId} | event ${event.id ?? '?'} at ${event.dateTime ?? '?'} | ${JSON.stringify(fields)} | other fields: ${otherFields.join(', ')}`);
  } catch (err) {
    log(`  [ARLO DEBUG] Could not read registration ${registrationId}: ${err.message}`);
  }
}

module.exports = { STATUS_FIELDS, elementText, pickRegistrationStatus, logRegistrationStatus };
