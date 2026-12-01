import assert from 'node:assert/strict';
import { test } from 'node:test';
import { configureFirebaseAccountSummary } from './firebase-account-summary.mjs';

const enabled = {
  ACCOUNT_SUMMARY_ENABLED: 'true',
  FIREBASE_PROJECT_ID: 'fixture-project',
  FIREBASE_DATABASE_URL: 'https://fixture-project-default-rtdb.asia-southeast1.firebasedatabase.app/',
};

test('disabled startup requires neither the Admin SDK nor Firebase configuration', async () => {
  const unavailable = () => assert.fail('disabled startup used Firebase');
  for (const env of [{}, { ...enabled, ACCOUNT_SUMMARY_ENABLED: 'false' }]) {
    assert.equal(await configureFirebaseAccountSummary({
      env, createService: unavailable, loadAdmin: unavailable,
    }), undefined);
  }
});

test('enabled startup validates configuration before attempting Firebase initialization', async () => {
  const unavailable = () => assert.fail('invalid configuration used Firebase');
  for (const [patch, error] of [
    [{ ACCOUNT_SUMMARY_ENABLED: 'yes' }, /ACCOUNT_SUMMARY_ENABLED/],
    [{ FIREBASE_PROJECT_ID: ' ' }, /FIREBASE_PROJECT_ID/],
    [{ FIREBASE_DATABASE_URL: 'https://example.com' }, /FIREBASE_DATABASE_URL/],
    [{ FIREBASE_DATABASE_URL: 'https://fixture.firebaseio.com/users' }, /FIREBASE_DATABASE_URL/],
  ]) {
    await assert.rejects(configureFirebaseAccountSummary({
      env: { ...enabled, ...patch }, createService: unavailable, loadAdmin: unavailable,
    }), error);
  }
});

test('enabled startup passes the configured Firebase Admin clients to the service', async () => {
  const app = { name: 'fixture' };
  const auth = {};
  const database = {};
  const deleted = [];
  const service = async () => ({ rows: [] });
  const configured = await configureFirebaseAccountSummary({
    env: enabled,
    async loadAdmin() {
      return {
        initializeApp(options) {
          assert.deepEqual(options, {
            projectId: 'fixture-project',
            databaseURL: enabled.FIREBASE_DATABASE_URL.slice(0, -1),
          });
          return app;
        },
        async deleteApp(instance) {
          deleted.push(instance);
        },
        getAuth(instance) {
          assert.equal(instance, app);
          return auth;
        },
        getDatabase(instance) {
          assert.equal(instance, app);
          return database;
        },
      };
    },
    createService(clients) {
      assert.deepEqual(clients, { auth, database });
      return service;
    },
  });
  assert.equal(configured.getAccountSummary, service);
  assert.deepEqual(deleted, []);
  await configured.close();
  assert.deepEqual(deleted, [app]);
});
