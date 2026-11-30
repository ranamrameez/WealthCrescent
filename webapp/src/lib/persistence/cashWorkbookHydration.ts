import { createEmptyCashWorkbook } from '../../store/defaultCashWorkbook';
import type { CashEntry, CashWorkbook } from '../../types/cashWorkbook';
import { toInstantMs } from '../datetime';
import { resolveIsDeposit, resolveLegacyCategoryId } from '../financeMigration';
import { backfillSerialNumber } from '../financeSerial';

/** Use the legacy direction and category only when their current fields are absent. */
export function deriveCashEntryFields(e: CashEntry): CashEntry {
  return {
    ...e,
    isDeposit: resolveIsDeposit(e.isDeposit, e.type, 'IN'),
    categoryID: e.categoryID ?? resolveLegacyCategoryId(e.category),
    timestamp: e.timestamp ?? new Date().toISOString(),
  };
}

/** Backfill missing serials in chronological order and keep the saved entry order. */
export function normalizeCashWorkbook(wb: CashWorkbook): CashWorkbook {
  const withFields = wb.entries.map(deriveCashEntryFields);
  const chronological = [...withFields].sort(
    (a, b) => toInstantMs(a.date, a.time, a.timezone) - toInstantMs(b.date, b.time, b.timezone),
  );
  return { ...wb, entries: backfillSerialNumber(withFields, chronological) };
}

/** Hydrate a saved workbook without importing a client store or using browser storage. */
export function hydrateCashWorkbook(
  snapshot: (Partial<CashWorkbook> & { _updated?: string }) | null,
): CashWorkbook {
  const { _updated, ...workbook } = snapshot ?? {};
  return normalizeCashWorkbook({ ...createEmptyCashWorkbook(), ...workbook });
}
