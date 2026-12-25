import { beforeEach, describe, expect, it } from 'vitest';
import { createWorkbookStore, type BaseWorkbook } from '../createWorkbookStore';
import { createEmptyPSXWorkbook } from '../defaultPsxWorkbook';
import { computePositions } from '../../lib/calc/positions';
import { buildCashLedger } from '../../lib/calc/cashLedger';
import { sortTransactionsChronological } from '../../lib/calc/sortTransactions';

interface TestSettings {
  currency: string;
}

type TestWorkbook = BaseWorkbook<TestSettings>;

function createEmptyTestWorkbook(): TestWorkbook {
  return {
    settings: { currency: 'USD' },
    transactions: [],
    transfers: [],
    adjustments: [],
    marketPrices: {},
    priceHistory: {},
    watchlist: [],
    dividends: [],
    dividendEstimates: {},
    tradePlans: [],
  };
}

function createEmptyBrokerTestWorkbook(): TestWorkbook {
  return {
    ...createEmptyTestWorkbook(),
    brokerProfiles: [
      { id: 'broker-a', name: 'Broker A', settings: { currency: 'USD' }, data: { transactions: [], transfers: [], adjustments: [], dividends: [], tradePlans: [] } },
      { id: 'broker-b', name: 'Broker B', settings: { currency: 'GBP' }, data: { transactions: [], transfers: [], adjustments: [], dividends: [], tradePlans: [] } },
    ],
    activeBrokerId: 'broker-a',
    brokerMigrationVersion: 1,
  };
}

describe('broker profile isolation', () => {
  it('ignores legacy device snapshots and never writes a workbook to browser storage', () => {
    const legacy = JSON.stringify({ ...createEmptyTestWorkbook(), transactions: [{ id: 'device-only', date: '2026-10-01', ticker: 'OLD', action: 'BUY', shares: 1, price: 5 }] });
    localStorage.setItem('test_cloud_only_workbook', legacy);
    const useStore = createWorkbookStore('test_cloud_only_workbook', createEmptyTestWorkbook);
    expect(useStore.getState().workbook.transactions).toEqual([]);
    useStore.getState().addTransaction({ date: '2026-10-02', ticker: 'NEW', action: 'BUY', shares: 1, price: 6 });
    expect(useStore.getState().workbook.transactions).toHaveLength(1);
    expect(localStorage.getItem('test_cloud_only_workbook')).toBe(legacy);
    localStorage.removeItem('test_cloud_only_workbook');
  });
  it('keeps trades and settings isolated when switching broker profiles', () => {
    const useStore = createWorkbookStore('test_broker_profile_switch', createEmptyBrokerTestWorkbook);
    // The FAB's Add Trade form uses the bulk-add path, so exercise that path here.
    useStore.getState().addTransactions([{ date: '2026-10-01', ticker: 'AAA', action: 'BUY', shares: 10, price: 5 }]);
    useStore.getState().updateSettings({ currency: 'EUR' });
    expect(useStore.getState().workbook.transactions[0].brokerId).toBe('broker-a');

    useStore.getState().setActiveBroker('broker-b');
    expect(useStore.getState().workbook.transactions).toEqual([]);
    expect(useStore.getState().workbook.settings.currency).toBe('GBP');
    useStore.getState().addTransactions([{ date: '2026-10-02', ticker: 'BBB', action: 'BUY', shares: 2, price: 8 }]);
    expect(useStore.getState().workbook.transactions[0].brokerId).toBe('broker-b');

    useStore.getState().setActiveBroker('broker-a');
    expect(useStore.getState().workbook.transactions.map((tx) => tx.ticker)).toEqual(['AAA']);
    expect(useStore.getState().workbook.settings.currency).toBe('EUR');
    useStore.getState().setActiveBroker('broker-b');
    expect(useStore.getState().workbook.transactions.map((tx) => tx.ticker)).toEqual(['BBB']);
    localStorage.removeItem('test_broker_profile_switch');
  });

  it('stores and edits a transfer against a non-active broker profile without switching portfolios', () => {
    const useStore = createWorkbookStore('test_broker_profile_transfer', createEmptyBrokerTestWorkbook);
    useStore.getState().addTransfer({
      id: 'broker-b-transfer',
      brokerId: 'broker-b',
      date: '2026-10-03',
      type: 'DEPOSIT',
      gross: 500,
      fee: 2,
    });
    expect(useStore.getState().workbook.transfers).toHaveLength(0);
    expect(useStore.getState().workbook.brokerProfiles?.[1].data?.transfers).toMatchObject([
      { id: 'broker-b-transfer', brokerId: 'broker-b', gross: 500 },
    ]);

    useStore.getState().updateTransfer('broker-b-transfer', { gross: 650 });
    expect(useStore.getState().workbook.brokerProfiles?.[1].data?.transfers[0].gross).toBe(650);

    useStore.getState().setActiveBroker('broker-b');
    expect(useStore.getState().workbook.transfers[0].gross).toBe(650);
    useStore.getState().deleteTransfer('broker-b-transfer');
    expect(useStore.getState().workbook.transfers).toHaveLength(0);
    localStorage.removeItem('test_broker_profile_transfer');
  });

  it('switches to a sparse RTDB profile without settings or array collections (regression 2026-12-25)', () => {
    const sparse = createEmptyBrokerTestWorkbook();
    const useStore = createWorkbookStore('test_broker_profile_sparse', () => sparse);
    useStore.setState({ workbook: {
      ...sparse,
      brokerProfiles: [
        sparse.brokerProfiles![0],
        // RTDB shape: settings dropped, collections object-shaped/missing.
        { id: 'broker-b', name: 'Broker B', data: { transactions: { 0: { id: 'b1', date: '2026-10-02', ticker: 'BBB', action: 'BUY', shares: 2, price: 8 } } } },
      ] as never,
    } });
    expect(() => useStore.getState().setActiveBroker('broker-b')).not.toThrow();
    const wb = useStore.getState().workbook;
    expect(wb.activeBrokerId).toBe('broker-b');
    expect(wb.settings.currency).toBe('USD');
    expect(wb.transactions.map((tx) => tx.ticker)).toEqual(['BBB']);
    expect(wb.transfers).toEqual([]);
    expect(wb.adjustments).toEqual([]);
    expect(wb.dividends).toEqual([]);
    expect(wb.tradePlans).toEqual([]);
  });

  it('normalizes a sparse cloud workbook with missing collections (blank-page regression 2026-12-25)', () => {
    const useStore = createWorkbookStore('test_sparse_cloud_workbook', createEmptyBrokerTestWorkbook);
    expect(() => useStore.getState().setWorkbook({
      settings: { currency: 'QAR' },
      brokerProfiles: [{ id: 'broker-a', name: 'Broker A' }],
      activeBrokerId: 'broker-a',
    } as never)).not.toThrow();
    const wb = useStore.getState().workbook;
    expect(wb.transactions).toEqual([]);
    expect(wb.watchlist).toEqual([]);
    expect(wb.marketPrices).toEqual({});
    expect(wb.brokerProfiles?.[0].settings.currency).toBe('QAR');
  });

  it('does not allow switching to a deactivated broker profile', () => {
    const useStore = createWorkbookStore('test_broker_profile_deactivated', () => ({
      ...createEmptyBrokerTestWorkbook(),
      brokerProfiles: createEmptyBrokerTestWorkbook().brokerProfiles!.map((p) =>
        p.id === 'broker-b' ? { ...p, deactivated: true } : p),
    }));
    useStore.getState().setActiveBroker('broker-b');
    expect(useStore.getState().workbook.activeBrokerId).toBe('broker-a');
    localStorage.removeItem('test_broker_profile_deactivated');
  });

  it('migrates legacy exchange-wide trades and settings into the default broker profile', () => {
    const useStore = createWorkbookStore('test_broker_profile_migration', createEmptyBrokerTestWorkbook);
    useStore.getState().setWorkbook({ ...createEmptyBrokerTestWorkbook(), settings: { currency: 'QAR' }, transactions: [{ id: 'legacy', date: '2026-10-01', ticker: 'OLD', action: 'BUY', shares: 3, price: 7 }] });
    expect(useStore.getState().workbook.transactions[0]).toMatchObject({ id: 'legacy', brokerId: 'broker-a' });
    expect(useStore.getState().workbook.brokerProfiles?.[0].settings.currency).toBe('QAR');
    expect(useStore.getState().workbook.brokerProfiles?.[0].data?.transactions).toHaveLength(1);
  });
  it('attaches legacy PSX trades and cash records to JS Zindagi even if another profile was selected', () => {
    const legacy = createEmptyPSXWorkbook();
    const useStore = createWorkbookStore('test_psx_zindigi_migration', createEmptyPSXWorkbook);
    useStore.getState().setWorkbook({
      ...legacy, activeBrokerId: 'psx-al-habib-capital-markets', brokerMigrationVersion: 0,
      settings: { ...legacy.settings, feePct: 0.123 },
      transactions: [{ id: 'old-psx-trade', date: '2026-09-01', ticker: 'ABC', action: 'BUY', shares: 10, price: 12.34, transactionIndex: 1, globalTransactionIndex: 1, perTickerIndex: 1, accountingOrder: 1, feeOverride: 1.25 }],
      transfers: [{ id: 'old-psx-cash', date: '2026-09-02', type: 'DEPOSIT', gross: 1000, fee: 5 }],
      marketPrices: { ABC: 12.5 }, priceHistory: { ABC: [{ date: '2026-09-02', price: 12.5 }] },
    });
    const wb = useStore.getState().workbook;
    expect(wb.activeBrokerId).toBe('psx-js-zindigi');
    expect(wb.transactions[0]).toMatchObject({ id: 'old-psx-trade', brokerId: 'psx-js-zindigi', shares: 10, price: 12.34, transactionIndex: 1, globalTransactionIndex: 1, perTickerIndex: 1, accountingOrder: 1, feeOverride: 1.25 });
    expect(wb.transfers[0]).toMatchObject({ id: 'old-psx-cash', brokerId: 'psx-js-zindigi', gross: 1000, fee: 5 });
    expect(wb.marketPrices).toEqual({ ABC: 12.5 });
    expect(wb.priceHistory.ABC).toEqual([{ date: '2026-09-02', price: 12.5 }]);
    expect(wb.brokerProfiles.find(p => p.id === 'psx-js-zindigi')?.data?.transactions).toHaveLength(1);
  });
  it('retains ignored legs and prevents execution until they are restored', () => {
    const useStore = createWorkbookStore('test_ignored_plan', createEmptyTestWorkbook);
    const leg = { date: '2026-08-01', ticker: 'QGTS', action: 'BUY' as const, shares: 100, price: 10, ignored: true };
    useStore.getState().addTradePlan({ id: 'ignored', name: 'Plan', createdAt: '2026-08-01', legs: [leg] });
    useStore.getState().executeTradePlanLeg('ignored', 0);
    expect(useStore.getState().workbook.transactions).toHaveLength(0);
    expect(useStore.getState().workbook.tradePlans[0].legs[0]).toMatchObject(leg);
    useStore.getState().updateTradePlan('ignored', { legs: [{ ...leg, ignored: false }] });
    useStore.getState().executeTradePlanLeg('ignored', 0);
    expect(useStore.getState().workbook.transactions).toHaveLength(1);
    localStorage.removeItem('test_ignored_plan');
  });
  beforeEach(() => {
    localStorage.removeItem('test_workbook_normalize_v1');
  });

  it('restores a missing legs array on a cloud trade plan (RTDB drops empty nested arrays)', () => {
    const corruptPlan = { id: 'p1', name: 'Test Plan', createdAt: '2026-08-01' } as unknown;
    const useStore = createWorkbookStore('test_workbook_normalize_v1', createEmptyTestWorkbook);
    useStore.getState().setWorkbook({ ...createEmptyTestWorkbook(), tradePlans: [corruptPlan as never] });
    expect(useStore.getState().workbook.tradePlans[0].legs).toEqual([]);
  });
  it('leaves a trade plan with real legs untouched', () => {
    const leg = { date: '2026-08-01', ticker: 'QGTS', action: 'BUY' as const, shares: 100, price: 10, feeOverride: 0.25, manualSameDay: true };
    const useStore = createWorkbookStore('test_workbook_normalize_v1', createEmptyTestWorkbook);
    useStore.getState().setWorkbook({ ...createEmptyTestWorkbook(), tradePlans: [{ id: 'p1', name: 'Test Plan', createdAt: '2026-08-01', legs: [leg] }] });
    expect(useStore.getState().workbook.tradePlans[0].legs).toEqual([leg]);
  });
  it('also normalizes a corrupted plan when it arrives via setWorkbook (the cloud-sync pull path)', () => {
    const useStore = createWorkbookStore('test_workbook_normalize_v1', createEmptyTestWorkbook);
    const corruptPlan = { id: 'p1', name: 'From cloud', createdAt: '2026-08-01' } as unknown;
    useStore.getState().setWorkbook({
      ...createEmptyTestWorkbook(),
      tradePlans: [corruptPlan as never],
    });
    expect(useStore.getState().workbook.tradePlans[0].legs).toEqual([]);
  });

  it('still assigns ids to transfers missing one in a cloud snapshot', () => {
    const useStore = createWorkbookStore('test_workbook_normalize_v1', createEmptyTestWorkbook);
    useStore.getState().setWorkbook({ ...createEmptyTestWorkbook(), transfers: [{ date: '2026-08-01', type: 'DEPOSIT', gross: 10, fee: 0 } as never] });
    expect(useStore.getState().workbook.transfers[0].id).toBeTruthy();
  });
  it('also assigns ids to transactions missing one in a cloud snapshot', () => {
    const useStore = createWorkbookStore('test_workbook_normalize_v1', createEmptyTestWorkbook);
    useStore.getState().setWorkbook({ ...createEmptyTestWorkbook(), transactions: [{ date: '2026-08-01', ticker: 'QGTS', action: 'BUY', shares: 100, price: 10 } as never] });
    expect(useStore.getState().workbook.transactions[0].id).toBeTruthy();
  });
  it('backfills seq onto cloud data missing it, in date order (not raw array order)', () => {
    const useStore = createWorkbookStore('test_workbook_normalize_v1', createEmptyTestWorkbook);
    useStore.getState().setWorkbook({ ...createEmptyTestWorkbook(), transactions: [
      { id: 'later', date: '2026-08-05', ticker: 'QGTS', action: 'BUY', shares: 1, price: 10 },
      { id: 'earlier', date: '2026-08-01', ticker: 'QGTS', action: 'BUY', shares: 1, price: 10 },
    ] });
    const txs = useStore.getState().workbook.transactions;
    const byId = Object.fromEntries(txs.map(t => [t.id, t.seq]));
    expect(byId.earlier).toBeLessThan(byId.later as number);
    expect(txs.map(t => t.id)).toEqual(['later', 'earlier']);
  });
  it('addTransaction assigns an increasing seq to each new transaction', () => {
    const useStore = createWorkbookStore('test_workbook_normalize_v1', createEmptyTestWorkbook);
    useStore.getState().addTransaction({ date: '2026-08-01', ticker: 'QGTS', action: 'BUY', shares: 1, price: 10 });
    useStore.getState().addTransaction({ date: '2026-08-01', ticker: 'QGTS', action: 'BUY', shares: 1, price: 10 });
    const [first, second] = useStore.getState().workbook.transactions;
    expect(second.seq).toBe((first.seq as number) + 1);
  });

  it('addTransaction/addTransactions assign an id immediately, not deferred to normalize()', () => {
    // A same-session "Sell this lot" (Partial Trade Strategy) needs a
    // just-added BUY's own id right away to target it via
    // `targetLotBuyId` — before this fix, `id` was only backfilled by
    // `normalize()` on the next load/setWorkbook, so a lot bought moments
    // earlier in the same session had no id to reference yet.
    const useStore = createWorkbookStore('test_workbook_normalize_v1', createEmptyTestWorkbook);
    useStore.getState().addTransaction({ date: '2026-08-01', ticker: 'QGTS', action: 'BUY', shares: 1, price: 10 });
    useStore.getState().addTransactions([{ date: '2026-08-02', ticker: 'QGTS', action: 'BUY', shares: 1, price: 11 }]);
    const [first, second] = useStore.getState().workbook.transactions;
    expect(first.id).toBeTruthy();
    expect(second.id).toBeTruthy();
    expect(first.id).not.toBe(second.id);
  });

  it('executeTradePlanLeg links the leg to the transaction it creates, so a later edit stays visible from the plan', () => {
    const useStore = createWorkbookStore('test_workbook_normalize_v1', createEmptyTestWorkbook);
    const leg = { date: '2026-08-01', ticker: 'QGTS', action: 'BUY' as const, shares: 100, price: 10, feeOverride: 0.25, manualSameDay: true };
    useStore.getState().addTradePlan({ id: 'p1', name: 'Plan', createdAt: '2026-08-01', legs: [leg] });
    useStore.getState().executeTradePlanLeg('p1', 0);

    const state = useStore.getState();
    const savedLeg = state.workbook.tradePlans[0].legs[0];
    expect(savedLeg.executed).toBe(true);
    expect(savedLeg.executedTransactionId).toBeTruthy();
    const linkedTx = state.workbook.transactions.find((t) => t.id === savedLeg.executedTransactionId);
    expect(linkedTx).toBeTruthy();
    expect(linkedTx).toMatchObject({ shares: 100, date: leg.date, feeOverride: 0.25, manualSameDay: true });

    // Editing the transaction elsewhere (e.g. the Transactions page) — the
    // leg's link should still resolve to the updated, not stale, data.
    useStore.getState().updateTransaction(0, { shares: 150, price: 12 });
    const updatedTx = useStore.getState().workbook.transactions.find((t) => t.id === savedLeg.executedTransactionId);
    expect(updatedTx?.shares).toBe(150);
    expect(updatedTx?.price).toBe(12);
  });

  it('uses the edited effective date when re-syncing the latest market price', () => {
    const useStore = createWorkbookStore('test_workbook_normalize_v1', createEmptyTestWorkbook);
    useStore.getState().setWorkbook({
      ...createEmptyTestWorkbook(),
      priceHistory: {
        FUND: [
          { date: '2026-08-01', time: '2026-08-01T09:00:00.000Z', price: 10 },
          { date: '2026-08-02', time: '2026-08-02T09:00:00.000Z', price: 11 },
        ],
      },
      marketPrices: { FUND: 11 },
    });
    useStore.getState().updatePricePoint('FUND', 0, { date: '2026-08-03' });
    const state = useStore.getState();
    expect(state.workbook.priceHistory.FUND[0]).toMatchObject({
      date: '2026-08-03',
      time: '2026-08-01T09:00:00.000Z',
      price: 10,
    });
    expect(state.workbook.marketPrices.FUND).toBe(10);
    localStorage.removeItem('test_workbook_normalize_v1');
  });

  it('updatePricePoint corrects a past entry and re-syncs marketPrices when it was the latest', () => {
    const useStore = createWorkbookStore('test_workbook_normalize_v1', createEmptyTestWorkbook);
    useStore.getState().setWorkbook({
      ...createEmptyTestWorkbook(),
      priceHistory: {
        QGTS: [
          { date: '2026-08-01', time: '2026-08-01T09:00:00.000Z', price: 10 },
          { date: '2026-08-02', time: '2026-08-02T09:00:00.000Z', price: 11 },
        ],
      },
      marketPrices: { QGTS: 11 },
    });

    // Correct the LATEST point (index 1) — marketPrices should follow it.
    useStore.getState().updatePricePoint('QGTS', 1, { price: 12 });
    let state = useStore.getState();
    expect(state.workbook.priceHistory.QGTS[1].price).toBe(12);
    expect(state.workbook.marketPrices.QGTS).toBe(12);

    // Correct an OLDER point (index 0) — marketPrices (still driven by the
    // now-12 latest point) should be unaffected.
    useStore.getState().updatePricePoint('QGTS', 0, { price: 9 });
    state = useStore.getState();
    expect(state.workbook.priceHistory.QGTS[0].price).toBe(9);
    expect(state.workbook.marketPrices.QGTS).toBe(12);
  });

  it('deletePricePoint removes an entry and re-syncs marketPrices, clearing it if history becomes empty', () => {
    const useStore = createWorkbookStore('test_workbook_normalize_v1', createEmptyTestWorkbook);
    useStore.getState().setWorkbook({
      ...createEmptyTestWorkbook(),
      priceHistory: {
        QGTS: [
          { date: '2026-08-01', time: '2026-08-01T09:00:00.000Z', price: 10 },
          { date: '2026-08-02', time: '2026-08-02T09:00:00.000Z', price: 11 },
        ],
      },
      marketPrices: { QGTS: 11 },
    });

    // Delete the latest point — the remaining point (10) becomes latest.
    useStore.getState().deletePricePoint('QGTS', 1);
    let state = useStore.getState();
    expect(state.workbook.priceHistory.QGTS).toHaveLength(1);
    expect(state.workbook.marketPrices.QGTS).toBe(10);

    // Delete the last remaining point — marketPrices for this ticker clears
    // entirely rather than leaving a stale cached price.
    useStore.getState().deletePricePoint('QGTS', 0);
    state = useStore.getState();
    expect(state.workbook.priceHistory.QGTS).toHaveLength(0);
    expect(state.workbook.marketPrices.QGTS).toBeUndefined();
  });
});


describe('shared same-day accounting event order', () => {
  it('corrects a same-day SELL-then-BUY sequence to BUY-then-SELL across the shared event stream', () => {
    const useStore = createWorkbookStore('test_shared_accounting_event_order', () => ({
      ...createEmptyTestWorkbook(),
      transactions: [
        { id: 'buy', date: '2026-10-01', ticker: 'AAA', action: 'BUY' as const, shares: 6, price: 10, accountingOrder: 2, globalTransactionIndex: 1 },
        { id: 'sell', date: '2026-10-01', ticker: 'AAA', action: 'SELL' as const, shares: 6, price: 12, accountingOrder: 1, globalTransactionIndex: 2 },
      ],
      transfers: [
        { id: 'deposit', date: '2026-10-01', type: 'DEPOSIT' as const, gross: 100, fee: 0, accountingOrder: 3 },
        { id: 'next-day', date: '2026-10-02', type: 'DEPOSIT' as const, gross: 5, fee: 0, accountingOrder: 1 },
      ],
      adjustments: [{ id: 'reward', date: '2026-10-01', amount: 2, note: 'Reward', accountingOrder: 4 }],
      dividends: [{ id: 'dividend', date: '2026-10-01', ticker: 'AAA', perShare: 0.5, shares: 6, amount: 3, accountingOrder: 5 }],
    }));

    // The existing row-arrow control moves the BUY up across the same-day SELL.
    useStore.getState().reorderAccountingEvents([
      { kind: 'trade', id: 'buy', order: 2 },
      { kind: 'trade', id: 'sell', order: 1 },
    ]);

    const workbook = useStore.getState().workbook;
    expect(workbook.transactions.map(tx => tx.id)).toEqual(['buy', 'sell']);
    expect(workbook.transactions.every(tx => tx.date === '2026-10-01')).toBe(true);
    expect(workbook.transactions.find(tx => tx.id === 'buy')?.accountingOrder).toBe(1);
    expect(workbook.transactions.find(tx => tx.id === 'sell')?.accountingOrder).toBe(2);
    expect(workbook.transfers.find(row => row.id === 'deposit')?.accountingOrder).toBe(3);
    expect(workbook.adjustments[0].accountingOrder).toBe(4);
    expect(workbook.dividends[0].accountingOrder).toBe(5);

    const orderedTrades = sortTransactionsChronological(workbook.transactions);
    expect(orderedTrades.map(tx => tx.id)).toEqual(['buy', 'sell']);
    const positions = computePositions(workbook.transactions, () => 0);
    expect(positions[0].shares).toBe(0);
    expect(positions[0].realized).toBe(12);
    expect(positions[0].unmatchedSellShares).toBe(0);

    const ledger = buildCashLedger(workbook.transactions, workbook.transfers, workbook.adjustments, () => 0, workbook.dividends);
    expect(ledger.slice(0, 5).map(event => event.sourceId)).toEqual(['buy', 'sell', 'deposit', 'reward', 'dividend']);
    expect(ledger.slice(0, 5).every(event => event.date === '2026-10-01')).toBe(true);
    expect(ledger.slice(0, 5).map(event => event.amount)).toEqual([-60, 72, 100, 2, 3]);

    // Cross-date swaps are rejected; neither event's date or order is changed.
    useStore.getState().reorderAccountingEvents([
      { kind: 'trade', id: 'sell', order: 2 },
      { kind: 'transfer', id: 'next-day', order: 1 },
    ]);
    const afterRejectedMove = useStore.getState().workbook;
    expect(afterRejectedMove.transactions.find(tx => tx.id === 'sell')?.date).toBe('2026-10-01');
    expect(afterRejectedMove.transfers.find(row => row.id === 'next-day')?.date).toBe('2026-10-02');
    expect(afterRejectedMove.transactions.find(tx => tx.id === 'sell')?.accountingOrder).toBe(2);
  });
});
