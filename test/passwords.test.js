'use strict';
process.env.JWT_SECRET = 'test-secret';
const test = require('node:test');
const assert = require('node:assert');
const { hashPassword, verifyPassword } = require('../src/security/passwords');

test('a password hash is not the plaintext and looks like bcrypt', async () => {
  const hash = await hashPassword('correct-horse-8');
  assert.notStrictEqual(hash, 'correct-horse-8');
  assert.match(hash, /^\$2[aby]\$/);
});

test('the correct password verifies and a wrong one does not', async () => {
  const hash = await hashPassword('correct-horse-8');
  assert.strictEqual(await verifyPassword('correct-horse-8', hash), true);
  assert.strictEqual(await verifyPassword('wrong-password', hash), false);
});

test('passwords shorter than the minimum are rejected', async () => {
  await assert.rejects(() => hashPassword('short'));
});
