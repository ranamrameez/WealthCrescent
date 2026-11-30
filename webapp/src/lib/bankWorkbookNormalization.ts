import { createEmptyBankWorkbook } from '../store/defaultBankWorkbook';
import type { BankSettings, BankTransaction, BankWorkbook } from '../types/bankWorkbook';
import { toInstantMs } from './datetime';
import { backfillSerialNumber } from './financeSerial';
import { resolveLegacyCategoryId } from './financeMigration';

type BankWorkbookSnapshot = { settings?: Partial<BankSettings>; transactions?: BankTransaction[]; _updated?: string };

/** `BankTransaction` extends `Finance` (2026-09-03 restructure) — `amount`
 * stays the SIGNED source of truth (see `types/finance.ts`'s file-level
 * comment on why), so `isDeposit` is always just its sign, recomputed here
 * rather than trusted from storage: never let it drift from the amount
 * that's actually authoritative. */
export function withBankTransactionFields(tx: BankTransaction): BankTransaction {
  return {
    ...tx,
    isDeposit: tx.amount >= 0,
    categoryID: tx.categoryID ?? resolveLegacyCategoryId(tx.category),
    timestamp: tx.timestamp ?? new Date().toISOString(),
  };
}

/** Backfills `serialNumber` (see `Finance.serialNumber`'s doc comment) onto
 * any transaction missing it, in real-instant chronological order — same
 * pattern as `createWorkbookStore.ts`'s `normalize()`, just under this
 * class's own field name (`lib/financeSerial.ts`). Also derives
 * `isDeposit`/`categoryID`/`timestamp` on every record so pre-existing
 * local/cloud data (written before this migration) resolves correctly the
 * moment it's loaded, not just on the next edit. Applied on every path
 * data can enter the store (local load and `setWorkbook`, which also
 * covers the Firebase pull in `useBankFirebaseSync`). */
export function normalizeBankWorkbook(snapshot: BankWorkbookSnapshot | null): BankWorkbook {
  const { _updated, ...stored } = snapshot ?? {};
  const defaults = createEmptyBankWorkbook();
  const withFields = (stored.transactions ?? defaults.transactions).map(withBankTransactionFields);
  const chronological = [...withFields].sort(
    (a, b) => toInstantMs(a.date, a.time, a.timezone) - toInstantMs(b.date, b.time, b.timezone),
  );
  return {
    ...stored,
    settings: {
      ...stored.settings,
      accounts: stored.settings?.accounts ?? defaults.settings.accounts,
      banks: stored.settings?.banks ?? defaults.settings.banks,
    },
    transactions: backfillSerialNumber(withFields, chronological),
  };
}
