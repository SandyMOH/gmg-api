/**
 * elearningPoller.js
 *
 * Fallback for missed Arlo webhooks: every hour, re-checks recent applicants who haven't
 * passed the eLearning, and retries emails that failed to send.
 */

const cron = require('node-cron');
const { log } = require('./logger');
const db = require('./db');
const { checkRegistration } = require('./registrationHandler');

const CHECK_LAST_DAYS = 60;
const DELAY_MS = 300; // between Arlo calls
const MAX_ERRORS_IN_A_ROW = 5;

let running = false;

function startElearningPoller() {
  cron.schedule('15 * * * *', () => pollElearning());
}

function isPolling() {
  return running;
}

/**
 * Never throws. Returns a summary, or null if a check was already running.
 *
 * @param {boolean} [options.backfill] - check applicants of any age, without emailing the
 *   ones found to have passed. For people who registered before we tracked the eLearning.
 */
async function pollElearning({ backfill = false, delayMs = DELAY_MS } = {}) {
  if (running) return null;
  running = true;
  let started = false;
  try {
    // Another server process may be doing the same
    return await db.withLock('elearning-poll', 0, () => {
      started = true;
      return checkAll({ backfill, delayMs });
    });
  } catch (err) {
    log(`[ELEARNING] ${started ? `Check failed: ${err.message}` : 'Check skipped: already running elsewhere, or no database'}`);
    return null;
  } finally {
    running = false;
  }
}

async function checkAll({ backfill, delayMs }) {
  const ids = await db.getRegistrationsToCheck(backfill ? null : CHECK_LAST_DAYS);
  const summary = { checked: 0, passed: 0, errors: 0, total: ids.length, stopped: null };
  let errorsInARow = 0;

  for (const id of ids) {
    try {
      const result = await checkRegistration(id, { nextStepsEmail: !backfill, failEmail: false });
      summary.checked++;
      if (result.elearningStatus === 'passed') summary.passed++;
      errorsInARow = 0;
    } catch (err) {
      summary.errors++;
      errorsInARow++;
      log(`[ELEARNING] Could not check registration ${id}: ${err.message}`);
      if (err.response?.status === 429) summary.stopped = 'Arlo rate limit reached';
      else if (err.code === 'ARLO_AUTH_FAILED') summary.stopped = 'Arlo login failed';
      else if (errorsInARow >= MAX_ERRORS_IN_A_ROW) summary.stopped = `${errorsInARow} errors in a row`;
      if (summary.stopped) break; // the rest wait for the next run
    }
    await new Promise((r) => setTimeout(r, delayMs));
  }

  log(`[ELEARNING] ${backfill ? 'Backfill' : 'Check'}: ${summary.checked} of ${summary.total} checked, ${summary.passed} passed, ${summary.errors} errors${summary.stopped ? ` — stopped: ${summary.stopped}` : ''}`);
  return summary;
}

module.exports = { startElearningPoller, pollElearning, isPolling };
