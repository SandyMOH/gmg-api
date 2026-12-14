// Loads the registration handler with Arlo, the database and email replaced by fakes, so a
// test can't reach anything real.

function replaceModule(path, exports) {
  const file = require.resolve(path);
  require.cache[file] = { id: file, filename: file, loaded: true, exports };
}

function setup() {
  const world = {
    registrations: {}, // Arlo: ID → registration
    applicants: [],    // rows as returned by getApplicantsByRegistration
    sent: [],          // emails sent: 'welcome:<registration ID>'
    alerts: [],
    alertMessages: [],
    emailWorks: true,
    emailError: { error: 'SMTP is down' }, // what a failed send returns
    arloError: null,
  };

  const arlo = {
    fetchRegistration: async (id) => {
      if (world.arloError) throw world.arloError;
      await new Promise((r) => setTimeout(r, 5)); // long enough for races to show
      return world.registrations[id] || null;
    },
    extractApplicator: (reg) => ({
      firstName: 'Test', lastName: 'Applicant', email: 'a@example.com', courseCode: 'SPRA1-OA-001',
      status: reg.Status || '', outcome: reg.Outcome || '',
    }),
    authFailureStep: () => 'Arlo Authentication Failed',
    authFailureMessage: () => 'The token is dead.',
  };
  arlo.fetchRegistrationOnly = arlo.fetchRegistration;

  const byId = (id) => world.applicants.find((a) => a.id === id);
  const byRegistration = (id) => world.applicants.filter((a) => a.registration === id);
  const db = {
    withLock: (name, timeout, fn) => fn(),
    getApplicantsByRegistration: async (id) => byRegistration(id).map((a) => ({ ...a })),
    createApplicant: async (data) => {
      const id = `applicant-${world.applicants.length + 1}`;
      world.applicants.push({
        id, registration: data.arloRegistrationId, name: data.name, email: data.email, course_code: data.courseCode,
        elearning_status: 'not_started', submission_status: 'pending', unique_code: `code-${id}`,
        welcome_email_pending: data.welcomeEmailPending ? 1 : 0, next_steps_email_pending: 0, fail_email_sent_at: null,
      });
      return id;
    },
    createSubmission: async () => ({ id: 'submission', uniqueCode: 'code' }),
    deleteApplicant: async (id) => {
      if (byId(id).submission_status === 'approved') return false;
      world.applicants = world.applicants.filter((a) => a.id !== id);
      return true;
    },
    updateElearning: async (id, { status, nextStepsApplicantId }) => {
      for (const a of byRegistration(id)) {
        a.elearning_status = status;
        if (a.id === nextStepsApplicantId) a.next_steps_email_pending = 1;
      }
    },
    markWelcomeEmailSent: async (id) => { byId(id).welcome_email_pending = 0; },
    markNextStepsEmailSent: async (id) => Object.assign(byId(id), { next_steps_email_pending: 0, welcome_email_pending: 0 }),
    setFailEmailSent: async (id, sent) => byRegistration(id).forEach((a) => { a.fail_email_sent_at = sent ? 'now' : null; }),
    getRegistrationsToCheck: async () => [...new Set(world.applicants.map((a) => a.registration))],
  };

  const send = (type) => async ({ arloRegistrationId }) => {
    if (!world.emailWorks) return { sent: false, ...world.emailError };
    world.sent.push(`${type}:${arloRegistrationId}`);
    return { sent: true };
  };

  replaceModule('../../lib/clients', { arlo });
  replaceModule('../../lib/db', db);
  replaceModule('../../lib/emailSender', {
    sendWelcomeEmail: send('welcome'),
    sendNextStepsEmail: send('next-steps'),
    sendFailEmail: send('fail'),
    sendErrorAlert: async (step, message) => {
      world.alerts.push(step);
      world.alertMessages.push(message);
    },
  });

  // Back to a clean state, with the "passed" emails switched on
  world.reset = () => {
    Object.assign(world, {
      registrations: {}, applicants: [], sent: [], alerts: [], alertMessages: [],
      emailWorks: true, emailError: { error: 'SMTP is down' }, arloError: null,
    });
    process.env.ELEARNING_EMAILS_ENABLED = 'true';
    delete process.env.WELCOME_EMAIL_ENABLED;
  };
  world.reset();
  return world;
}

module.exports = { setup };
