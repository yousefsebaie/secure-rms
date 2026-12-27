'use strict';
process.env.JWT_SECRET = 'test-secret';
const test = require('node:test');
const assert = require('node:assert');
const express = require('express');
const { buildLimiter } = require('../src/middleware/rateLimit');

test('the rate limiter returns 429 once the limit is passed', async (t) => {
  const app = express();
  app.use(buildLimiter({ windowMs: 60_000, limit: 2 }));
  app.get('/x', (req, res) => res.json({ ok: true }));
  const server = await new Promise((r) => { const s = app.listen(0, () => r(s)); });
  t.after(() => new Promise((r) => server.close(r)));
  const url = `http://127.0.0.1:${server.address().port}/x`;

  assert.strictEqual((await fetch(url)).status, 200);
  assert.strictEqual((await fetch(url)).status, 200);
  assert.strictEqual((await fetch(url)).status, 429);
});
