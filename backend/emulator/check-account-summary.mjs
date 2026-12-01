import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { deleteApp, initializeApp } from 'firebase-admin/app';
import { getDatabase } from 'firebase-admin/database';

const projectId = 'demo-wealthcrescent';
const databaseURL = `https://${projectId}.firebaseio.com`;
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const databaseHost = process.env.FIREBASE_DATABASE_EMULATOR_HOST;
for (const host of [authHost, databaseHost]) {
  assert.match(host ?? '', /^127\.0\.0\.1:\d+$/, 'Run this check with both loopback emulators');
}

async function createAccount(name) {
  const response = await fetch(
    `http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=example`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: `${name}@example.test`, password: 'fixture-password', returnSecureToken: true,
      }),
    },
  );
  assert.equal(response.status, 200, 'The emulator should create a fixture account');
  const { localId, idToken } = await response.json();
  assert.ok(localId && idToken);
  return { localId, idToken };
}

const app = initializeApp({ projectId, databaseURL });
const database = getDatabase(app);
let server;
try {
  const [first, second] = await Promise.all([createAccount('first'), createAccount('second')]);
  const date = new Date().toISOString().slice(0, 10);
  await database.ref().update({
    [`users/${first.localId}/cash`]: {
      entries: [{ id: 'qar', date, amount: 125.37, currencyCode: 'QAR', type: 'IN' }],
    },
    [`users/${second.localId}/bank`]: {
      settings: { accounts: [{ id: 'pkr', currencyCode: 'PKR', openingBalance: 200 }] },
    },
  });

  const port = '18081';
  const base = `http://127.0.0.1:${port}/api/v1`;
  server = spawn(process.execPath, [fileURLToPath(new URL('../server.mjs', import.meta.url))], {
    env: {
      ...process.env, PORT: port, ACCOUNT_SUMMARY_ENABLED: 'true',
      FIREBASE_PROJECT_ID: projectId, FIREBASE_DATABASE_URL: databaseURL,
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await Promise.race([
    once(server.stdout, 'data'),
    once(server, 'exit').then(([code]) => { throw new Error(`Backend exited during startup (${code})`); }),
  ]);

  const rejected = await fetch(`${base}/account-summary`);
  assert.equal(rejected.status, 401);
  assert.deepEqual(await rejected.json(), { error: { code: 'unauthenticated' } });

  async function summary(account, query = '') {
    const response = await fetch(`${base}/account-summary${query}`, {
      headers: { Authorization: `Bearer ${account.idToken}` },
      signal: AbortSignal.timeout(10_000),
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    return response.json();
  }

  assert.deepEqual(await summary(first, `?uid=${second.localId}`), {
    rows: [
      { currency: 'QAR', assets: 125.37, liabilities: 0, net: 125.37, breakdown: [{ module: 'Cash', amount: 125.37 }] },
    ],
    biggestExposureCurrency: 'QAR',
  });
  assert.deepEqual(await summary(second), {
    rows: [
      { currency: 'PKR', assets: 200, liabilities: 0, net: 200, breakdown: [{ module: 'Bank', amount: 200 }] },
    ],
    biggestExposureCurrency: 'PKR',
  });
  await database.ref(`users/${second.localId}/bank`).remove();
  assert.deepEqual(await summary(second), { rows: [], biggestExposureCurrency: 'USD' });
  const exited = once(server, 'exit', { signal: AbortSignal.timeout(5_000) });
  server.kill('SIGTERM');
  assert.deepEqual(await exited, [0, null], 'The configured backend should exit normally');
  console.info('Firebase emulator account summary and graceful shutdown passed.');
} finally {
  if (server && server.exitCode === null && server.signalCode === null) {
    const exited = once(server, 'exit');
    server.kill('SIGKILL');
    await exited;
  }
  await deleteApp(app);
}
