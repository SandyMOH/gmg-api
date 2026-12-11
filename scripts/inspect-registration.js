/**
 * Prints what Arlo says about one registration's status and progress. Read-only.
 *
 *   node scripts/inspect-registration.js <registrationId>
 *
 * Run it on the server. Arlo's refresh token is single-use, so running this against a
 * copy of the production database uses up the token production needs.
 */

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const ArloClient = require('../lib/arloClient');
const { closePool } = require('../lib/db');
const { pickRegistrationStatus } = require('../lib/registrationStatus');

async function main() {
  const args = process.argv.slice(2);
  const id = args.find((arg) => !arg.startsWith('--'));

  if (!/^\d+$/.test(id || '')) {
    console.error('Usage: node scripts/inspect-registration.js <registrationId>');
    process.exitCode = 1;
    return;
  }

  if (process.env.NODE_ENV !== 'production' && !args.includes('--force')) {
    console.error(
      'Not running: NODE_ENV is not "production".\n' +
      'If this database holds a copy of the production Arlo token, running here would break production.\n' +
      'Add --force if it has its own token, or use GET /api/arlo/registrations/<id>/status instead.'
    );
    process.exitCode = 1;
    return;
  }

  // Not lib/clients: that also starts the keep-alive cron
  const arlo = new ArloClient({
    clientId: process.env.ARLO_CLIENT_ID,
    clientSecret: process.env.ARLO_CLIENT_SECRET,
    platform: process.env.ARLO_PLATFORM,
  });

  try {
    const reg = await arlo.fetchRegistrationOnly(id);
    if (!reg) throw new Error('not found');

    const { fields, otherFields } = pickRegistrationStatus(reg);
    console.log(`\nRegistration ${id}`);
    for (const [name, value] of Object.entries(fields)) console.log(`  ${name.padEnd(24)} ${value}`);
    console.log(`\nOther fields Arlo returned: ${otherFields.join(', ') || 'none'}`);
  } catch (err) {
    console.error(`Could not read registration ${id}: ${err.message}`);
    process.exitCode = 1;
  } finally {
    await closePool();
  }
}

main();
