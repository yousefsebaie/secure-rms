'use strict';
const express = require('express');
const helmet = require('helmet');
const { createDb } = require('./db');
const authRoutes = require('./routes/auth');
const staffRoutes = require('./routes/staff');
const adminRoutes = require('./routes/admin');

function createApp({ db } = {}) {
  const database = db || createDb(process.env.DB_PATH || ':memory:');
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());                       // secure HTTP response headers
  app.use(express.json({ limit: '100kb' })); // cap body size

  app.get('/health', (req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', authRoutes(database));
  app.use('/api/staff', staffRoutes(database));
  app.use('/api/admin', adminRoutes(database));

  // Central error handler: return generic messages, never stack traces or SQL.
  app.use((err, req, res, _next) => {
    if (err && err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Invalid JSON body' });
    }
    console.error('[secure-rms] unexpected error:', err && err.message);
    return res.status(500).json({ error: 'Internal server error' });
  });

  return { app, db: database };
}

module.exports = { createApp };
