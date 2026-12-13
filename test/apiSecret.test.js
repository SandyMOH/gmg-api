const test = require('node:test');
const assert = require('node:assert');
const { requireAdminSecret } = require('../middleware/apiSecret');

function call(headers) {
  const result = { status: null, passed: false };
  const res = { status(code) { result.status = code; return this; }, json() {} };
  requireAdminSecret({ headers }, res, () => { result.passed = true; });
  return result;
}

test('admin secret: only the right value in the admin header passes', () => {
  process.env.API_SECRET = 'api-secret';
  process.env.ADMIN_API_SECRET = 'admin-secret';
  assert.strictEqual(call({ 'x-admin-secret': 'admin-secret' }).passed, true);
  assert.strictEqual(call({}).status, 401);
  assert.strictEqual(call({ 'x-admin-secret': 'wrong' }).status, 401);
  // The frontend proxy sends this one for everybody
  assert.strictEqual(call({ 'x-api-secret': 'api-secret' }).status, 401);
});

test('admin secret: blocks everyone when it is not configured', () => {
  delete process.env.ADMIN_API_SECRET;
  assert.deepStrictEqual(call({ 'x-admin-secret': '' }), { status: 500, passed: false });
});
