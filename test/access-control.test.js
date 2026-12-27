'use strict';
process.env.JWT_SECRET = 'test-secret';
process.env.RATE_LIMIT_MAX = '1000';
const test = require('node:test');
const assert = require('node:assert');
const { startServer } = require('./helpers');

async function tokenForRole(s, role) {
  const email = `${role}@example.com`;
  await s.post('/api/staff/register', { name: role, email, password: 'supersecret1' });
  s.db.prepare('UPDATE staff_users SET role = ? WHERE email = ?').run(role, email);
  const r = await s.post('/api/staff/login', { email, password: 'supersecret1' });
  return r.body.token;
}

test('admin revenue requires authentication', async (t) => {
  const s = await startServer();
  t.after(() => s.close());
  const r = await s.get('/api/admin/revenue');
  assert.strictEqual(r.status, 401);
});

test('a waiter token cannot read manager-only revenue', async (t) => {
  const s = await startServer();
  t.after(() => s.close());
  const token = await tokenForRole(s, 'waiter');
  const r = await s.get('/api/admin/revenue', { authorization: `Bearer ${token}` });
  assert.strictEqual(r.status, 403);
});

test('a manager token can read revenue', async (t) => {
  const s = await startServer();
  t.after(() => s.close());
  const token = await tokenForRole(s, 'manager');
  const r = await s.get('/api/admin/revenue', { authorization: `Bearer ${token}` });
  assert.strictEqual(r.status, 200);
});

test('a tampered token is rejected', async (t) => {
  const s = await startServer();
  t.after(() => s.close());
  const token = await tokenForRole(s, 'manager');
  const r = await s.get('/api/admin/revenue', { authorization: `Bearer ${token}x` });
  assert.strictEqual(r.status, 401);
});
