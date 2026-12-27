'use strict';
const express = require('express');
const { authenticate, requireRole } = require('../middleware/auth');

// Management endpoints. Every route here requires a valid token AND a
// sufficient role, fixing the original app's unauthenticated admin routes.
module.exports = function adminRoutes(db) {
  const router = express.Router();
  router.use(authenticate);

  router.get('/revenue', requireRole('manager'), (req, res) => {
    const row = db.prepare('SELECT COUNT(*) AS staff FROM staff_users').get();
    return res.json({ scope: 'revenue', staffAccounts: row.staff, today: 0, week: 0, month: 0 });
  });

  router.get('/orders', requireRole('manager', 'kitchen', 'waiter'), (req, res) => {
    return res.json({ scope: 'orders', orders: [] });
  });

  return router;
};
