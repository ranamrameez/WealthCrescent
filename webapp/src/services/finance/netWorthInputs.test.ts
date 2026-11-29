// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { CalculationEngine } from '../../lib/calc/CalculationEngine';
import { createEmptyBankWorkbook } from '../../store/defaultBankWorkbook';
import { createEmptyCashWorkbook } from '../../store/defaultCashWorkbook';
import { createEmptyCreditCardWorkbook } from '../../store/defaultCreditCardWorkbook';
import { createEmptyEMIWorkbook } from '../../store/defaultEmiWorkbook';
import { createEmptyFundsWorkbook } from '../../store/defaultFundsWorkbook';
import { createEmptyPersonalLoansWorkbook } from '../../store/defaultPersonalLoansWorkbook';
import { createEmptyPSXWorkbook } from '../../store/defaultPsxWorkbook';
import { createEmptyWorkbook } from '../../store/defaultWorkbook';
import { buildNetWorthInputs, type NetWorthWorkbooks } from './netWorthInputs';

const day = '2026-11-15';
const quotes = { qse: {}, psx: {} };

function emptyWorkbooks(): NetWorthWorkbooks {
  return {
    cash: createEmptyCashWorkbook(),
    bank: createEmptyBankWorkbook(),
    creditCards: createEmptyCreditCardWorkbook(),
    personalLoans: createEmptyPersonalLoansWorkbook(),
    emiLoans: createEmptyEMIWorkbook(),
    funds: createEmptyFundsWorkbook(),
    qse: createEmptyWorkbook(),
    psx: createEmptyPSXWorkbook(),
  };
}

describe('portable dashboard valuation inputs', () => {
  it('preserves the dashboard output for an empty account', () => {
    const result = CalculationEngine.valuation.calculateNetWorth(buildNetWorthInputs(emptyWorkbooks(), quotes), { date: day });
    expect(result).toEqual({ rows: [], biggestExposureCurrency: 'USD' });
  });

  it('keeps native currencies and excludes uncleared and future Cash entries', () => {
    const workbooks = emptyWorkbooks();
    const cash = { date: day, isDeposit: true, currencyCode: 'QAR', source: 'manual', categoryID: '', serialNumber: 1 } as const;
    workbooks.cash.entries = [
      { ...cash, id: 'cleared', amount: 120 },
      { ...cash, id: 'pending', amount: 999, isPending: true, serialNumber: 2 },
      { ...cash, id: 'future', date: '2026-11-16', amount: 999, serialNumber: 3 },
    ];
    workbooks.bank.settings.accounts = [{ id: 'pk-bank', name: 'Fixture bank', currencyCode: 'PKR', openingBalance: 340 }];
    const result = CalculationEngine.valuation.calculateNetWorth(buildNetWorthInputs(workbooks, quotes), { date: day });
    expect(result).toEqual({
      rows: [
        { currency: 'PKR', assets: 340, liabilities: 0, net: 340, breakdown: [{ module: 'Bank', amount: 340 }] },
        { currency: 'QAR', assets: 120, liabilities: 0, net: 120, breakdown: [{ module: 'Cash', amount: 120 }] },
      ],
      biggestExposureCurrency: 'PKR',
    });
  });

  it('values the active broker ledger with the live quote', () => {
    const workbooks = emptyWorkbooks();
    workbooks.qse.transactions = [
      { id: 'trade', date: day, ticker: 'QNBK', action: 'BUY', shares: 10, price: 10, feeOverride: 0 },
    ];
    workbooks.qse.transfers = [{ id: 'deposit', date: day, type: 'DEPOSIT', gross: 200, fee: 0 }];
    const inputs = buildNetWorthInputs(workbooks, { ...quotes, qse: { QNBK: [{ date: day, price: 15 }] } });
    // QAR 100 cash plus QAR 150 market value minus QAR 0.41 estimated exit fee.
    expect(CalculationEngine.valuation.calculateNetWorth(inputs, { date: day }).rows).toEqual([
      { currency: 'QAR', assets: 249.59, liabilities: 0, net: 249.59, breakdown: [{ module: 'Stocks (QSE)', amount: 249.59 }] },
    ]);
  });
});
