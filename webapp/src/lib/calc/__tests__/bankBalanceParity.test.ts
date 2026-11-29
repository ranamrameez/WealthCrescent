import { expect, it } from 'vitest';
import { CalculationEngine } from '../CalculationEngine';
import type { BankTransaction } from '../../../types/bankWorkbook';
import fixture from './fixtures/bank-balance-parity.json';

it('matches the Bank backend extraction reference for native balances and scoped flows', () => {
  const transactions: BankTransaction[] = fixture.transactions.map(row => ({ ...row, source: 'manual' }));
  const summary = CalculationEngine.bank.bankingScopeSummary(
    fixture.accounts, transactions, [], [], [], [],
    {
      fromDate: fixture.fromDate,
      toDate: fixture.toDate,
      direction: 'all',
      category: 'all',
      source: 'all',
      accountId: 'all',
    },
    new Date(fixture.asOf),
    false,
  );

  expect(summary.map(({ currency, start, actual, inflow, outflow, pendingOutflow }) => ({
    currency, start, actual, inflow, outflow, pendingOutflow,
  }))).toEqual(fixture.expected);
});
