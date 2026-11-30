import { create } from 'zustand';
import { scheduleLocalStorageWrite } from '../lib/localStoragePersistence';
import { assignSerialNumbersForEntities, nextSerialNumberForEntity } from '../lib/financeSerial';
import { deriveCashEntryFields, hydrateCashWorkbook, normalizeCashWorkbook } from '../lib/persistence/cashWorkbookHydration';
import { createEmptyCashWorkbook } from './defaultCashWorkbook';
import type { CashEntry, CashSettings, CashWorkbook } from '../types/cashWorkbook';

const STORAGE_KEY = 'WealthCrescent_cash_workbook_v1';

interface CashStoreState {
  workbook: CashWorkbook;
  setWorkbook: (wb: CashWorkbook, opts?: { skipPersist?: boolean }) => void;
  addEntry: (entry: CashEntry) => void;
  addEntries: (entries: CashEntry[]) => void;
  updateEntry: (id: string, patch: Partial<CashEntry>) => void;
  deleteEntry: (id: string) => void;
  updateSettings: (patch: Partial<CashSettings>) => void;
}

function loadFromLocalStorage(): CashWorkbook {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return hydrateCashWorkbook(JSON.parse(raw));
  } catch (e) {
    console.warn('Failed to load workbook from localStorage', e);
  }
  return createEmptyCashWorkbook();
}

function persist(workbook: CashWorkbook) {
  scheduleLocalStorageWrite(STORAGE_KEY, workbook, (e) => {
    console.error('Failed to save workbook to localStorage — your last change may not have persisted.', e);
  });
}

export const useCashWorkbookStore = create<CashStoreState>((set, get) => {
  const mutate = (updater: (wb: CashWorkbook) => CashWorkbook) => {
    const next = updater(get().workbook);
    set({ workbook: next });
    persist(next);
  };

  return {
    workbook: loadFromLocalStorage(),

    setWorkbook: (wb, opts) => {
      const next = normalizeCashWorkbook(wb);
      set({ workbook: next });
      if (!opts?.skipPersist) persist(next);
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
