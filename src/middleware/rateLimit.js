'use strict';
const rateLimit = require('express-rate-limit');

const DEFAULT_LIMIT = Number(process.env.RATE_LIMIT_MAX || 10);
const DEFAULT_WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000);

function buildLimiter({ windowMs = DEFAULT_WINDOW_MS, limit = DEFAULT_LIMIT, message } = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: message || { error: 'Too many requests, please slow down.' },
  });
}

const loginLimiter = buildLimiter({ message: { error: 'Too many login attempts. Try again later.' } });
const otpRequestLimiter = buildLimiter({ message: { error: 'Too many code requests. Try again later.' } });

module.exports = { buildLimiter, loginLimiter, otpRequestLimiter };
