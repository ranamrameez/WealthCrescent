import { psxDatasetCachePath, readPsxQuotePoints } from '../../../../../functions/psxQuoteInputs.mjs';
import { describe, expect, it } from 'vitest';
import { createEmptyPSXWorkbook } from '../../../store/defaultPsxWorkbook';
import { applyLivePsx, parsePsxScreener } from '../livePsx';

describe('PSX live prices', () => {
  it('parses the one-call screener snapshot and rejects invalid rows', () => {
    const points = parsePsxScreener({
      data: [
        { symbol: ' ogdc ', price: 327.8 },
        { symbol: 'PPL', price: '214.50' },
        { symbol: 'BAD', price: 0 },
        { symbol: '', price: 10 },
      ],
      meta: { timestamp: '2026-10-22T06:30:00Z' },
    });
    expect(Object.keys(points)).toEqual(['OGDC', 'PPL']);
    expect(points.OGDC[0]).toMatchObject({ price: 327.8, time: '2026-10-22T06:30:00Z', date: '2026-10-22' });
  });

  it('reads server quote inputs from the same cache and falls back to the screener', async () => {
    const time = '2026-10-22T19:30:00Z';
    const prices = { data: [{ symbol: ' ogdc ', price: '327.80', source: 'psx-lens' }], meta: { timestamp: time } };
    const screener = { data: [{ symbol: 'PPL', price: 210 }, { symbol: 'INVALID', price: 0 }], meta: { timestamp: time } };
    const reads: string[] = [];
    const cache = new Map([
      [psxDatasetCachePath('/prices'), { payload: JSON.stringify(prices), fetchedAt: Date.parse(time) }],
      [psxDatasetCachePath('/screener'), { payload: JSON.stringify(screener), fetchedAt: Date.parse(time) }],
    ]);
    const db = {
      ref(path: string) {
        reads.push(path);
        return { get: async () => ({ val: () => cache.get(path) ?? null }) };
      },
    };

    await expect(readPsxQuotePoints(db)).resolves.toEqual({
      OGDC: [{ date: '2026-10-23', time, price: 327.8, provider: 'psx-lens' }],
    });
    expect(reads).toEqual(['PSX/api/002f007000720069006300650073']);
    cache.delete(psxDatasetCachePath('/prices'));
    reads.length = 0;
    await expect(readPsxQuotePoints(db)).resolves.toEqual(parsePsxScreener(screener));
    expect(reads).toEqual(['PSX/api/002f007000720069006300650073', 'PSX/api/002f00730063007200650065006e00650072']);

    cache.clear();
    await expect(readPsxQuotePoints(db)).rejects.toThrow('Shared PSX dataset is unavailable.');
  });

  it('overlays newer live prices without mutating storage and preserves newer manual prices', () => {
    const workbook = createEmptyPSXWorkbook();
    workbook.marketPrices.OGDC = 330;
    workbook.priceHistory.OGDC = [{ date: '2026-10-22', time: '2026-10-22T07:00:00Z', price: 330 }];
    const live = { OGDC: [{ date: '2026-10-22', time: '2026-10-22T06:30:00Z', price: 327.8 }], PPL: [{ date: '2026-10-22', time: '2026-10-22T06:30:00Z', price: 214.5 }] };
    const view = applyLivePsx(workbook, live);
    expect(view.marketPrices.OGDC).toBe(330);
    expect(view.marketPrices.PPL).toBe(214.5);
    expect(view.priceHistory.OGDC).toHaveLength(2);
    expect(workbook.priceHistory.OGDC).toHaveLength(1);
    expect(workbook.marketPrices.PPL).toBeUndefined();
  });
});
