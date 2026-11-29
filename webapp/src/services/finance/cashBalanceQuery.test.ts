import { expect, it } from 'vitest';
import type { CashEntry } from '../../types/cashWorkbook';
import { queryCashBalances } from './cashBalanceQuery';

const base: Omit<CashEntry, 'id' | 'serialNumber' | 'currencyCode' | 'amount'> = {
  date: '2026-11-29',
  isDeposit: true,
  source: 'manual',
  categoryID: '',
};

it('keeps cleared and pending Cash balances separate in each native currency', () => {
  expect(queryCashBalances([
    { ...base, id: 'qar-in', serialNumber: 1, currencyCode: 'QAR', amount: 125.5 },
    { ...base, id: 'qar-out', serialNumber: 2, currencyCode: 'QAR', amount: 20.25, isDeposit: false },
    { ...base, id: 'pkr-in', serialNumber: 3, currencyCode: 'PKR', amount: 600 },
    { ...base, id: 'qar-pending', serialNumber: 4, currencyCode: 'QAR', amount: 10.5, isDeposit: false, isPending: true },
    { ...base, id: 'usd-pending', serialNumber: 5, currencyCode: 'USD', amount: 30, isPending: true },
  ])).toEqual({
    cleared: { QAR: 105.25, PKR: 600 },
    pending: { QAR: -10.5, USD: 30 },
  });
});

it('returns empty balance maps for an empty ledger', () => {
  expect(queryCashBalances([])).toEqual({ cleared: {}, pending: {} });
});
