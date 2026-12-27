'use strict';
process.env.JWT_SECRET = 'test-secret';
process.env.RATE_LIMIT_MAX = '1000';
process.env.EXPOSE_OTP = '1'; // test-only: lets the test read the generated code
const test = require('node:test');
const assert = require('node:assert');
const { startServer } = require('./helpers');

test('signup then verify issues a session token', async (t) => {
  const s = await startServer();
  t.after(() => s.close());
  const signup = await s.post('/api/auth/signup', { phone: '+201234567', name: 'Cust' });
  assert.strictEqual(signup.status, 200);
  assert.match(signup.body.devOtp, /^\d{6}$/);
  const verify = await s.post('/api/auth/login/verify-otp', { phone: '+201234567', otp: signup.body.devOtp });
  assert.strictEqual(verify.status, 200);
  assert.ok(verify.body.token);
});

test('a wrong code is rejected and yields no token', async (t) => {
  const s = await startServer();
  t.after(() => s.close());
  const signup = await s.post('/api/auth/signup', { phone: '+201234500', name: 'C' });
  const wrong = signup.body.devOtp === '000000' ? '111111' : '000000';
  const verify = await s.post('/api/auth/login/verify-otp', { phone: '+201234500', otp: wrong });
  assert.strictEqual(verify.status, 401);
  assert.strictEqual(verify.body.token, undefined);
});

test('a non-numeric code is rejected (fixes the accept-any-non-empty bug)', async (t) => {
  const s = await startServer();
  t.after(() => s.close());
  await s.post('/api/auth/signup', { phone: '+201234501', name: 'C' });
  const verify = await s.post('/api/auth/login/verify-otp', { phone: '+201234501', otp: 'x' });
  assert.strictEqual(verify.status, 401);
});

test('the code locks after five wrong attempts', async (t) => {
  const s = await startServer();
  t.after(() => s.close());
  const signup = await s.post('/api/auth/signup', { phone: '+201234502', name: 'C' });
  const correct = signup.body.devOtp;
  const wrong = correct === '000000' ? '111111' : '000000';
  for (let i = 0; i < 5; i++) {
    const r = await s.post('/api/auth/login/verify-otp', { phone: '+201234502', otp: wrong });
    assert.strictEqual(r.status, 401);
  }
  // Even the correct code is now refused until a new one is requested.
  const locked = await s.post('/api/auth/login/verify-otp', { phone: '+201234502', otp: correct });
  assert.strictEqual(locked.status, 429);
});

test('request-otp does not reveal whether an account exists', async (t) => {
  const s = await startServer();
  t.after(() => s.close());
  const unknown = await s.post('/api/auth/login/request-otp', { phone: '+209999999' });
  assert.strictEqual(unknown.status, 200);
  assert.strictEqual(unknown.body.devOtp, undefined); // no code for a non-existent user
});
