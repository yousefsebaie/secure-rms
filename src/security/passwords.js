'use strict';
const bcrypt = require('bcryptjs');

// Work factor. 12 is a sensible 2024+ default for bcrypt.
const ROUNDS = 12;
const MIN_LENGTH = 8;

// A fixed, valid bcrypt hash compared against when an account is not found,
// so that login timing does not reveal whether an email exists.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', ROUNDS);

async function hashPassword(plain) {
  if (typeof plain !== 'string' || plain.length < MIN_LENGTH) {
    throw new Error(`Password must be at least ${MIN_LENGTH} characters`);
  }
  return bcrypt.hash(plain, ROUNDS);
}

async function verifyPassword(plain, hash) {
  if (typeof plain !== 'string' || typeof hash !== 'string' || !hash) return false;
  try {
    return await bcrypt.compare(plain, hash);
  } catch {
    return false;
  }
}

module.exports = { hashPassword, verifyPassword, ROUNDS, MIN_LENGTH, DUMMY_HASH };
