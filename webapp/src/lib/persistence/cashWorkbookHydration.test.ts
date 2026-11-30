// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { CashEntry } from '../../types/cashWorkbook';
import { hydrateCashWorkbook } from './cashWorkbookHydration';

describe('saved Cash workbook hydration', () => {
  it('applies dashboard defaults when RTDB has no Cash entries', () => {
    expect(hydrateCashWorkbook(null)).toEqual({
      settings: { defaultCurrency: 'USD' },
      entries: [],
    });
    expect(hydrateCashWorkbook({
      _updated: '2026-11-30T09:00:00Z',
      settings: { defaultCurrency: 'QAR', includeInNetWorth: false },
    })).toEqual({
      settings: { defaultCurrency: 'QAR', includeInNetWorth: false },
      entries: [],
    });
  });

  it('preserves native amounts and existing fields while hydrating legacy entries', () => {
    const common = { currencyCode: 'QAR', category: 'Grocery', source: 'manual' };
    const entries = [
      { ...common, id: 'later', date: '2026-11-30', type: 'OUT', isDeposit: true, amount: 30, serialNumber: 5 },
      { ...common, id: 'middle', date: '2026-11-29', type: 'OUT', amount: 2.71, categoryID: 'saved-category' },
      { ...common, id: 'earlier', date: '2026-11-28', type: 'IN', amount: 15.65 },
    ] as CashEntry[];
    const workbook = hydrateCashWorkbook({ entries });

    expect(workbook.entries).toMatchObject([
      { id: 'later', amount: 30, isDeposit: true, serialNumber: 5, categoryID: 'cat_grocery' },
      { id: 'middle', amount: 2.71, isDeposit: false, serialNumber: 7, categoryID: 'saved-category' },
      { id: 'earlier', amount: 15.65, isDeposit: true, serialNumber: 6, currencyCode: 'QAR' },
    ]);
    expect(entries[2]).not.toHaveProperty('isDeposit');
  });
});
