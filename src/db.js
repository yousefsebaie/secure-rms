'use strict';
const { DatabaseSync } = require('node:sqlite');

// Creates a database and ensures the schema exists.
// Pass ':memory:' for tests, or a file path for a running server.
function createDb(location = ':memory:') {
  const db = new DatabaseSync(location);
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      phone           TEXT UNIQUE NOT NULL,
      name            TEXT,
      is_verified     INTEGER NOT NULL DEFAULT 0,
      otp_hash        TEXT,
      otp_expires_at  INTEGER,
      otp_attempts    INTEGER NOT NULL DEFAULT 0,
      created_at      TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS staff_users (
      id             INTEGER PRIMARY KEY AUTOINCREMENT,
      name           TEXT NOT NULL,
      email          TEXT UNIQUE NOT NULL,
      password_hash  TEXT NOT NULL,
      role           TEXT NOT NULL DEFAULT 'staff',
      created_at     TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
  return db;
}

module.exports = { createDb };
