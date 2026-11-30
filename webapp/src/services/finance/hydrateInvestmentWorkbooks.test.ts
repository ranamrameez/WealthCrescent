// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { createEmptyFundsWorkbook } from '../../store/defaultFundsWorkbook';
import { createEmptyPSXWorkbook } from '../../store/defaultPsxWorkbook';
import { createEmptyWorkbook } from '../../store/defaultWorkbook';
import { hydrateInvestmentWorkbooks } from './hydrateInvestmentWorkbooks';

describe('portable investment workbook hydration', () => {
  it('returns the web defaults for missing workbooks', () => {
    expect(hydrateInvestmentWorkbooks({ qse: null, psx: null, funds: null })).toEqual({
      qse: createEmptyWorkbook(),
      psx: createEmptyPSXWorkbook(),
      funds: createEmptyFundsWorkbook(),
    });
  });

  it('restores sparse Firebase data and keeps investments in their saved broker and currency', () => {
    const date = '2026-11-30';
    const { qse, psx, funds } = hydrateInvestmentWorkbooks({
      qse: { _updated: date, marketPrices: { QNBK: 15 } },
      psx: {
        brokerMigrationVersion: 0,
        activeBrokerId: 'psx-al-habib-capital-markets',
        transactions: [{ date, ticker: 'OGDC', action: 'BUY', shares: 10, price: 300 }],
      },
      funds: {
        settings: { defaultCurrency: 'QAR', includeCashInNetWorth: true },
        transfers: [{ id: 'legacy-funds-deposit', date, type: 'DEPOSIT', gross: 200, fee: 0 }],
      },
    });

    expect(qse).not.toHaveProperty('_updated');
    expect(qse.marketPrices).toEqual({ QNBK: 15 });
    expect(qse.transactions).toEqual([]);
    expect(psx.activeBrokerId).toBe('psx-js-zindigi');
    expect(psx.transactions[0]).toMatchObject({
      id: expect.any(String), brokerId: 'psx-js-zindigi', globalTransactionIndex: 1,
    });
    expect(psx.brokerProfiles?.filter(profile => profile.id !== 'psx-js-zindigi').flatMap(profile => profile.data?.transactions ?? [])).toEqual([]);
    expect(funds.settings).toMatchObject({ defaultCurrency: 'QAR', legacyTransferCurrency: 'QAR', cashLedgerMigrationVersion: 1 });
    expect(funds.transfers[0]).toMatchObject({ date, gross: 200, fee: 0 });
    expect(funds.transfers[0]).not.toHaveProperty('currencyCode');
  });
});
