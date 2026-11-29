import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  AccountSummaryAuthenticationError,
  createAccountSummaryWorkbookReader,
} from './account-summary-workbooks.mjs';

function fixtureReader(records = {}) {
  const reads = [];
  const invalidToken = new Error('invalid token');
  const read = createAccountSummaryWorkbookReader({
    auth: {
      async verifyIdToken(token, checkRevoked) {
        assert.equal(checkRevoked, true);
        const uid = new Map([
          ['alice-token', 'alice'],
          ['bob-token', 'bob'],
          ['invalid-uid-token', 'alice/workbook'],
        ]).get(token);
        if (!uid) throw invalidToken;
        return { uid };
      },
    },
    database: {
      ref(path) {
        reads.push(path);
        return {
          async get() {
            const value = records[path];
            if (value instanceof Error) throw value;
            return { val: () => value ?? null };
          },
        };
      },
    },
  });
  return { read, reads, invalidToken };
}

test('reads exactly the dashboard nodes for the verified owner', async () => {
  const cash = { entries: [{ id: 'alice-cash', amount: 32.15, currency: 'QAR' }] };
  const qse = { transactions: [{ id: 'alice-qse' }] };
  const { read, reads } = fixtureReader({
    'users/alice/cash': cash,
    'users/alice/workbook': qse,
    'users/alice/profile': { currency: 'PKR' },
    'users/bob/cash': { entries: [{ id: 'bob-cash' }] },
  });

  const [alice, bob] = await Promise.all([read('alice-token'), read('bob-token')]);
  assert.deepEqual(alice, {
    qse, psx: null, cash, bank: null, creditCards: null,
    personalLoans: null, emiLoans: null, funds: null,
  });
  assert.deepEqual(bob, {
    ...alice, qse: null, cash: { entries: [{ id: 'bob-cash' }] },
  });
  const keys = ['workbook', 'psx', 'cash', 'bank', 'creditCards', 'personalLoans', 'emiLoans', 'funds'];
  assert.deepEqual(reads.sort(), ['alice', 'bob'].flatMap(uid => (
    keys.map(key => `users/${uid}/${key}`)
  )).sort());
});

test('represents an empty account as absent workbooks', async () => {
  const { read } = fixtureReader();
  const workbooks = await read('bob-token');
  assert.equal(Object.keys(workbooks).length, 8);
  assert.ok(Object.values(workbooks).every(value => value === null));
});

test('blocks database reads for missing or rejected credentials and invalid owner keys', async () => {
  const { read, reads, invalidToken } = fixtureReader();
  await assert.rejects(read(undefined), AccountSummaryAuthenticationError);
  await assert.rejects(read('   '), AccountSummaryAuthenticationError);
  await assert.rejects(read('unknown-token'), invalidToken);
  await assert.rejects(read('invalid-uid-token'), AccountSummaryAuthenticationError);
  assert.deepEqual(reads, []);
});

test('propagates storage failures instead of returning empty inputs', async () => {
  const unavailable = new Error('database unavailable');
  const { read } = fixtureReader({ 'users/alice/cash': unavailable });
  await assert.rejects(read('alice-token'), unavailable);
});
