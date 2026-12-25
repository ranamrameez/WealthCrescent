import { describe, expect, it } from 'vitest';
import { cashSummary } from '../cashSummary';

describe('cashSummary dividend cash treatment', () => {
  it('includes recorded dividends in cash balance, net worth and net P/L', () => {
    const dividends = [{ id: 'dividend', date: '2026-01-02', ticker: 'AAA', perShare: 0.5, shares: 10, amount: 5 }];
    const result = cashSummary([], [], [], {}, () => 0, [], dividends);
    expect(result.totalDividends).toBe(5);
    expect(result.cashBalance).toBe(5);
    expect(result.netWorth).toBe(5);
    expect(result.netPL).toBe(5);
    expect(result.ledger[0]).toMatchObject({ kind: 'dividend', sourceId: 'dividend', amount: 5, balance: 5 });
  });
});


it('deducts fees allocated to unmatched oversell shares without treating their proceeds as realized profit', () => {
  const transactions = [
    { id: 'buy', date: '2026-01-01', ticker: 'AAA', action: 'BUY' as const, shares: 10, price: 10 },
    { id: 'oversell', date: '2026-01-02', ticker: 'AAA', action: 'SELL' as const, shares: 15, price: 10 },
  ];
  const calcFee = (_amount: number, isBuy: boolean) => isBuy ? 0 : 10;
  const result = cashSummary(transactions, [], [], {}, calcFee);
  expect(result.unmatchedSellFees).toBeCloseTo(10 / 3, 8);
  expect(result.netPL).toBeCloseTo(-10, 8);
  expect(result.cashBalance).toBeCloseTo(40, 8);
});

describe('cashSummary all-in realized P/L (regression 2026-12-25)', () => {
  it('includes rewards/adjustments, dividends, trade fees and transfer fees in realized P/L and net worth', () => {
    const transactions = [
      { id: 'buy', date: '2026-01-01', ticker: 'AAA', action: 'BUY' as const, shares: 10, price: 10 },
      { id: 'sell', date: '2026-01-02', ticker: 'AAA', action: 'SELL' as const, shares: 10, price: 12 },
    ];
    const transfers = [{ id: 'dep', date: '2026-01-01', type: 'DEPOSIT' as const, gross: 200, fee: 10 }];
    const adjustments = [
      { id: 'reward', date: '2026-01-02', amount: 5, note: 'Trading reward' },
      { id: 'correction', date: '2026-01-02', amount: -2, note: 'Adjustment' },
    ];
    const dividends = [{ id: 'div', date: '2026-01-02', ticker: 'AAA', perShare: 0.3, shares: 10, amount: 3 }];
    // Trade fee: 1 per trade. Trade realized = 120 - 1 - (100 + 1) = 18.
    const result = cashSummary(transactions, transfers, adjustments, {}, () => 1, undefined, dividends);
    // All-in realized = 18 + 5 - 2 + 3 - 10 transfer fee = 14.
    expect(result.realizedPL).toBeCloseTo(14, 8);
    expect(result.netPL).toBeCloseTo(result.realizedPL + result.unrealizedPL, 8);
    // Net worth (cash, no holdings): 200-10 -101 +119 +5-2 +3 = 214.
    expect(result.cashBalance).toBeCloseTo(214, 8);
    expect(result.netWorth).toBeCloseTo(214, 8);
    expect(result.tradingFees).toBe(2);
    expect(result.transferFees).toBe(10);
    expect(result.totalRewards).toBe(3);
  });
});
