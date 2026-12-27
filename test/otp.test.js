'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { generateOtp, hashOtp, verifyOtp, isExpired } = require('../src/security/otp');

test('codes are always six digits', () => {
  for (let i = 0; i < 100; i++) assert.match(generateOtp(), /^\d{6}$/);
});

test('a code verifies against its own hash, others do not', async () => {
  const otp = generateOtp();
  const hash = await hashOtp(otp);
  assert.strictEqual(await verifyOtp(otp, hash), true);
  const wrong = otp === '123456' ? '654321' : '123456';
  assert.strictEqual(await verifyOtp(wrong, hash), false);
});

test('non-numeric or empty codes are rejected outright', async () => {
  const hash = await hashOtp('123456');
  assert.strictEqual(await verifyOtp('abcdef', hash), false);
  assert.strictEqual(await verifyOtp('', hash), false);
  assert.strictEqual(await verifyOtp('12', hash), false);
});

test('expiry is based on the timestamp', () => {
  const now = 1_000_000;
  assert.strictEqual(isExpired(now - 1, now), true);
  assert.strictEqual(isExpired(now + 1000, now), false);
  assert.strictEqual(isExpired(undefined, now), true);
});
