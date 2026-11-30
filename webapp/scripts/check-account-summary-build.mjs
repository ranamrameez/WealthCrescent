import assert from 'node:assert/strict';
import { calculateAccountSummaryValuation } from '../../backend/dist/account-summary-valuation.mjs';

const date = '2026-11-30';
const quotes = { qse: {}, psx: {} };
const exchange = {
  settings: {}, transactions: [], transfers: [], adjustments: [],
  dividends: [], priceHistory: {}, marketPrices: {},
};
const workbooks = {
  cash: { entries: [], settings: {} },
  bank: { settings: { accounts: [] }, transactions: [] },
  creditCards: { cards: [], transactions: [] },
  personalLoans: { loans: [], repayments: [] },
  emiLoans: { entries: [], repayments: [] },
  funds: { ...exchange, funds: [] },
  qse: exchange,
  psx: exchange,
};

assert.deepEqual(calculateAccountSummaryValuation(workbooks, quotes, date), {
  rows: [], biggestExposureCurrency: 'USD',
});

workbooks.cash.entries = [{ date, amount: 125, currencyCode: 'QAR', isDeposit: true }];
workbooks.bank.settings.accounts = [{ id: 'fixture', currencyCode: 'PKR', openingBalance: 200 }];
assert.deepEqual(calculateAccountSummaryValuation(workbooks, quotes, date), {
  rows: [
    { currency: 'PKR', assets: 200, liabilities: 0, net: 200, breakdown: [{ module: 'Bank', amount: 200 }] },
    { currency: 'QAR', assets: 125, liabilities: 0, net: 125, breakdown: [{ module: 'Cash', amount: 125 }] },
  ],
  biggestExposureCurrency: 'PKR',
});
