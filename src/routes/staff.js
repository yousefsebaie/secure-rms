'use strict';
const express = require('express');
const { hashPassword, verifyPassword, DUMMY_HASH, MIN_LENGTH } = require('../security/passwords');
const { signToken } = require('../security/tokens');
const { loginLimiter } = require('../middleware/rateLimit');

// Roles a new account may hold. 'manager' is privileged and is never granted at
// self-registration; it must be assigned by an existing manager out of band.
const SELF_SERVICE_ROLES = ['staff', 'waiter', 'kitchen', 'reception', 'delivery'];

module.exports = function staffRoutes(db) {
  const router = express.Router();

  router.post('/register', async (req, res) => {
    const { name, email, password, role } = req.body || {};
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email and password are required' });
    }
    if (String(password).length < MIN_LENGTH) {
      return res.status(400).json({ error: `Password must be at least ${MIN_LENGTH} characters` });
    }
    const assignedRole = SELF_SERVICE_ROLES.includes(role) ? role : 'staff';

    const existing = db.prepare('SELECT id FROM staff_users WHERE email = ?').get(email);
    if (existing) return res.status(409).json({ error: 'Email already registered' });

    const passwordHash = await hashPassword(String(password));
    const info = db.prepare('INSERT INTO staff_users (name, email, password_hash, role) VALUES (?, ?, ?, ?)')
      .run(name, email, passwordHash, assignedRole);
    const user = db.prepare('SELECT id, name, email, role FROM staff_users WHERE id = ?').get(info.lastInsertRowid);
    return res.status(201).json(user);
  });

  router.post('/login', loginLimiter, async (req, res) => {
    const { email, password } = req.body || {};
    const user = db.prepare('SELECT * FROM staff_users WHERE email = ?').get(email || '');
    // Always run one comparison so response time does not reveal whether the
    // email exists; use a dummy hash when it does not.
    const hash = user ? user.password_hash : DUMMY_HASH;
    const ok = await verifyPassword(String(password || ''), hash);
    if (!user || !ok) return res.status(401).json({ error: 'Invalid credentials' });

    const token = signToken({ sub: user.id, role: user.role, email: user.email });
    return res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  });

  return router;
};
