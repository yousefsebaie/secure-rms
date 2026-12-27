'use strict';
const { createApp } = require('../src/app');
const { createDb } = require('../src/db');

// Starts the app on a random free port and returns small fetch helpers.
async function startServer() {
  const db = createDb(':memory:');
  const { app } = createApp({ db });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  async function req(method, path, body, headers = {}) {
    const opts = { method, headers: { ...headers } };
    if (body !== undefined) {
      opts.headers['content-type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    const res = await fetch(base + path, opts);
    let json = null;
    try { json = await res.json(); } catch { /* no body */ }
    return { status: res.status, body: json };
  }

  return {
    db,
    close: () => new Promise((r) => server.close(r)),
    get: (p, h) => req('GET', p, undefined, h),
    post: (p, b, h) => req('POST', p, b, h),
  };
}

module.exports = { startServer };
