'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createApp } = require('./app');
const { createDb } = require('./db');

if (!process.env.JWT_SECRET) {
  console.warn('[secure-rms] WARNING: JWT_SECRET is not set. Using an insecure development default. ' +
    'Set JWT_SECRET to a long random value before deploying.');
}

const dbPath = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'app.db');
if (dbPath !== ':memory:') fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const { app } = createApp({ db: createDb(dbPath) });
const PORT = Number(process.env.PORT || 5001);
app.listen(PORT, () => {
  console.log(`secure-rms listening on http://localhost:${PORT} (db: ${dbPath})`);
});
