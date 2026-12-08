import { beforeEach, describe, expect, it, vi } from 'vitest';
import { parseAhlOrderHistory } from '../../lib/ahlOrderHistory';
import { createEmptyPSXWorkbook } from '../../store/defaultPsxWorkbook';
import { usePSXWorkbookStore } from '../../store/psxWorkbookStore';
import { applyAhlOrderReview, prepareAhlOrderReview } from './ahlOrderReview';

const auth = vi.hoisted(() => ({ uid: 'fixture-owner' }));
const cloud = vi.hoisted(() => ({ commit: vi.fn() }));
vi.mock('../../lib/firebase/useAuthState', () => ({ getCurrentUser: () => auth }));
vi.mock('../../lib/firebase/useWorkbookCloudSync', () => ({
  commitReviewedCloudWorkbook: (...args: unknown[]) => cloud.commit(...args),
}));
vi.mock('./brokerStatementCoverage', async importOriginal => {
  const actual = await importOriginal<typeof import('./brokerStatementCoverage')>();
  return { ...actual, saveBrokerReconciliationBackup: vi.fn().mockResolvedValue(undefined) };
});

const ahl = 'psx-al-habib-capital-markets';
const other = 'psx-js-zindigi';
const header = ['Scrip', 'Quantity', 'Gross Rate', 'Type', 'Execution Date', 'Clearing Date'];
const buy = ['OGDC', '2', '312.73', 'BUY', '13/11/2026', '16/11/2026'];
const sell = ['OGDC', '2', '313.05', 'SELL', '16/11/2026', '17/11/2026'];
const fills = parseAhlOrderHistory([[header, buy, buy, sell]]);
const store = usePSXWorkbookStore.getState;
const selection = (...indexes: number[]) => new Set(indexes.map(index => fills[index].sourceId));
const preview = () => prepareAhlOrderReview(fills, ahl, auth.uid);

describe('AHL order-history review and cloud persistence', () => {
  beforeEach(() => {
    auth.uid = 'fixture-owner';
    cloud.commit.mockReset();
    cloud.commit.mockImplementation(async (_uid: string, _path: string, _expected: unknown, next: unknown, applyLocal?: (workbook: unknown) => void) => {
      applyLocal?.(next);
    });
    store().setWorkbook(createEmptyPSXWorkbook());
    store().setActiveBroker(ahl);
  });

  it('saves distinct identical fills only in the AHL ledger and skips them on replay', async () => {
    expect(await applyAhlOrderReview(preview(), selection(0, 1, 2))).toBe(3);
    const trades = store().workbook.transactions;
    expect(trades).toHaveLength(3);
    expect(new Set(trades.map(trade => trade.id)).size).toBe(3);
    expect(trades.every(trade => trade.brokerId === ahl)).toBe(true);
    expect(trades.map(trade => trade.date)).toEqual(['2026-11-13', '2026-11-13', '2026-11-16']);
    expect(preview().rows.map(row => row.status)).toEqual(['existing', 'existing', 'existing']);
    await expect(applyAhlOrderReview(preview(), selection(0))).rejects.toThrow(/available fill/);
    store().setActiveBroker(other);
    expect(store().workbook.transactions).toEqual([]);
    store().setActiveBroker(ahl);
    expect(store().workbook.transactions).toEqual(trades);
  });

  it('preserves a matching manual trade and adds an overlapping fill only when selected', async () => {
    store().addTransaction({ date: '2026-11-13', ticker: 'OGDC', shares: 2, price: 312.73, action: 'BUY', feeOverride: 1 });
    const review = preview();
    expect(review.rows.map(row => row.status)).toEqual(['existing', 'overlap', 'new']);
    expect(await applyAhlOrderReview(review, selection(1))).toBe(1);
    expect(store().workbook.transactions).toHaveLength(2);
    expect(store().workbook.transactions[0].feeOverride).toBe(1);
    expect(preview().rows.map(row => row.status)).toEqual(['existing', 'existing', 'new']);
  });

  it('reconciles executions inclusively and preserves uncovered and pending trades', async () => {
    const add = (id: string, date: string, price: number, isPending = false) => store().addTransaction({ id, date, price, isPending, ticker: 'OGDC', action: 'BUY', shares: 2 });
    add('older', '2026-10-31', 312.73);
    add('extra', '2026-11-01', 312.74);
    add('pending', '2026-11-29', 312.74, true);
    add('later', '2026-11-30', 312.73);
    const range = { from: '2026-11-01', to: '2026-11-29' };
    const review = () => prepareAhlOrderReview(fills, ahl, auth.uid, range);
    expect(review().removals.map(row => row.id)).toEqual(['extra']);
    expect(await applyAhlOrderReview(review(), new Set())).toBe(3);
    expect(store().workbook.transactions.map(row => row.id)).toEqual(expect.arrayContaining(['older', 'pending', 'later']));
    expect(store().workbook.transactions).toHaveLength(6);
    expect(review().removals).toEqual([]);
    expect(await applyAhlOrderReview(review(), new Set())).toBe(0);
    expect(() => prepareAhlOrderReview(fills, ahl, auth.uid, { ...range, to: '2026-11-15' })).toThrow(/complete statement date range/);
  });

  it('rejects stale reviews after broker or account changes', async () => {
    const review = preview();
    store().setActiveBroker(other);
    await expect(applyAhlOrderReview(review, selection(0))).rejects.toThrow();
    expect(store().workbook.transactions).toEqual([]);
    store().setActiveBroker(ahl);
    auth.uid = 'different-owner';
    await expect(applyAhlOrderReview(review, selection(0))).rejects.toThrow(/account or workbook changed/);
    expect(store().workbook.transactions).toEqual([]);
  });

  it('rejects unmatched sells and cloud revisions changed after review without touching the in-memory ledger', async () => {
    const review = preview();
    await expect(applyAhlOrderReview(review, selection(2))).rejects.toThrow(/unmatched OGDC sell shares/);
    cloud.commit.mockRejectedValueOnce(new Error('Cloud data changed after this import was reviewed.'));
    await expect(applyAhlOrderReview(review, selection(0))).rejects.toThrow(/Cloud data changed/);
    expect(store().workbook.transactions).toEqual([]);
  });
});
