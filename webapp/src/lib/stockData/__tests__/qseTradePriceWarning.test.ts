import { expect, it } from 'vitest';
import type { Transaction } from '../../../types/workbook';
import { createEmptyWorkbook } from '../../../store/defaultWorkbook';
import { qseTradePriceWarning } from '../qseTradePriceWarning';

const now = Date.parse('2026-11-29T10:00:00Z');
const fill: Transaction = { ticker: 'IQCD', action: 'BUY', shares: 1, date: '2026-11-22', time: '12:00', timezone: 'Asia/Qatar', price: 10.15 };
const stale = { IQCD: [{ price: 8.594, date: '2026-11-26', time: '2026-11-26T10:00:00Z' }] };

it('falls back to the last executed IQCD fill when the shared quote is stale', () => {
  const workbook = createEmptyWorkbook();
  workbook.transactions = [fill, { ...fill, price: 8.6, date: '2026-11-28', isPending: true }];
  expect(qseTradePriceWarning({ ticker: 'iqcd', price: 10.19 }, workbook, stale, now)).toBeNull();
  const warning = qseTradePriceWarning({ ticker: 'IQCD', price: 12 }, workbook, stale, now);
  expect(warning?.text).toContain('last executed trade in this broker ledger, 7 d old');
  expect(warning?.text).toContain('shared QSE feed is stale (3 d old)');
});

it('reports fresh quote source and age only when the threshold is exceeded', () => {
  const workbook = createEmptyWorkbook();
  const live = { IQCD: [{ price: 10.15, date: '2026-11-29', time: '2026-11-29T09:45:00Z' }] };
  expect(qseTradePriceWarning({ ticker: 'IQCD', price: 10.19 }, workbook, live, now)).toBeNull();
  expect(qseTradePriceWarning({ ticker: 'IQCD', price: 12 }, workbook, live, now)?.text).toContain('shared QSE feed, 15 min old');
  workbook.settings.priceWarningMutedTickers = ['IQCD'];
  expect(qseTradePriceWarning({ ticker: 'IQCD', price: 12 }, workbook, live, now)).toBeNull();
});

it('ignores an undated saved price when neither a quote nor an executed fill exists', () => {
  const workbook = createEmptyWorkbook();
  workbook.marketPrices.IQCD = 8.594;
  expect(qseTradePriceWarning({ ticker: 'IQCD', price: 10.19 }, workbook, {}, now)).toBeNull();
  workbook.transactions = [fill];
  expect(qseTradePriceWarning({ ticker: 'IQCD', price: 12 }, workbook, {}, now)?.text)
    .toContain('No timestamped market quote is available');
});
