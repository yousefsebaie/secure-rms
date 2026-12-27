'use strict';
process.env.JWT_SECRET = 'test-secret';
process.env.RATE_LIMIT_MAX = '1000';
const test = require('node:test');
const assert = require('node:assert');
const { startServer } = require('./helpers');

test('registration stores a hash, not the plaintext password', async (t) => {
  const s = await startServer();
  t.after(() => s.close());
  const reg = await s.post('/api/staff/register',
    { name: 'Mgr', email: 'm@example.com', password: 'supersecret1', role: 'manager' });
  assert.strictEqual(reg.status, 201);
  const row = s.db.prepare('SELECT password_hash, role FROM staff_users WHERE email = ?').get('m@example.com');
  assert.ok(row.password_hash && row.password_hash !== 'supersecret1');
  assert.match(row.password_hash, /^\$2[aby]\$/);
  assert.strictEqual(row.role, 'staff', 'manager must not be self-assignable');
});

test('login succeeds with the right password and returns a token', async (t) => {
  const s = await startServer();
  t.after(() => s.close());
  await s.post('/api/staff/register', { name: 'W', email: 'w@example.com', password: 'supersecret1' });
  const ok = await s.post('/api/staff/login', { email: 'w@example.com', password: 'supersecret1' });
  assert.strictEqual(ok.status, 200);
  assert.ok(ok.body.token);
});

test('login fails with a wrong password and returns no token', async (t) => {
  const s = await startServer();
  t.after(() => s.close());
  await s.post('/api/staff/register', { name: 'W', email: 'w2@example.com', password: 'supersecret1' });
  const bad = await s.post('/api/staff/login', { email: 'w2@example.com', password: 'nope' });
  assert.strictEqual(bad.status, 401);
  assert.strictEqual(bad.body.token, undefined);
});

test('an unknown email returns the same 401 (no user enumeration)', async (t) => {
  const s = await startServer();
  t.after(() => s.close());
  const r = await s.post('/api/staff/login', { email: 'ghost@example.com', password: 'whatever12' });
  assert.strictEqual(r.status, 401);
});
