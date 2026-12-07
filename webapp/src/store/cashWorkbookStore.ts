import { create } from 'zustand';
import { assignSerialNumbersForEntities, nextSerialNumberForEntity } from '../lib/financeSerial';
import { deriveCashEntryFields, hydrateCashWorkbook, normalizeCashWorkbook } from '../lib/persistence/cashWorkbookHydration';
import { createEmptyCashWorkbook } from './defaultCashWorkbook';
import type { CashEntry, CashSettings, CashWorkbook } from '../types/cashWorkbook';

interface CashStoreState {
  workbook: CashWorkbook;
  setWorkbook: (wb: CashWorkbook, _opts?: { skipPersist?: boolean }) => void;
  addEntry: (entry: CashEntry) => void;
  addEntries: (entries: CashEntry[]) => void;
  updateEntry: (id: string, patch: Partial<CashEntry>) => void;
  deleteEntry: (id: string) => void;
  updateSettings: (patch: Partial<CashSettings>) => void;
}


export const useCashWorkbookStore = create<CashStoreState>((set, get) => {
  const mutate = (updater: (wb: CashWorkbook) => CashWorkbook) => {
    const next = updater(get().workbook);
    set({ workbook: next });
    persist(next);
  };

  return {
    workbook: normalizeCashWorkbook(createEmptyCashWorkbook()),

    setWorkbook: (wb) => {
      const next = normalizeCashWorkbook(wb);
      set({ workbook: next });
    },

    // Scoped by currency (Cash's own natural "entity" — matches the
    // per-currency statement grid, README Done item 224) rather than one
    // counter across every currency combined (user-reported 2026-09-03:
    // "ID sequence should belong to each entity rather than global").
    addEntry: (entry) =>
      mutate((wb) => {
        const withFields = deriveCashEntryFields(entry);
        const withSerial = withFields.serialNumber !== undefined ? withFields : { ...withFields, serialNumber: nextSerialNumberForEntity(wb.entries, (e) => e.currencyCode, withFields.currencyCode) };
        return { ...wb, entries: [...wb.entries, withSerial] };
      }),

    addEntries: (entries) =>
      mutate((wb) => {
        const withFields = entries.map(deriveCashEntryFields);
        const withSerial = assignSerialNumbersForEntities(wb.entries, withFields, (e) => e.currencyCode);
        return { ...wb, entries: [...wb.entries, ...withSerial] };
      }),

    updateEntry: (id, patch) =>
      mutate((wb) => ({ ...wb, entries: wb.entries.map((e) => (e.id === id ? deriveCashEntryFields({ ...e, ...patch }) : e)) })),

    deleteEntry: (id) => mutate((wb) => ({ ...wb, entries: wb.entries.filter((e) => e.id !== id) })),

    updateSettings: (patch) => mutate((wb) => ({ ...wb, settings: { ...wb.settings, ...patch } })),
  };
});
