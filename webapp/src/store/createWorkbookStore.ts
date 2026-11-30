import { create, type UseBoundStore, type StoreApi } from 'zustand';
import { normalizeInvestmentWorkbook, type BaseWorkbook } from '../lib/investmentWorkbookNormalization';
export type { BaseWorkbook } from '../lib/investmentWorkbookNormalization';
import { nextSeq, nextSeqForEntity, syncAccountingEventCollections, syncTransactionIndexes, type AccountingEventOrderPair, type AccountingEventKind } from '../lib/seq';
import type { Adjustment, BrokerPortfolioData, Dividend, PricePoint, Transaction, TradePlan, Transfer, WatchlistItem } from '../types/workbook';
import { scheduleLocalStorageWrite, writeLocalStorageSnapshot } from '../lib/localStoragePersistence';

export interface WorkbookStoreState<TWorkbook extends BaseWorkbook<unknown>> {
  workbook: TWorkbook;
  setWorkbook: (wb: TWorkbook, opts?: { skipPersist?: boolean; replaceActivePortfolio?: boolean; expectedPersistedSnapshot?: string | null }) => void;
  addTransaction: (tx: Transaction) => void;
  addTransactions: (txs: Transaction[]) => void;
  updateTransaction: (index: number, patch: Partial<Transaction>) => void;
  deleteTransaction: (index: number) => void;
  reorderAccountingEvents: (pair: AccountingEventOrderPair) => void;
  addTransfer: (t: Transfer) => void;
  updateTransfer: (id: string, patch: Partial<Transfer>) => void;
  deleteTransfer: (id: string) => void;
  addAdjustment: (a: Adjustment) => void;
  updateAdjustment: (index: number, patch: Partial<Adjustment>) => void;
  deleteAdjustment: (index: number) => void;
  addWatchlistItem: (w: WatchlistItem) => void;
  updateWatchlistItem: (ticker: string, patch: Partial<WatchlistItem>) => void;
  removeWatchlistItem: (ticker: string) => void;
  setMarketPrice: (ticker: string, price: number) => void;
  updatePricePoint: (ticker: string, index: number, patch: Partial<PricePoint>) => void;
  deletePricePoint: (ticker: string, index: number) => void;
  addDividend: (d: Dividend) => void;
  updateDividend: (index: number, patch: Partial<Dividend>) => void;
  removeDividend: (index: number) => void;
  setDividendEstimate: (ticker: string, annualPerShare: number) => void;
  updateSettings: (patch: Partial<TWorkbook['settings']>) => void;
  setActiveBroker: (brokerId: string) => void;
  addTradePlan: (plan: TradePlan) => void;
  updateTradePlan: (id: string, patch: Partial<TradePlan>) => void;
  deleteTradePlan: (id: string) => void;
  executeTradePlanLeg: (planId: string, legIndex: number) => void;
}

function syncLatestMarketPrice(marketPrices: Record<string, number>, ticker: string, history: PricePoint[]): Record<string, number> {
  if (!history.length) {
    const next = { ...marketPrices };
    delete next[ticker];
    return next;
  }
  // Effective date is authoritative; time only breaks same-day ties.
  const latest = [...history].sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? '')).pop()!;
  return { ...marketPrices, [ticker]: latest.price };
}

export function createWorkbookStore<TWorkbook extends BaseWorkbook<unknown>>(
  storageKey: string,
  createEmpty: () => TWorkbook,
): UseBoundStore<StoreApi<WorkbookStoreState<TWorkbook>>> {
  function loadFromLocalStorage(): TWorkbook {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        return normalizeInvestmentWorkbook({ ...createEmpty(), ...parsed, brokerMigrationVersion: parsed.brokerMigrationVersion ?? 0 });
      }
    } catch (e) {
      console.warn(`Failed to load workbook from localStorage (${storageKey})`, e);
    }
    return createEmpty();
  }

  function persist(workbook: TWorkbook) {
    scheduleLocalStorageWrite(storageKey, workbook, (e) => {
      console.error(`Failed to save workbook to localStorage (${storageKey}) — your last change may not have persisted.`, e);
    });
  }

  return create<WorkbookStoreState<TWorkbook>>((set, get) => {
    const snapshotActiveProfile = (wb: TWorkbook): TWorkbook => {
      const profiles = wb.brokerProfiles;
      const activeId = wb.activeBrokerId;
      if (!profiles?.length || !activeId) return wb;
      const data: BrokerPortfolioData = {
        transactions: wb.transactions,
        transfers: wb.transfers,
        adjustments: wb.adjustments,
        dividends: wb.dividends,
        tradePlans: wb.tradePlans,
      };
      return {
        ...wb,
        brokerProfiles: profiles.map((profile) => profile.id === activeId
          ? { ...profile, settings: wb.settings, data }
          : profile),
      };
    };
    const syncProfileEventOrders = (wb: TWorkbook): TWorkbook => ({
      ...wb,
      ...(wb.brokerProfiles?.length ? {
        brokerProfiles: wb.brokerProfiles.map(profile => {
          if (!profile.data) return profile;
          const ordered = syncAccountingEventCollections(profile.data);
          return { ...profile, data: { ...profile.data, ...ordered, transactions: syncTransactionIndexes(ordered.transactions) } };
        }),
      } : {}),
    });
    const mutate = (updater: (wb: TWorkbook) => TWorkbook) => {
      const mutated = updater(get().workbook);
      const ordered = syncAccountingEventCollections(mutated);
      const withTradeIndexes = { ...mutated, ...ordered, transactions: syncTransactionIndexes(ordered.transactions) };
      const next = syncProfileEventOrders(snapshotActiveProfile(withTradeIndexes));
      set({ workbook: next });
      persist(next);
    };

    return {
      workbook: loadFromLocalStorage(),
      setWorkbook: (wb, opts) => {
        const next = normalizeInvestmentWorkbook(opts?.replaceActivePortfolio ? snapshotActiveProfile(wb) : wb);
        if (opts?.expectedPersistedSnapshot !== undefined) {
          writeLocalStorageSnapshot(storageKey, next, opts.expectedPersistedSnapshot);
        }
        set({ workbook: next });
        if (!opts?.skipPersist && opts?.expectedPersistedSnapshot === undefined) persist(next);
      },
      addTransaction: (tx) => mutate((wb) => {
        const perTickerIndex = Number.isInteger(tx.perTickerIndex) ? tx.perTickerIndex! : nextSeqForEntity(wb.transactions, (t) => t.ticker, tx.ticker);
        const timestamp = tx.timestamp ?? new Date().toISOString();
        const id = tx.id ?? crypto.randomUUID();
        const globalTransactionIndex = Number.isInteger(tx.globalTransactionIndex) ? tx.globalTransactionIndex! : Number.isInteger(tx.transactionIndex) ? tx.transactionIndex! : Math.max(0, ...wb.transactions.map(t => t.globalTransactionIndex ?? t.transactionIndex ?? 0)) + 1;
        const transactions = syncTransactionIndexes([...wb.transactions, { ...tx, ...(tx.brokerId || !wb.activeBrokerId ? {} : { brokerId: wb.activeBrokerId }), id, seq: perTickerIndex, perTickerIndex, globalTransactionIndex, transactionIndex: globalTransactionIndex, timestamp }]);
        return { ...wb, transactions };
      }),
      addTransactions: (txs) => mutate((wb) => {
        const now = new Date().toISOString();
        let nextGlobalTransactionIndex = Math.max(0, ...wb.transactions.map(t => t.globalTransactionIndex ?? t.transactionIndex ?? 0));
        const perTickerCounters = new Map<string, number>();
        for (const existing of wb.transactions) perTickerCounters.set(existing.ticker, Math.max(perTickerCounters.get(existing.ticker) ?? 0, existing.perTickerIndex ?? existing.seq ?? 0));
        const withIdAndTimestamp = txs.map((t) => {
          const globalTransactionIndex = Number.isInteger(t.globalTransactionIndex) ? t.globalTransactionIndex! : Number.isInteger(t.transactionIndex) ? t.transactionIndex! : ++nextGlobalTransactionIndex;
          const perTickerIndex = Number.isInteger(t.perTickerIndex) ? t.perTickerIndex! : Number.isInteger(t.seq) ? t.seq! : (perTickerCounters.get(t.ticker) ?? 0) + 1;
          perTickerCounters.set(t.ticker, Math.max(perTickerCounters.get(t.ticker) ?? 0, perTickerIndex));
          return { ...t, ...(t.brokerId || !wb.activeBrokerId ? {} : { brokerId: wb.activeBrokerId }), id: t.id ?? crypto.randomUUID(), globalTransactionIndex, perTickerIndex, transactionIndex: globalTransactionIndex, seq: perTickerIndex, timestamp: t.timestamp ?? now };
        });
        return { ...wb, transactions: syncTransactionIndexes([...wb.transactions, ...withIdAndTimestamp]) };
      }),
      updateTransaction: (index, patch) => mutate((wb) => ({ ...wb, transactions: syncTransactionIndexes(wb.transactions.map((t, i) => (i === index ? { ...t, ...patch } : t))) })),
      deleteTransaction: (index) => mutate((wb) => ({ ...wb, transactions: syncTransactionIndexes(wb.transactions.filter((_, i) => i !== index)) })),
      reorderAccountingEvents: (pair) => mutate((wb) => {
        const [first, second] = pair;
        if (first.kind === second.kind && first.id === second.id) return wb;
        const findRecord = (kind: AccountingEventKind, id: string) => {
          const records = kind === 'trade' ? wb.transactions
            : kind === 'transfer' ? wb.transfers
              : kind === 'adjustment' ? wb.adjustments : wb.dividends;
          return records.find(record => record.id === id);
        };
        const a = findRecord(first.kind, first.id);
        const b = findRecord(second.kind, second.id);
        if (!a || !b || a.date !== b.date) return wb;
        if (a.accountingOrder !== first.order || b.accountingOrder !== second.order) return wb;
        const swap = <T extends { id?: string; accountingOrder?: number }>(records: T[], kind: AccountingEventKind): T[] =>
          records.map(record => {
            if (kind === first.kind && record.id === first.id) return { ...record, accountingOrder: second.order };
            if (kind === second.kind && record.id === second.id) return { ...record, accountingOrder: first.order };
            return record;
          });
        return {
          ...wb,
          transactions: syncTransactionIndexes(swap(wb.transactions, 'trade')),
          transfers: swap(wb.transfers, 'transfer'),
          adjustments: swap(wb.adjustments, 'adjustment'),
          dividends: swap(wb.dividends, 'dividend'),
        };
      }),
      addTransfer: (t) => mutate((wb) => {
        const withId = t.id ? t : { ...t, id: crypto.randomUUID() };
        const brokerId = withId.brokerId ?? wb.activeBrokerId;
        const targetTransfers = wb.brokerProfiles?.find((profile) => profile.id === brokerId)?.data?.transfers ?? (brokerId === wb.activeBrokerId ? wb.transfers : []);
        const record = { ...withId, ...(brokerId ? { brokerId } : {}), seq: withId.seq !== undefined ? withId.seq : nextSeq(targetTransfers), timestamp: withId.timestamp ?? new Date().toISOString() };
        if (wb.brokerProfiles?.length && brokerId && brokerId !== wb.activeBrokerId) {
          return {
            ...wb,
            brokerProfiles: wb.brokerProfiles.map((profile) => profile.id === brokerId
              ? { ...profile, data: { ...profile.data, transactions: profile.data?.transactions ?? [], transfers: [...(profile.data?.transfers ?? []), record], adjustments: profile.data?.adjustments ?? [], dividends: profile.data?.dividends ?? [], tradePlans: profile.data?.tradePlans ?? [] } }
              : profile),
          };
        }
        return { ...wb, transfers: [...wb.transfers, record] };
      }),
      updateTransfer: (id, patch) => mutate((wb) => {
        if (wb.transfers.some((t) => t.id === id)) return { ...wb, transfers: wb.transfers.map((t) => (t.id === id ? { ...t, ...patch } : t)) };
        return { ...wb, brokerProfiles: wb.brokerProfiles?.map((profile) => profile.data?.transfers.some((t) => t.id === id)
          ? { ...profile, data: { ...profile.data!, transfers: profile.data!.transfers.map((t) => t.id === id ? { ...t, ...patch } : t) } }
          : profile) };
      }),
      deleteTransfer: (id) => mutate((wb) => {
        if (wb.transfers.some((t) => t.id === id)) return { ...wb, transfers: wb.transfers.filter((t) => t.id !== id) };
        return { ...wb, brokerProfiles: wb.brokerProfiles?.map((profile) => profile.data?.transfers.some((t) => t.id === id)
          ? { ...profile, data: { ...profile.data!, transfers: profile.data!.transfers.filter((t) => t.id !== id) } }
          : profile) };
      }),
      addAdjustment: (a) => mutate((wb) => {
        const withId = a.id ? a : { ...a, id: crypto.randomUUID() };
        const seq = withId.seq !== undefined ? withId.seq : nextSeq(wb.adjustments);
        return { ...wb, adjustments: [...wb.adjustments, { ...withId, ...(withId.brokerId || !wb.activeBrokerId ? {} : { brokerId: wb.activeBrokerId }), seq, timestamp: withId.timestamp ?? new Date().toISOString() }] };
      }),
      updateAdjustment: (index, patch) => mutate((wb) => ({ ...wb, adjustments: wb.adjustments.map((a, i) => (i === index ? { ...a, ...patch } : a)) })),
      deleteAdjustment: (index) => mutate((wb) => ({ ...wb, adjustments: wb.adjustments.filter((_, i) => i !== index) })),
      addWatchlistItem: (w) => mutate((wb) => ({ ...wb, watchlist: [...wb.watchlist, w] })),
      updateWatchlistItem: (ticker, patch) => mutate((wb) => ({ ...wb, watchlist: wb.watchlist.map((w) => (w.ticker === ticker ? { ...w, ...patch } : w)) })),
      removeWatchlistItem: (ticker) => mutate((wb) => ({ ...wb, watchlist: wb.watchlist.filter((w) => w.ticker !== ticker) })),
      setMarketPrice: (ticker, price) => mutate((wb) => {
        const today = new Date().toISOString().slice(0, 10);
        const history = wb.priceHistory[ticker] || [];
        const point: PricePoint = { date: today, time: new Date().toISOString(), price };
        return { ...wb, marketPrices: { ...wb.marketPrices, [ticker]: price }, priceHistory: { ...wb.priceHistory, [ticker]: [...history, point] } };
      }),
      updatePricePoint: (ticker, index, patch) => mutate((wb) => {
        const history = wb.priceHistory[ticker] || [];
        if (index < 0 || index >= history.length) return wb;
        const nextHistory = history.map((p, i) => (i === index ? { ...p, ...patch } : p));
        return { ...wb, priceHistory: { ...wb.priceHistory, [ticker]: nextHistory }, marketPrices: syncLatestMarketPrice(wb.marketPrices, ticker, nextHistory) };
      }),
      deletePricePoint: (ticker, index) => mutate((wb) => {
        const history = wb.priceHistory[ticker] || [];
        if (index < 0 || index >= history.length) return wb;
        const nextHistory = history.filter((_, i) => i !== index);
        return { ...wb, priceHistory: { ...wb.priceHistory, [ticker]: nextHistory }, marketPrices: syncLatestMarketPrice(wb.marketPrices, ticker, nextHistory) };
      }),
      addDividend: (d) => mutate((wb) => {
        const withId = d.id ? d : { ...d, id: crypto.randomUUID() };
        const seq = withId.seq !== undefined ? withId.seq : nextSeqForEntity(wb.dividends, (x) => x.ticker, withId.ticker);
        return { ...wb, dividends: [...wb.dividends, { ...withId, ...(withId.brokerId || !wb.activeBrokerId ? {} : { brokerId: wb.activeBrokerId }), seq, timestamp: withId.timestamp ?? new Date().toISOString() }] };
      }),
      updateDividend: (index, patch) => mutate((wb) => ({ ...wb, dividends: wb.dividends.map((d, i) => (i === index ? { ...d, ...patch } : d)) })),
      removeDividend: (index) => mutate((wb) => ({ ...wb, dividends: wb.dividends.filter((_, i) => i !== index) })),
      setDividendEstimate: (ticker, annualPerShare) => mutate((wb) => ({ ...wb, dividendEstimates: { ...wb.dividendEstimates, [ticker]: annualPerShare } })),
      updateSettings: (patch) => mutate((wb) => {
        const settings = { ...(wb.settings as object), ...patch } as TWorkbook['settings'];
        const profiles = wb.brokerProfiles;
        return {
          ...wb,
          settings,
          ...(profiles?.length && wb.activeBrokerId ? {
            brokerProfiles: profiles.map((p) => p.id === wb.activeBrokerId ? { ...p, settings } : p),
          } : {}),
        };
      }),
      setActiveBroker: (brokerId) => mutate((wb) => {
        if (brokerId === wb.activeBrokerId) return wb;
        const currentData: BrokerPortfolioData = {
          transactions: wb.transactions,
          transfers: wb.transfers,
          adjustments: wb.adjustments,
          dividends: wb.dividends,
          tradePlans: wb.tradePlans,
        };
        const profiles = wb.brokerProfiles?.map((p) => p.id === wb.activeBrokerId
          ? { ...p, settings: wb.settings, data: currentData }
          : p);
        const target = profiles?.find((p) => p.id === brokerId && !p.archived && !p.deactivated);
        if (!target) return wb;
        const targetData: Partial<BrokerPortfolioData> = target.data ?? {};
        const data: BrokerPortfolioData = {
          transactions: targetData.transactions ?? [],
          transfers: targetData.transfers ?? [],
          adjustments: targetData.adjustments ?? [],
          dividends: targetData.dividends ?? [],
          tradePlans: targetData.tradePlans ?? [],
        };
        return {
          ...wb,
          brokerProfiles: profiles,
          activeBrokerId: target.id,
          settings: target.settings as TWorkbook['settings'],
          transactions: data.transactions,
          transfers: data.transfers,
          adjustments: data.adjustments,
          dividends: data.dividends,
          tradePlans: data.tradePlans,
        };
      }),
      addTradePlan: (plan) => mutate((wb) => ({ ...wb, tradePlans: [...wb.tradePlans, { ...plan, ...(plan.brokerId || !wb.activeBrokerId ? {} : { brokerId: wb.activeBrokerId }), id: plan.id || crypto.randomUUID(), legs: plan.legs || [] }] })),
      updateTradePlan: (id, patch) => mutate((wb) => ({ ...wb, tradePlans: wb.tradePlans.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),
      deleteTradePlan: (id) => mutate((wb) => ({ ...wb, tradePlans: wb.tradePlans.filter((p) => p.id !== id) })),
      executeTradePlanLeg: (planId, legIndex) => mutate((wb) => {
        const plan = wb.tradePlans.find((p) => p.id === planId);
        const leg = plan?.legs[legIndex];
        if (!plan || !leg || leg.executed || leg.ignored) return wb;
        const globalTransactionIndex = Math.max(0, ...wb.transactions.map(t => t.globalTransactionIndex ?? t.transactionIndex ?? 0)) + 1;
        const perTickerIndex = nextSeqForEntity(wb.transactions, (t) => t.ticker, leg.ticker);
        const tx: Transaction = { id: crypto.randomUUID(), brokerId: wb.activeBrokerId, globalTransactionIndex, perTickerIndex, transactionIndex: globalTransactionIndex, seq: perTickerIndex, timestamp: new Date().toISOString(), date: leg.date || new Date().toISOString().slice(0, 10), ticker: leg.ticker, action: leg.action, shares: leg.shares, price: leg.price, feeOverride: leg.feeOverride, manualSameDay: leg.manualSameDay, targetLotBuyId: leg.targetLotBuyId };
        return { ...wb, transactions: syncTransactionIndexes([...wb.transactions, tx]), tradePlans: wb.tradePlans.map((p) => p.id === planId ? { ...p, legs: p.legs.map((l, i) => i === legIndex ? { ...l, executed: true, executedTransactionId: tx.id } : l) } : p) };
      }),
    };
  });
}
