const test = require('node:test');
const assert = require('node:assert');

function replaceModule(path, exports) {
  const file = require.resolve(path);
  require.cache[file] = { id: file, filename: file, loaded: true, exports };
}

// One applicant with a submitted application, in a fake database
const world = {};
function reset() {
  Object.assign(world, {
    applicant: {
      license_number: null, certification_date: null, certificate_url: null,
      certificate_email_sent_at: null, directory_added_at: null, elearning_status: 'passed',
    },
    submission: { id: 'sub-1', applicant_id: 'app-1', status: 'submitted', consent_directory_listing: 1 },
    lastNumber: 6,
    fail: {},        // step → error message, to make it fail
    log: [],         // what happened, in order
    wpPosts: [],
  });
}

const locks = new Map();
replaceModule('../lib/db', {
  // A real lock: a second caller waits for the first
  withLock: async (name, timeout, fn) => {
    while (locks.has(name)) await locks.get(name);
    let release;
    locks.set(name, new Promise((r) => { release = r; }));
    try { return await fn(); } finally { locks.delete(name); release(); }
  },
  getSubmission: async () => {
    await new Promise((r) => setTimeout(r, 2));
    return {
      ...world.submission, ...world.applicant, name: 'Test Applicant', email: 'a@example.com',
      company: 'Test Co', arlo_registration_id: '42', course_code: 'SPRA1-OA-001',
    };
  },
  assignLicenseNumber: async (id, date) => {
    if (!world.applicant.license_number) {
      world.applicant.license_number = `GMG-TXR-2026-${String(++world.lastNumber).padStart(4, '0')}`;
      world.applicant.certification_date = date;
      world.log.push('number');
    }
    return world.applicant.license_number;
  },
  updateSubmissionStatus: async (id, status) => { world.submission.status = status; },
  setCertificateUrl: async (id, url) => { world.applicant.certificate_url = url; },
  markAddedToDirectory: async () => { world.applicant.directory_added_at = 'now'; },
  markCertificateEmailSent: async () => { world.applicant.certificate_email_sent_at = 'now'; },
});

const failing = (step, result) => async (...args) => {
  if (world.fail[step]) throw new Error(world.fail[step]);
  world.log.push(step);
  return result(...args);
};
replaceModule('../lib/storage', {
  uploadCertificate: failing('store', () => ({ url: 'https://files.example.com/certificate.pdf' })),
});
replaceModule('../lib/clients', {
  geocoder: { geocode: async () => null },
  wp: {
    findByArloIdLive: async (id) => world.wpPosts.find((post) => post.arloId === id),
    createApplicator: failing('directory', () => { world.wpPosts.push({ id: 7, arloId: '42' }); return { id: 7 }; }),
    updateApplicator: failing('directory update', () => ({})),
  },
});
replaceModule('../lib/emailSender', {
  sendApprovalEmail: async ({ certificatePdf, inDirectory }) => {
    if (world.fail.email) return { sent: false, error: world.fail.email };
    assert.strictEqual(certificatePdf.subarray(0, 5).toString(), '%PDF-');
    world.log.push(inDirectory ? 'email (with directory)' : 'email');
    return { sent: true };
  },
  sendErrorAlert: async (step) => { world.log.push(`alert: ${step}`); },
  submissionAlertData: () => ({}),
});

const { approveSubmission } = require('../lib/approval');

test.beforeEach(reset);

test('approving gives a number, stores the certificate, lists them and emails them', async () => {
  const result = await approveSubmission('sub-1');
  assert.strictEqual(result.licenseNumber, 'GMG-TXR-2026-0007');
  assert.deepStrictEqual(result.steps, { certificate: 'stored', directory: 'added', email: 'sent' });
  assert.strictEqual(result.complete, true);
  assert.deepStrictEqual(world.log, ['number', 'store', 'directory', 'email (with directory)']);
});

test('approving again does nothing more', async () => {
  await approveSubmission('sub-1');
  world.log = [];
  const again = await approveSubmission('sub-1');
  assert.deepStrictEqual(again.steps, { certificate: 'done', directory: 'done', email: 'done' });
  assert.strictEqual(again.licenseNumber, 'GMG-TXR-2026-0007');
  assert.deepStrictEqual(world.log, []);
});

test('a double click gives one number, one certificate and one email', async () => {
  await Promise.all([approveSubmission('sub-1'), approveSubmission('sub-1'), approveSubmission('sub-1')]);
  assert.deepStrictEqual(world.log, ['number', 'store', 'directory', 'email (with directory)']);
});

test('a failed step alerts, and approving again retries only that step', async () => {
  world.fail.email = 'SMTP is down';
  const first = await approveSubmission('sub-1');
  assert.strictEqual(first.complete, false);
  assert.strictEqual(first.steps.email, 'failed');
  assert.ok(world.log.includes('alert: Send Approval Email'));

  delete world.fail.email;
  world.log = [];
  const retry = await approveSubmission('sub-1');
  assert.strictEqual(retry.complete, true);
  assert.deepStrictEqual(world.log, ['email (with directory)']);
});

test('if storage fails, the email still goes out with the certificate', async () => {
  world.fail.store = 'SharePoint and R2 are down';
  const result = await approveSubmission('sub-1');
  assert.deepStrictEqual(result.steps, { certificate: 'failed', directory: 'added', email: 'sent' });
});

test('no directory listing without consent, and the email does not mention it', async () => {
  world.submission.consent_directory_listing = 0;
  const result = await approveSubmission('sub-1');
  assert.strictEqual(result.steps.directory, 'no_consent');
  assert.deepStrictEqual(world.log, ['number', 'store', 'email']);
});

test('someone already in the directory is updated, not added twice', async () => {
  world.wpPosts.push({ id: 3, arloId: '42' });
  await approveSubmission('sub-1');
  assert.ok(world.log.includes('directory update'));
  assert.ok(!world.log.includes('directory'));
});

test('an earlier approval without a certificate can be finished', async () => {
  Object.assign(world.applicant, { license_number: 'GMG-TXR-2026-0002', certification_date: '2026-06-30', directory_added_at: null });
  world.submission.status = 'approved';
  world.wpPosts.push({ id: 3, arloId: '42' }); // the old approval listed them already
  const result = await approveSubmission('sub-1');
  assert.strictEqual(result.licenseNumber, 'GMG-TXR-2026-0002');
  assert.deepStrictEqual(world.log, ['store', 'directory update', 'email (with directory)']);
});

test('refuses applications that are not submitted, or whose applicant has not passed', async () => {
  world.submission.status = 'pending';
  assert.strictEqual((await approveSubmission('sub-1')).status, 400);
  world.submission.status = 'submitted';
  world.applicant.elearning_status = 'in_progress';
  assert.strictEqual((await approveSubmission('sub-1')).status, 400);
  assert.deepStrictEqual(world.log, []);
});
