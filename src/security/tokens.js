'use strict';
const jwt = require('jsonwebtoken');

// In production JWT_SECRET must be set to a long random value (see server.js).
const SECRET = process.env.JWT_SECRET || 'insecure-development-secret-do-not-use-in-production';
const EXPIRES_IN = process.env.JWT_EXPIRES_IN || '2h';

function signToken(payload) {
  return jwt.sign(payload, SECRET, { expiresIn: EXPIRES_IN, algorithm: 'HS256' });
}

// Throws on an invalid, tampered or expired token. Callers handle the error.
function verifyToken(token) {
  return jwt.verify(token, SECRET, { algorithms: ['HS256'] });
}

module.exports = { signToken, verifyToken };
