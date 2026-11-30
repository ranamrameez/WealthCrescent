import { describe, expect, it } from 'vitest';
import { combinedQsePrices, normalizeQseLivePrices, qatarDay, readQseQuotePoints, selectQseLivePriceTickers } from '../qsePrices';
describe('Shared QSE and manual observations', () => {
  it('retains both sources and reported bounds without mutating private history', () => {
    const manual=[{date:'2026-10-11',time:'2026-10-11T09:00:00Z',price:11}];
    const shared={key:{date:'2026-10-11',time:'2026-10-11T09:00:00Z',price:11,dayHigh:13,dayLow:9}};
    const rows=combinedQsePrices(shared,manual,'2026-10-11','2026-10-11');
    expect(rows).toHaveLength(2);expect(new Set(rows.map(p=>p.source))).toEqual(new Set(['manual','shared']));
    expect(rows.find(p=>p.source==='shared')?.dayHigh).toBe(13);
    expect(manual[0]).not.toHaveProperty('source');expect(shared.key).not.toHaveProperty('source');
  });
  it('uses Qatar dates at midnight and excludes invalid prices and other days', () => {
    expect(qatarDay('2026-10-10T21:00:00Z')).toBe('2026-10-11');
    const rows=combinedQsePrices({key:{date:'2026-10-10',time:'2026-10-10T21:00:00Z',price:12}},[{date:'2026-10-10',price:5},{date:'2026-10-11',price:0}],'2026-10-11','2026-10-11');
    expect(rows).toHaveLength(1);expect(rows[0].date).toBe('2026-10-11');
  });
});

describe('QSE live valuation feed inputs', () => {
  it('selects unique safe ticker keys in a stable order', () => {
    const buy = { ticker: 'QNBK', action: 'BUY', shares: 1, price: 10 } as const;
    expect(selectQseLivePriceTickers({
      transactions: [{ ...buy, date: '2026-11-01' }],
      watchlist: [{ ticker: 'QNBK', target: 10 }, { ticker: '../bad', target: 10 }],
      tradePlans: [{ id: 'plan', name: 'Plan', createdAt: '2026-11-01', defaultTicker: 'QIBK', legs: [{ ...buy, ticker: 'GWCS' }] }],
      priceHistory: { QFLS: [], qnbk: [] },
    })).toEqual(['GWCS', 'QFLS', 'QIBK', 'QNBK']);
  });

  it('uses Qatar calendar dates and skips malformed snapshots', () => {
    expect(normalizeQseLivePrices({
      first: { date: '2026-10-10', time: '2026-10-10T21:00:00Z', price: 12 },
      badTime: { time: 'invalid', price: 12 },
      badPrice: { time: '2026-10-10T21:00:00Z', price: '12' },
      empty: null,
    })).toEqual([{ date: '2026-10-11', time: '2026-10-10T21:00:00Z', price: 12 }]);
    expect(normalizeQseLivePrices(null)).toEqual([]);
  });
});

describe('QSE server quote reader', () => {
  const emptyWorkbook = { transactions: [], watchlist: [], tradePlans: [], priceHistory: {} };

  it('uses bounded time-ordered reads for valid dashboard ticker keys only', async () => {
    const queries: Array<[string, string, number]> = [];
    const database = {
      ref: (path: string) => ({
        orderByChild: (field: string) => ({
          limitToLast: (count: number) => ({
            async get() {
              queries.push([path, field, count]);
              const rows = path.includes('/QNBK/') ? {
                good: { time: '2026-10-10T21:00:00Z', price: 12 },
                malformed: { time: '2026-10-10T21:00:00Z', price: '12' },
              } : null;
              return { val: () => rows };
            },
          }),
        }),
      }),
    };
    await expect(readQseQuotePoints(database, emptyWorkbook)).resolves.toEqual({});
    expect(queries).toEqual([]);

    const workbook = {
      ...emptyWorkbook,
      watchlist: [{ ticker: 'QNBK', target: 10 }, { ticker: '../bad', target: 10 }],
      priceHistory: { QIBK: [], QNBK: [] },
    };
    await expect(readQseQuotePoints(database, workbook)).resolves.toEqual({
      QIBK: [],
      QNBK: [{ date: '2026-10-11', time: '2026-10-10T21:00:00Z', price: 12 }],
    });
    expect(queries).toEqual([
      ['QSE/tickers/QIBK/allPrices', 'time', 1000],
      ['QSE/tickers/QNBK/allPrices', 'time', 1000],
    ]);
  });

  it('preserves the distinction between unavailable data and an empty quote history', async () => {
    const failure = new Error('database unavailable');
    const database = {
      ref: () => ({
        orderByChild: () => ({
          limitToLast: () => ({
            async get() { throw failure; },
          }),
        }),
      }),
    };
    await expect(readQseQuotePoints(database, {
      ...emptyWorkbook, priceHistory: { QNBK: [] },
    })).rejects.toBe(failure);
  });
});
