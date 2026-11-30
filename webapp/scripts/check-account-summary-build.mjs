import assert from 'node:assert/strict';
import { calculateAccountSummaryValuation, hydrateAccountSummaryWorkbooks } from '../../backend/dist/account-summary-valuation.mjs';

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


const emptySnapshots = {
  cash: null,
  bank: null,
  creditCards: null,
  personalLoans: null,
  emiLoans: null,
  funds: null,
  qse: null,
  psx: null,
};
const empty = hydrateAccountSummaryWorkbooks(emptySnapshots);
assert.equal(empty.cash.settings.defaultCurrency, 'USD');
assert.deepEqual(empty.creditCards.cards, []);
assert.deepEqual(empty.personalLoans.loans, []);
assert.deepEqual(empty.emiLoans.repayments, []);
assert.deepEqual(empty.funds.transfers, []);
assert.deepEqual(empty.qse.transactions, []);
assert.deepEqual(empty.psx.transactions, []);
assert.deepEqual(calculateAccountSummaryValuation(empty, quotes, date), {
  rows: [], biggestExposureCurrency: 'USD',
});

const persisted = hydrateAccountSummaryWorkbooks({
  ...emptySnapshots,
  cash: {
    _updated: date,
    entries: [
      { id: 'cash', date, amount: 125.37, currencyCode: 'QAR', type: 'IN' },
      { id: 'future', date: '2026-12-01', amount: 250, currencyCode: 'QAR', type: 'OUT' },
    ],
  },
  bank: {
    settings: { accounts: [{ id: 'bank', currencyCode: 'PKR', openingBalance: 200 }] },
    transactions: [{ id: 'bank-tx', accountId: 'bank', date, amount: -25.5, isDeposit: true }],
  },
  creditCards: { _updated: date },
});
assert.equal('_updated' in persisted.cash, false);
assert.equal('_updated' in persisted.creditCards, false);
assert.equal(persisted.bank.transactions[0].isDeposit, false);
assert.deepEqual(calculateAccountSummaryValuation(persisted, quotes, date), {
  rows: [
    { currency: 'PKR', assets: 174.5, liabilities: 0, net: 174.5, breakdown: [{ module: 'Bank', amount: 174.5 }] },
    { currency: 'QAR', assets: 125.37, liabilities: 0, net: 125.37, breakdown: [{ module: 'Cash', amount: 125.37 }] },
  ],
  biggestExposureCurrency: 'PKR',
});
