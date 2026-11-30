import assert from 'node:assert/strict';
import { test } from 'node:test';
import { queryBankClearedBalances } from './bank-cleared-balances.mjs';
import fixture from '../../webapp/src/lib/calc/__tests__/fixtures/bank-balance-parity.json' with { type: 'json' };

test('matches the web Banking parity fixture by native currency', () => {
  for (const { currency, start, actual } of fixture.expected) {
    const accounts = fixture.accounts.filter(account =>
      account.currencyCode === currency && !account.migratedToCreditCardId,
    );
    assert.deepEqual(queryBankClearedBalances(accounts, fixture.transactions, {
      today: fixture.asOf.slice(0, 10),
      fromDate: fixture.fromDate,
      toDate: fixture.toDate,
    }), { start, actual });
  }
});

test('uses today as the latest closing date and opening balances when no start is supplied', () => {
  const accounts = [{ id: 'a', openingBalance: 20 }];
  const transactions = [
    { accountId: 'a', amount: 4, date: '2026-04-02' },
    { accountId: 'a', amount: 9, date: '2026-04-03' },
  ];
  const period = { today: '2026-04-02', fromDate: '', toDate: '2026-04-30' };
  assert.deepEqual(queryBankClearedBalances(accounts, transactions, period), { start: 20, actual: 24 });
  assert.deepEqual(queryBankClearedBalances(accounts, transactions, {
    ...period, toDate: '2026-04-01',
  }), { start: 20, actual: 20 });
  assert.deepEqual(queryBankClearedBalances([], transactions, period), { start: 0, actual: 0 });
});
