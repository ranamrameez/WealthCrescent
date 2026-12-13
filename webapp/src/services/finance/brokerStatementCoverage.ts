import type { Transaction } from '../../types/workbook';
import { ref, set } from 'firebase/database';
import { getCurrentUser } from '../../lib/firebase/useAuthState';
import { db } from '../../lib/firebase/client';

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

export async function saveBrokerReconciliationBackup(module: string, owner: string, brokerId: string, snapshot: string): Promise<void> {
  if (getCurrentUser()?.uid !== owner) throw new Error('The signed-in account changed before the reconciliation backup was saved.');
  if (!db) throw new Error('Cloud storage is unavailable. The reconciliation was not applied.');
  const id = `${Date.now()}_${crypto.randomUUID()}`;
  await set(ref(db, `users/${owner}/statementReconciliationBackups/${id}`), {
    module, brokerId, snapshot, createdAt: new Date().toISOString(),
  });
  if (getCurrentUser()?.uid !== owner) throw new Error('The account changed while saving the reconciliation backup. Review the original account before continuing.');
}
