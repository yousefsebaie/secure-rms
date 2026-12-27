'use strict';
const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');

const OTP_TTL_MS = 5 * 60 * 1000; // a code is valid for 5 minutes
const MAX_ATTEMPTS = 5;           // wrong guesses allowed before the code is locked

// Uniform, unbiased 6-digit code from a cryptographically secure source.
function generateOtp() {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
}

// Codes are stored hashed, never in clear text.
async function hashOtp(otp) {
  return bcrypt.hash(otp, 10);
}

async function verifyOtp(otp, hash) {
  if (typeof otp !== 'string' || !/^\d{6}$/.test(otp)) return false;
  if (typeof hash !== 'string' || !hash) return false;
  try {
    return await bcrypt.compare(otp, hash);
  } catch {
    return false;
  }
}

function isExpired(expiresAt, now = Date.now()) {
  return typeof expiresAt !== 'number' || now > expiresAt;
}

module.exports = { generateOtp, hashOtp, verifyOtp, isExpired, OTP_TTL_MS, MAX_ATTEMPTS };
