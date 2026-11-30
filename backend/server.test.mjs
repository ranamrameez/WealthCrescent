import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createBackendServer } from './server.mjs';

test('standalone backend health HTTP contract', async (t) => {
  const server = createBackendServer();
  server.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  await once(server, 'listening');
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const health = await fetch(`${baseUrl}/api/v1/health`);
  assert.equal(health.status, 200);
  assert.match(health.headers.get('content-type'), /^application\/json\b/);
  assert.equal(health.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await health.json(), { status: 'ok' });

  const head = await fetch(`${baseUrl}/api/v1/health`, { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');

  const unsupported = await fetch(`${baseUrl}/api/v1/health`, { method: 'POST' });
  assert.equal(unsupported.status, 405);
  assert.equal(unsupported.headers.get('allow'), 'GET, HEAD');
  assert.deepEqual(await unsupported.json(), { error: { code: 'method_not_allowed' } });

  const missing = await fetch(`${baseUrl}/api/v1/account-summary`);
  assert.equal(missing.status, 404);
  assert.deepEqual(await missing.json(), { error: { code: 'not_found' } });
});

test('account summary serves authenticated private responses', async (t) => {
  const tokens = [];
  const summaries = new Map([
    ['alice-token', { totalsByCurrency: { QAR: 32.15 } }],
    ['bob-token', { totalsByCurrency: {} }],
  ]);
  const server = createBackendServer({
    async getAccountSummary(token) {
      tokens.push(token);
      if (summaries.has(token)) return summaries.get(token);
      if (token === 'revoked-token') {
        throw Object.assign(new Error('private auth details'), { code: 'auth/id-token-revoked' });
      }
      throw new Error('private storage details');
    },
  });
  server.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}/api/v1/account-summary`;

  const wrongMethod = await fetch(url, { method: 'POST' });
  assert.equal(wrongMethod.status, 405);
  assert.equal(wrongMethod.headers.get('allow'), 'GET');
  await wrongMethod.json();
  for (const authorization of [undefined, 'Basic abc', 'Bearer abc, Bearer xyz']) {
    const headers = authorization ? { authorization } : {};
    const response = await fetch(url, { headers });
    assert.equal(response.status, 401);
    assert.equal(response.headers.get('www-authenticate'), 'Bearer');
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await response.json(), { error: { code: 'unauthenticated' } });
  }
  assert.deepEqual(tokens, []);

  const alice = await fetch(`${url}?uid=bob`, { headers: { authorization: 'Bearer alice-token' } });
  assert.equal(alice.status, 200);
  assert.equal(alice.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await alice.json(), summaries.get('alice-token'));

  const bob = await fetch(url, { headers: { authorization: 'bearer bob-token' } });
  assert.equal(bob.status, 200);
  assert.deepEqual(await bob.json(), summaries.get('bob-token'));

  const revoked = await fetch(url, { headers: { authorization: 'Bearer revoked-token' } });
  assert.equal(revoked.status, 401);
  assert.deepEqual(await revoked.json(), { error: { code: 'unauthenticated' } });

  const unavailable = await fetch(url, { headers: { authorization: 'Bearer unavailable' } });
  assert.equal(unavailable.status, 503);
  assert.deepEqual(await unavailable.json(), { error: { code: 'account_summary_unavailable' } });
  assert.deepEqual(tokens, ['alice-token', 'bob-token', 'revoked-token', 'unavailable']);
});

test('configured browser origin can preflight and read authenticated responses', async (t) => {
  const origin = 'https://ranamrameez.github.io';
  const tokens = [];
  const server = createBackendServer({
    browserOrigins: origin + ', http://localhost:5173',
    async getAccountSummary(token) {
      tokens.push(token);
      return { totalsByCurrency: {} };
    },
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const url = 'http://127.0.0.1:' + server.address().port + '/api/v1/account-summary';
  const headers = {
    origin,
    'access-control-request-method': 'GET',
    'access-control-request-headers': 'authorization',
  };
  const preflight = await fetch(url, { method: 'OPTIONS', headers });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-origin'), origin);
  assert.equal(preflight.headers.get('access-control-allow-headers'), 'Authorization');
  assert.equal(preflight.headers.get('access-control-allow-methods'), 'GET');
  assert.equal(preflight.headers.get('access-control-allow-credentials'), null);
  assert.match(preflight.headers.get('vary'), /Access-Control-Request-Headers/);

  for (const overrides of [
    { origin: 'https://unrelated.example' },
    { origin: 'null' },
    { 'access-control-request-method': 'POST' },
    { 'access-control-request-headers': 'authorization, x-other' },
  ]) {
    const denied = await fetch(url, { method: 'OPTIONS', headers: { ...headers, ...overrides } });
    assert.equal(denied.status, 403);
    assert.equal(denied.headers.get('access-control-allow-origin'), null);
    await denied.json();
  }

  const unauthenticated = await fetch(url, { headers: { origin } });
  assert.equal(unauthenticated.status, 401);
  assert.equal(unauthenticated.headers.get('access-control-allow-origin'), origin);
  await unauthenticated.json();
  assert.deepEqual(tokens, []);

  for (const requestOrigin of [origin, 'https://unrelated.example', undefined]) {
    const requestHeaders = { authorization: 'Bearer valid-token' };
    if (requestOrigin) requestHeaders.origin = requestOrigin;
    const response = await fetch(url, { headers: requestHeaders });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('access-control-allow-origin'), requestOrigin === origin ? origin : null);
    assert.equal(response.headers.get('vary'), 'Origin');
    await response.json();
  }
  assert.deepEqual(tokens, ['valid-token', 'valid-token', 'valid-token']);
});

test('browser origin configuration rejects wildcards and non-origin URLs', () => {
  for (const browserOrigins of ['*', 'null', 'https://example.com/app', 'file:///tmp']) {
    assert.throws(() => createBackendServer({ browserOrigins }), /BROWSER_ORIGINS/);
  }
});

test('account summary logs only fixed operational fields', async (t) => {
  const entries = [];
  const server = createBackendServer({
    logRequest: (entry) => entries.push(entry),
    async getAccountSummary(token) {
      if (token === 'failed-token') throw new Error('private provider details');
      return { owner: 'private-owner', totalsByCurrency: { QAR: 123.45 } };
    },
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const origin = 'http://127.0.0.1:' + server.address().port;

  const health = await fetch(origin + '/api/v1/health');
  await health.json();
  assert.deepEqual(entries, []);

  const url = origin + '/api/v1/account-summary?uid=private-query';
  for (const [token, status] of [['private-token', 200], [null, 401], ['failed-token', 503]]) {
    const headers = token ? { authorization: 'Bearer ' + token } : {};
    const response = await fetch(url, { headers });
    assert.equal(response.status, status);
    await response.json();
  }
  assert.deepEqual(entries.map(({ status }) => status), [200, 401, 503]);
  for (const entry of entries) {
    assert.deepEqual(Object.keys(entry).sort(), ['durationMs', 'event', 'status']);
    assert.equal(entry.event, 'account_summary_request');
    assert.ok(Number.isInteger(entry.durationMs) && entry.durationMs >= 0);
  }
});
