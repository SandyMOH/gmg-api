const test = require('node:test');
const assert = require('node:assert');
const express = require('express');

process.env.SESSION_SECRET = 'x'.repeat(40);
process.env.REVIEWER_PASSWORD = 'test';

function replaceModule(path, exports) {
  const file = require.resolve(path);
  require.cache[file] = { id: file, filename: file, loaded: true, exports };
}

// One applicant, with files uploaded and submitted for review
let submission;
const calls = [];
const record = (name) => async () => { calls.push(name); };
replaceModule('../lib/db', {
  getSubmissionByCode: async () => submission,
  getSubmission: async () => submission,
  submitApplication: record('submit'),
  createReviewerToken: async () => ({ token: 't' }),
  addSubmissionImages: async () => [],
  updateSubmissionFiles: record('upload'),
  withLock: (name, timeout, fn) => fn(),
  assignLicenseNumber: async () => 'GMG-TXR-2026-0001',
  setCertificateUrl: async () => {},
  markAddedToDirectory: async () => {},
  markCertificateEmailSent: async () => {},
  updateSubmissionStatus: async (id, status) => { calls.push(status); },
  resetSubmission: async () => 'new-code',
});
replaceModule('../lib/emailSender', {
  notifyReviewer: async () => {}, sendErrorAlert: async () => {}, submissionAlertData: () => ({}),
  sendApprovalEmail: async () => ({ sent: true }), sendRejectionEmail: record('reject'),
});
replaceModule('../lib/storage', {
  uploadFile: async () => ({ url: 'https://example.com/video.mp4' }),
  uploadCertificate: async () => ({ url: 'https://example.com/certificate.pdf' }),
});
replaceModule('../lib/clients', {
  wp: { createApplicator: async () => ({}), findByArloIdLive: async () => null },
  geocoder: { geocode: async () => null },
});
replaceModule('../middleware/reviewerAuth', { requireReviewer: (req, res, next) => next() });

const app = express();
app.use(express.json());
app.use('/api/applicants', require('../routes/applicant'));
app.use('/api/uploads', require('../routes/upload'));
app.use('/api/reviews', require('../routes/review'));

let base;
const server = app.listen(0, () => { base = `http://localhost:${server.address().port}`; });
test.after(() => server.close());

async function call(method, path, body) {
  const options = { method };
  if (body instanceof FormData) options.body = body;
  else if (body) Object.assign(options, { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } });
  const res = await fetch(base + path, options);
  return { status: res.status, body: await res.json() };
}

function uploadVideo() {
  const form = new FormData();
  form.append('submissionId', 'sub-1');
  form.append('fileType', 'video');
  form.append('file', new Blob(['video'], { type: 'video/mp4' }), 'spray.mp4');
  return call('POST', '/api/uploads', form);
}

function applicant(status, elearningStatus) {
  submission = {
    id: 'sub-1', status, unique_code: 'c'.repeat(64), name: 'Test', email: 'a@example.com',
    images: [{ url: 'x' }], video_url: 'x', elearning_status: elearningStatus,
  };
  calls.length = 0;
}

test.beforeEach(() => { delete process.env.REQUIRE_ELEARNING_BEFORE_SUBMISSION; });

test('the submission link says when the eLearning is still required', async () => {
  applicant('pending', 'in_progress');
  const { body } = await call('GET', `/api/applicants/code/${'c'.repeat(64)}`);
  assert.strictEqual(body.elearningRequired, true);
  assert.match(body.elearningLink, /^https:\/\//);

  applicant('pending', 'passed');
  assert.strictEqual((await call('GET', `/api/applicants/code/${'c'.repeat(64)}`)).body.elearningRequired, false);
});

test('before passing, nobody can upload, submit or approve, but rejecting works', async () => {
  applicant('pending', 'not_started');
  assert.strictEqual((await uploadVideo()).status, 403);
  const submit = await call('POST', '/api/applicants/sub-1/submit', { consentDirectoryListing: true });
  assert.deepStrictEqual([submit.status, submit.body.code], [403, 'elearning_required']);

  applicant('submitted', 'in_progress'); // e.g. submitted before the gate existed
  assert.strictEqual((await call('POST', '/api/reviews/sub-1/approve', {})).status, 400);
  assert.strictEqual((await call('POST', '/api/reviews/sub-1/reject', { reviewerNotes: 'x' })).status, 200);
  assert.deepStrictEqual(calls, ['rejected', 'reject']); // nothing approved, submitted or uploaded
});

test('after passing, everything works', async () => {
  applicant('pending', 'passed');
  assert.strictEqual((await uploadVideo()).status, 200);
  assert.strictEqual((await call('POST', '/api/applicants/sub-1/submit', { consentDirectoryListing: true })).status, 200);
  applicant('submitted', 'passed');
  assert.strictEqual((await call('POST', '/api/reviews/sub-1/approve', {})).status, 200);
});

test('REQUIRE_ELEARNING_BEFORE_SUBMISSION=false switches the whole gate off', async () => {
  process.env.REQUIRE_ELEARNING_BEFORE_SUBMISSION = 'false';
  applicant('pending', 'not_started');
  assert.strictEqual((await uploadVideo()).status, 200);
  assert.strictEqual((await call('POST', '/api/applicants/sub-1/submit', { consentDirectoryListing: true })).status, 200);
  applicant('submitted', 'not_started');
  assert.strictEqual((await call('POST', '/api/reviews/sub-1/approve', {})).status, 200);
});
