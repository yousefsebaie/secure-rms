'use strict';
const express = require('express');
const { generateOtp, hashOtp, verifyOtp, isExpired, OTP_TTL_MS, MAX_ATTEMPTS } = require('../security/otp');
const { signToken } = require('../security/tokens');
const { otpRequestLimiter, loginLimiter } = require('../middleware/rateLimit');

// Customer authentication: phone number + one-time passcode.
module.exports = function authRoutes(db) {
  const router = express.Router();

  async function issueOtp(userId) {
    const otp = generateOtp();
    const otpHash = await hashOtp(otp);
    db.prepare('UPDATE users SET otp_hash = ?, otp_expires_at = ?, otp_attempts = 0 WHERE id = ?')
      .run(otpHash, Date.now() + OTP_TTL_MS, userId);
    return otp; // delivered by SMS in production; never returned to the client
  }

  // Step 1 (new account): create the user and send a code.
  router.post('/signup', otpRequestLimiter, async (req, res) => {
    const { phone, name } = req.body || {};
    if (!/^\+?\d{7,15}$/.test(phone || '')) {
      return res.status(400).json({ error: 'A valid phone number is required' });
    }
    let user = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone);
    if (!user) {
      const info = db.prepare('INSERT INTO users (phone, name) VALUES (?, ?)').run(phone, name || null);
      user = { id: info.lastInsertRowid };
    }
    const otp = await issueOtp(user.id);
    const body = { message: 'A verification code has been sent.' };
    if (process.env.EXPOSE_OTP === '1') body.devOtp = otp; // TEST/DEV ONLY
    return res.json(body);
  });

  // Step 1 (existing account): send a fresh code. The response is identical
  // whether or not the account exists, so it cannot be used to enumerate users.
  router.post('/login/request-otp', otpRequestLimiter, async (req, res) => {
    const { phone } = req.body || {};
    const user = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone || '');
    const body = { message: 'If the account exists, a verification code has been sent.' };
    if (user) {
      const otp = await issueOtp(user.id);
      if (process.env.EXPOSE_OTP === '1') body.devOtp = otp; // TEST/DEV ONLY
    }
    return res.json(body);
  });

  // Step 2: verify the code and issue a session token.
  router.post('/login/verify-otp', loginLimiter, async (req, res) => {
    const { phone, otp } = req.body || {};
    const user = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone || '');
    const invalid = { error: 'Invalid code' };

    if (!user || !user.otp_hash || !user.otp_expires_at) {
      return res.status(401).json(invalid);
    }
    if (user.otp_attempts >= MAX_ATTEMPTS) {
      db.prepare('UPDATE users SET otp_hash = NULL, otp_expires_at = NULL WHERE id = ?').run(user.id);
      return res.status(429).json({ error: 'Too many attempts. Please request a new code.' });
    }
    if (isExpired(user.otp_expires_at)) {
      db.prepare('UPDATE users SET otp_hash = NULL, otp_expires_at = NULL WHERE id = ?').run(user.id);
      return res.status(401).json({ error: 'Code expired. Please request a new code.' });
    }

    const ok = await verifyOtp(String(otp || ''), user.otp_hash);
    if (!ok) {
      db.prepare('UPDATE users SET otp_attempts = otp_attempts + 1 WHERE id = ?').run(user.id);
      return res.status(401).json(invalid);
    }

    // Success: consume the code, mark verified, issue a token.
    db.prepare('UPDATE users SET is_verified = 1, otp_hash = NULL, otp_expires_at = NULL, otp_attempts = 0 WHERE id = ?')
      .run(user.id);
    const token = signToken({ sub: user.id, role: 'customer', phone: user.phone });
    return res.json({ token, user: { id: user.id, phone: user.phone, name: user.name } });
  });

  return router;
};
