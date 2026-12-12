const express = require('express');
const router = express.Router();
const { log } = require('../lib/logger');
const { state, MAX_WEBHOOK_HISTORY, pushHistory } = require('../lib/state');
const { handleRegistration, simulateElearningPassed } = require('../lib/registrationHandler');
const { sendWelcomeEmail, sendApprovalEmail } = require('../lib/emailSender');
const { arlo } = require('../lib/clients');

router.get('/', async (req, res) => {
  const { id } = req.query;
  if (!id) return res.status(400).json({ error: 'Provide a registration ID: /test?id=32' });

  log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  log(`TEST: manual trigger for registration ${id}`);

  const result = await handleRegistration(id);
  pushHistory(state.webhookHistory, { type: 'test', registrationId: id, time: new Date().toISOString(), result }, MAX_WEBHOOK_HISTORY);

  res.json(result);
});

// Pretends Arlo said this applicant passed the eLearning: /tests/elearning-passed?id=32
router.get('/elearning-passed', async (req, res) => {
  const { id } = req.query;
  if (!id) return res.status(400).json({ error: 'Provide a registration ID: /tests/elearning-passed?id=32' });

  log(`TEST: simulating eLearning passed for registration ${id}`);
  const result = await simulateElearningPassed(id);
  res.status(result.ok ? 200 : 404).json(result);
});

router.get('/arlo-registration', async (req, res) => {
  const id = req.query.id || '35';
  log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  log(`TEST ARLO: fetching registration ${id}`);

  try {
    const raw = await arlo.fetchRegistration(id);
    const extracted = arlo.extractApplicator(raw);
    res.json({ raw, extracted });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/email', async (req, res) => {
  const name = req.query.name || 'Test';
  const courseCode = req.query.course; // picks the email language, e.g. ?course=SPRA2-OA-001
  log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  log(`TEST EMAIL: sending sample to test recipient (name: ${name})`);

  const fullName = `${name} Applicant`;
  const email = 'real-applicant@example.com';
  const result = req.query.type === 'approve'
    ? await sendApprovalEmail({ name: fullName, email, licenseNumber: 'GMG-TXR-TEST', certificationDate: new Date().toISOString(), inDirectory: true, courseCode })
    : await sendWelcomeEmail({ fullName, email, uniqueCode: null, courseCode });
  res.json({ message: 'Test email attempt complete', result });
});

module.exports = router;