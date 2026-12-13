const express = require('express');
const router = express.Router();
const { log } = require('../lib/logger');
const { state, MAX_WEBHOOK_HISTORY, pushHistory } = require('../lib/state');
const { handleRegistration } = require('../lib/registrationHandler');
const { pollElearning, isPolling } = require('../lib/elearningPoller');
const { arlo } = require('../lib/clients');
const { logRegistrationStatus, pickRegistrationStatus } = require('../lib/registrationStatus');
const { requireApiSecret, requireAdminSecret } = require('../middleware/apiSecret');

// Backup keep-alive for an external scheduler (Hostinger cron), in case the in-app cron doesn't fire
router.post('/keep-alive', requireApiSecret, async (req, res) => {
  const ok = await arlo.keepAlive('external');
  res.status(ok ? 200 : 500).json({ ok, error: ok ? undefined : arlo.lastAuthError });
});

// Starts the eLearning check that also runs hourly, e.g. from a Hostinger cron job.
// ?backfill=true checks applicants of any age, without emailing those found to have passed.
// Answers straight away, as it can take minutes: the result goes to the log.
router.post('/check-elearning', requireAdminSecret, (req, res) => {
  if (isPolling()) return res.status(409).json({ error: 'A check is already running', ok: false });
  pollElearning({ backfill: req.query.backfill === 'true' });
  res.status(202).json({ ok: true, message: 'Check started. See the log for the result.' });
});

router.get('/api/webhook/history', requireAdminSecret, (req, res) => {
  const limit = Math.min(parseInt(req.query.limit) || 20, MAX_WEBHOOK_HISTORY);
  res.json({ total: state.webhookHistory.length, events: state.webhookHistory.slice(0, limit) });
});

// What Arlo currently says about one registration (same output as scripts/inspect-registration.js)
router.get('/registrations/:id/status', requireAdminSecret, async (req, res) => {
  const { id } = req.params;
  if (!/^\d+$/.test(id)) return res.status(400).json({ error: 'Registration ID must be a number', ok: false });

  try {
    const reg = await arlo.fetchRegistrationOnly(id);
    if (!reg) return res.status(404).json({ error: 'Registration not found', ok: false });
    res.json({ ok: true, registrationId: id, ...pickRegistrationStatus(reg) });
  } catch (err) {
    log(`  ERROR inspecting registration ${id}: ${err.message}`);
    const notFound = err.response?.status === 404;
    res.status(notFound ? 404 : 502).json({ error: notFound ? 'Registration not found' : err.message, ok: false });
  }
});

router.post('/webhook', async (req, res) => {
  log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  log(`Webhook received: ${JSON.stringify(req.body)}`);

  res.status(200).json({ received: true });

  const events = req.body?.events || [];
  if (!events.length) {
    log('  No events in payload');
    return;
  }

  for (const event of events) {
    const { resourceType, type, resourceId } = event;
    log(`  Event: ${resourceType} | ${type} | ID ${resourceId}`);

    if (resourceType !== 'Registration') {
      log('  SKIP: not a Registration event');
      pushHistory(state.webhookHistory, { type: 'skipped', resourceType, eventType: type, resourceId, time: new Date().toISOString(), reason: 'not_registration' }, MAX_WEBHOOK_HISTORY);
      continue;
    }

    if (process.env.ARLO_WEBHOOK_DEBUG === 'true' && type === 'Registration.Updated') {
      await logRegistrationStatus(arlo, resourceId, event);
    }

    const result = await handleRegistration(resourceId);
    pushHistory(state.webhookHistory, { type: 'webhook', resourceType, eventType: type, registrationId: resourceId, time: new Date().toISOString(), result }, MAX_WEBHOOK_HISTORY);
  }

  log('Webhook processing complete');
});

module.exports = router;