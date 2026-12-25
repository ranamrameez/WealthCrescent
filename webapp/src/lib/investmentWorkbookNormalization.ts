import type { Adjustment, BrokerProfile, Dividend, PricePoint, TradePlan, Transaction, Transfer, WatchlistItem } from '../types/workbook';
import { toInstantMs } from './datetime';
import { backfillSeq, syncAccountingEventCollections, syncTransactionIndexes } from './seq';

function chronologicalByInstant<T extends { date: string; time?: string; timezone?: string }>(records: T[]): T[] {
  return [...records].sort((a, b) => toInstantMs(a.date, a.time, a.timezone) - toInstantMs(b.date, b.time, b.timezone));
}

export interface BaseWorkbook<TSettings> {
  settings: TSettings;
  transactions: Transaction[];
  transfers: Transfer[];
  adjustments: Adjustment[];
  marketPrices: Record<string, number>;
  priceHistory: Record<string, PricePoint[]>;
  watchlist: WatchlistItem[];
  dividends: Dividend[];
  dividendEstimates: Record<string, number>;
  tradePlans: TradePlan[];
  /** Optional profile fields: present in QSE/PSX workbooks, absent in other modules. */
  brokerProfiles?: BrokerProfile<TSettings>[];
  activeBrokerId?: string;
  /** Versioned one-time migration marker for exchange-wide legacy rows into broker profiles. */
  brokerMigrationVersion?: number;
}

export function normalizeInvestmentWorkbook<TWorkbook extends BaseWorkbook<unknown>>(wb: TWorkbook): TWorkbook {
  const asArray = <T,>(value: unknown): T[] => Array.isArray(value)
    ? value as T[]
    : value && typeof value === 'object'
      ? Object.values(value as Record<string, T>)
      : [];
  // RTDB drops empty arrays and may return object-shaped collections.
  // Assuming arrays here crashed workbook load / profile switching
  // (blank pages, 2026-12-25), so coerce every collection first.
  const topTransactions = asArray<Transaction>(wb.transactions);
  const topTransfers = asArray<Transfer>(wb.transfers);
  const topAdjustments = asArray<Adjustment>(wb.adjustments);
  const topDividends = asArray<Dividend>(wb.dividends);
  const topTradePlans = asArray<TradePlan>(wb.tradePlans);
  const rawProfiles = asArray<BrokerProfile<TWorkbook['settings']>>(wb.brokerProfiles);
  const profiles = rawProfiles.map((profile) => profile.data ? {
    ...profile,
    data: {
      transactions: asArray<Transaction>(profile.data.transactions),
      transfers: asArray<Transfer>(profile.data.transfers),
      adjustments: asArray<Adjustment>(profile.data.adjustments),
      dividends: asArray<Dividend>(profile.data.dividends),
      tradePlans: asArray<TradePlan>(profile.data.tradePlans),
    },
  } : profile);
  // One-time, non-destructive migration: the first version of broker
  // profiles treats the legacy top-level portfolio as the original account.
  // For PSX that original account is explicitly JS Zindagi, regardless of
  // which profile happened to be selected. Later writes carry version 1 and
  // are never reassigned.
  const shouldMigrateLegacy = (wb.brokerMigrationVersion ?? 0) < 1;
  const hasLegacyRecords = shouldMigrateLegacy && (
    topTransactions.length + topTransfers.length + topAdjustments.length + topDividends.length + topTradePlans.length > 0
  );
  const zindigiProfile = profiles.find((p) => p.id === 'psx-js-zindigi' || /zindagi|zindigi/i.test(p.name ?? ''));
  const migrationProfile = hasLegacyRecords ? (zindigiProfile ?? profiles.find((p) => p.id === wb.activeBrokerId && !p.archived && !p.deactivated) ?? profiles.find((p) => !p.archived && !p.deactivated)) : undefined;
  const activeProfile = migrationProfile
    ?? profiles.find((p) => p.id === wb.activeBrokerId && !p.archived && !p.deactivated)
    ?? profiles.find((p) => !p.archived && !p.deactivated);
  const activeBrokerId = activeProfile?.id ?? wb.activeBrokerId;
  const brokerProfiles = hasLegacyRecords && migrationProfile
    ? profiles.map((p) => p.id === migrationProfile.id ? { ...p, settings: wb.settings } : p)
    : profiles;
  const transactionsWithBroker = topTransactions.map((t) => ({
    ...t,
    ...(shouldMigrateLegacy && migrationProfile?.id ? { brokerId: migrationProfile.id } : t.brokerId || !activeBrokerId ? {} : { brokerId: activeBrokerId }),
  }));
  const transactionsWithId = transactionsWithBroker.map((t) => (t.id ? t : { ...t, id: crypto.randomUUID() }));
  // Backfill a stable global order once for legacy records. Existing indexes are
  // preserved; only missing indexes are appended after the current maximum.
  const indexedTransactions = (() => {
    const maxIndex = Math.max(0, ...transactionsWithId.map(t => Number.isInteger(t.globalTransactionIndex) ? t.globalTransactionIndex! : Number.isInteger(t.transactionIndex) ? t.transactionIndex! : 0));
    let nextIndex = maxIndex;
    const legacy = [...transactionsWithId.filter(t => !Number.isInteger(t.globalTransactionIndex) && !Number.isInteger(t.transactionIndex))].sort((a, b) => {
      const at = a.timestamp ? Date.parse(a.timestamp) : Number.POSITIVE_INFINITY;
      const bt = b.timestamp ? Date.parse(b.timestamp) : Number.POSITIVE_INFINITY;
      if (at !== bt) return at - bt;
      const byDate = a.date.localeCompare(b.date);
      if (byDate) return byDate;
      return (a.time ?? '').localeCompare(b.time ?? '');
    });
    const byId = new Map(legacy.map(t => [t.id, { ...t, transactionIndex: ++nextIndex }]));
    return transactionsWithId.map(t => Number.isInteger(t.globalTransactionIndex) || Number.isInteger(t.transactionIndex) ? { ...t, globalTransactionIndex: t.globalTransactionIndex ?? t.transactionIndex, transactionIndex: t.globalTransactionIndex ?? t.transactionIndex } : byId.get(t.id)!);
  })();
  const syncedTransactions = syncTransactionIndexes(indexedTransactions);
  const transfersWithId = topTransfers.map((t) => ({ ...t, ...(shouldMigrateLegacy && migrationProfile?.id ? { brokerId: migrationProfile.id } : t.brokerId || !activeBrokerId ? {} : { brokerId: activeBrokerId }), ...(t.id ? {} : { id: crypto.randomUUID() }) }));
  const adjustmentsWithId = topAdjustments.map((a) => ({ ...a, ...(shouldMigrateLegacy && migrationProfile?.id ? { brokerId: migrationProfile.id } : a.brokerId || !activeBrokerId ? {} : { brokerId: activeBrokerId }), ...(a.id ? {} : { id: crypto.randomUUID() }) }));
  const dividendsWithId = topDividends.map((d) => ({ ...d, ...(shouldMigrateLegacy && migrationProfile?.id ? { brokerId: migrationProfile.id } : d.brokerId || !activeBrokerId ? {} : { brokerId: activeBrokerId }), ...(d.id ? {} : { id: crypto.randomUUID() }) }));
  const plansWithId = topTradePlans.map((p) => ({ ...p, ...(shouldMigrateLegacy && migrationProfile?.id ? { brokerId: migrationProfile.id } : p.brokerId || !activeBrokerId ? {} : { brokerId: activeBrokerId }), id: p.id || crypto.randomUUID(), legs: p.legs || [] }));
  const accountingOrdered = syncAccountingEventCollections({
    transactions: syncedTransactions,
    transfers: backfillSeq(transfersWithId, chronologicalByInstant(transfersWithId)),
    adjustments: backfillSeq(adjustmentsWithId, chronologicalByInstant(adjustmentsWithId)),
    dividends: backfillSeq(dividendsWithId, chronologicalByInstant(dividendsWithId)),
  });
  const brokerProfilesWithSettings = brokerProfiles.map((profile) => profile.settings ? profile : { ...profile, settings: wb.settings });
  const normalized = {
    ...wb,
    watchlist: asArray<WatchlistItem>(wb.watchlist),
    marketPrices: wb.marketPrices && typeof wb.marketPrices === 'object' ? wb.marketPrices : {},
    priceHistory: wb.priceHistory && typeof wb.priceHistory === 'object' ? wb.priceHistory : {},
    dividendEstimates: wb.dividendEstimates && typeof wb.dividendEstimates === 'object' ? wb.dividendEstimates : {},
    ...(profiles.length ? { brokerProfiles: brokerProfilesWithSettings, activeBrokerId } : {}),
    ...(profiles.length ? { brokerMigrationVersion: 1 } : {}),
    ...accountingOrdered,
    transactions: syncTransactionIndexes(accountingOrdered.transactions),
    tradePlans: plansWithId,
  } as TWorkbook;
  // Route every record into the profile named by its brokerId. This is
  // deliberately done before exposing the active arrays: a workbook can
  // contain legacy unassigned rows alongside already-profiled rows, and
  // copying the whole top-level array into one profile would cross-contaminate
  // accounts. Exchange market data/watchlists are intentionally untouched.
  if (!normalized.brokerProfiles?.length) return normalized;
  const mergeById = <T extends { id?: string }>(existing: T[], incoming: T[]): T[] => {
    const merged = new Map<string, T>();
    existing.forEach((item, index) => merged.set(item.id ?? `legacy-existing-${index}`, item));
    incoming.forEach((item, index) => merged.set(item.id ?? `legacy-incoming-${index}`, item));
    return [...merged.values()];
  };
  const profilesWithData = normalized.brokerProfiles.map((profile) => {
    const existing = profile.data ?? { transactions: [], transfers: [], adjustments: [], dividends: [], tradePlans: [] };
    const transactions = mergeById(
      existing.transactions.map((item) => ({ ...item, brokerId: item.brokerId ?? profile.id })),
      normalized.transactions.filter((item) => item.brokerId === profile.id),
    );
    const transfers = mergeById(
      existing.transfers.map((item) => ({ ...item, brokerId: item.brokerId ?? profile.id })),
      normalized.transfers.filter((item) => item.brokerId === profile.id),
    );
    const adjustments = mergeById(
      existing.adjustments.map((item) => ({ ...item, brokerId: item.brokerId ?? profile.id })),
      normalized.adjustments.filter((item) => item.brokerId === profile.id),
    );
    const dividends = mergeById(
      existing.dividends.map((item) => ({ ...item, brokerId: item.brokerId ?? profile.id })),
      normalized.dividends.filter((item) => item.brokerId === profile.id),
    );
    const tradePlans = mergeById(
      existing.tradePlans.map((item) => ({ ...item, brokerId: item.brokerId ?? profile.id })),
      normalized.tradePlans.filter((item) => item.brokerId === profile.id),
    );
    const accountingOrdered = syncAccountingEventCollections({ transactions, transfers, adjustments, dividends });
    return {
      ...profile,
      ...(profile.id === normalized.activeBrokerId ? { settings: normalized.settings } : {}),
      data: { ...accountingOrdered, transactions: syncTransactionIndexes(accountingOrdered.transactions), tradePlans },
    };
  });
  const active = profilesWithData.find((profile) => profile.id === normalized.activeBrokerId);
  if (!active) return { ...normalized, brokerProfiles: profilesWithData };
  return {
    ...normalized,
    transactions: active.data!.transactions,
    transfers: active.data!.transfers,
    adjustments: active.data!.adjustments,
    dividends: active.data!.dividends,
    tradePlans: active.data!.tradePlans,
    brokerProfiles: profilesWithData,
  };
}
