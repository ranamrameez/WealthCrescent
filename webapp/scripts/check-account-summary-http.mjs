import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import * as valuation from '../../backend/dist/account-summary-valuation.mjs';
import { createBackendServer } from '../../backend/server.mjs';
import { createAccountSummaryService } from '../../backend/src/account-summary-service.mjs';

test('authenticated HTTP account summaries use saved source data and market quotes', async () => {
  const date = '2026-11-30';
  const reads = [];
  const quotePath = 'QSE/tickers/QNBK/allPrices';
  const workbooks = new Map([
    ['users/a/bank', { settings: { accounts: [{ id: 'bank', currencyCode: 'PKR', openingBalance: 200 }] } }],
    ['users/a/workbook', {
      transactions: [{ id: 'trade', date, ticker: 'QNBK', action: 'BUY', shares: 10, price: 10, feeOverride: 0 }],
      transfers: [{ id: 'deposit', date, type: 'DEPOSIT', gross: 200, fee: 0 }],
    }],
  ]);
  const auth = {
    async verifyIdToken(token, checkRevoked) {
      assert.equal(checkRevoked, true);
      if (token === 'a' || token === 'b') return { uid: token };
      throw Object.assign(new Error('Private authentication details'), { code: 'auth/id-token-expired' });
    },
  };
  let storageUnavailable = false;
  const database = {
    ref(path) {
      reads.push(path);
      return {
        async get() {
          if (storageUnavailable) throw new Error('Private database details');
          return { val: () => workbooks.get(path) ?? null };
        },
        orderByChild(field) {
          assert.equal(path, quotePath);
          assert.equal(field, 'time');
          return {
            limitToLast(limit) {
              assert.equal(limit, 1000);
              return {
                get: async () => ({ val: () => ({ quote: { time: date + 'T09:00:00Z', price: 15 } }) }),
              };
            },
          };
        },
      };
    },
  };
  const getAccountSummary = createAccountSummaryService({ auth, database, valuation, clock: () => new Date(date) });
  const server = createBackendServer({ getAccountSummary });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}/api/v1/account-summary`;
  const fetchSummary = token => fetch(url + '?uid=a', { headers: { Authorization: 'Bearer ' + token } });
  try {
    const owner = await fetchSummary('a');
    assert.equal(owner.status, 200);
    assert.equal(owner.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await owner.json(), {
      rows: [
        { currency: 'PKR', assets: 200, liabilities: 0, net: 200, breakdown: [{ module: 'Bank', amount: 200 }] },
        { currency: 'QAR', assets: 249.59, liabilities: 0, net: 249.59, breakdown: [{ module: 'Stocks (QSE)', amount: 249.59 }] },
      ],
      biggestExposureCurrency: 'QAR',
    });
    assert.ok(reads.includes(quotePath));

    reads.length = 0;
    const other = await fetchSummary('b');
    assert.equal(other.status, 200);
    assert.deepEqual(await other.json(), { rows: [], biggestExposureCurrency: 'USD' });
    assert.equal(reads.length, 8);
    assert.ok(reads.every(path => path.startsWith('users/b/')));

    reads.length = 0;
    const denied = await fetchSummary('expired');
    assert.equal(denied.status, 401);
    assert.deepEqual(await denied.json(), { error: { code: 'unauthenticated' } });
    assert.deepEqual(reads, []);

    storageUnavailable = true;
    const unavailable = await fetchSummary('a');
    assert.equal(unavailable.status, 503);
    assert.deepEqual(await unavailable.json(), { error: { code: 'account_summary_unavailable' } });
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
