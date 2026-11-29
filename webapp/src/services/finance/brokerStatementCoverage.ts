import type { Transaction } from '../../types/workbook';

export interface StatementCoverage {
  from: string;
  to: string;
}

export function reviewCoveredTrades(
  coverage: StatementCoverage,
  statementDates: readonly string[],
  trades: readonly Transaction[],
  matched: ReadonlySet<string>,
) {
  const validDate = (date: string) => /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
  const covered = (date: string) => date >= coverage.from && date <= coverage.to;
  if (!validDate(coverage.from) || !validDate(coverage.to) || coverage.from > coverage.to ||
    !statementDates.length || statementDates.some(date => !covered(date))) {
    throw new Error('Enter the complete statement date range, including every imported row.');
  }
  const removals = trades.filter(trade => !trade.isPending && covered(trade.date) && !matched.has(trade.id ?? ''));
  if (removals.some(trade => !trade.id)) throw new Error('Open Modify and save legacy trades before reconciling this range.');
  const removedIds = new Set(removals.map(trade => trade.id));
  if (trades.some(trade => !removedIds.has(trade.id) &&
    trade.lotAllocations?.some(lot => removedIds.has(lot.buyId)))) {
    throw new Error('Review the lot allocations for these trades in Modify before reconciling.');
  }
  return removals;
}

export function saveBrokerReconciliationBackup(module: string, owner: string, brokerId: string, snapshot: string) {
  const key = `wc:statement-reconciliation:${module}:${encodeURIComponent(owner)}:${encodeURIComponent(brokerId)}:${new Date().toISOString()}`;
  localStorage.setItem(key, snapshot);
}
