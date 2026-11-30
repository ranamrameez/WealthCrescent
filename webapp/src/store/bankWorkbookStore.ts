import { removeAccountPlans } from '../lib/planLifecycle';
import { create } from 'zustand';
import { scheduleLocalStorageWrite } from '../lib/localStoragePersistence';
import { assignSerialNumbersForEntities, nextSerialNumberForEntity } from '../lib/financeSerial';
import { normalizeBankWorkbook, withBankTransactionFields } from '../lib/bankWorkbookNormalization';
import { createEmptyBankWorkbook } from './defaultBankWorkbook';
import type { Bank, BankAccount, BankTransaction, BankWorkbook } from '../types/bankWorkbook';
import { migrateBankWorkbook } from '../lib/persistence/bankMigration';

const STORAGE_KEY = 'WealthCrescent_bank_workbook_v1';

/** Banking has accounts (nested under settings) plus transactions — a
 * different shape again from Cash's single entries array and Personal
 * Loans' two top-level arrays, so this is hand-written too, following the
 * same idiom (mutate/persist/localStorage, `{workbook, setWorkbook}`
 * satisfying `useWorkbookCloudSync`'s `MinimalWorkbookStore`). See
 * MODULES_PLAN.md §2 and the zustand-selector rule in §6 (select raw
 * state, derive in useMemo, never inside the selector) — followed here
 * throughout. */
interface BankStoreState {
  workbook: BankWorkbook;
  setWorkbook: (wb: BankWorkbook, opts?: { skipPersist?: boolean }) => void;
  addAccount: (account: BankAccount) => void;
  updateAccount: (id: string, patch: Partial<BankAccount>) => void;
  deleteAccount: (id: string) => void;
  addBank: (bank: Bank) => void;
  updateBank: (id: string, patch: Partial<Bank>) => void;
  /** Deletes the Bank record itself but never any account — every account
   * previously linked to it just has its `bankId` cleared, becoming
   * "not grouped under a Bank" again rather than being touched. */
  deleteBank: (id: string) => void;
  addTransaction: (tx: BankTransaction) => void;
  addTransactions: (txs: BankTransaction[]) => void;
  replaceTransactions: (ids: string[], txs: BankTransaction[]) => void;
  updateTransaction: (id: string, patch: Partial<BankTransaction>) => void;
  deleteTransaction: (id: string) => void;
  setBudget: (category: string, amount: number) => void;
}

function loadFromLocalStorage(): BankWorkbook {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return normalizeBankWorkbook(JSON.parse(raw));
  } catch (e) {
    console.warn('Failed to load workbook from localStorage', e);
  }
  return createEmptyBankWorkbook();
}

function persist(workbook: BankWorkbook) {
  scheduleLocalStorageWrite(STORAGE_KEY, workbook, (e) => {
    console.error('Failed to save workbook to localStorage — your last change may not have persisted.', e);
  });
}

const initialBankWorkbook = loadFromLocalStorage();
// Phase 2 migration: copy the legacy workbook into individually-addressable
// repository records. This never removes or rewrites the legacy blob; a
// failed migration therefore leaves the user's recovery data untouched.
void migrateBankWorkbook(initialBankWorkbook).catch((error) => {
  console.warn('Bank repository migration deferred; legacy data remains available.', error);
});

export const useBankWorkbookStore = create<BankStoreState>((set, get) => {
  const mutate = (updater: (wb: BankWorkbook) => BankWorkbook) => {
    const next = updater(get().workbook);
    set({ workbook: next });
    persist(next);
  };

  return {
    workbook: initialBankWorkbook,

    setWorkbook: (wb, opts) => {
      const next = normalizeBankWorkbook(wb);
      set({ workbook: next });
      if (!opts?.skipPersist) persist(next);
    },

    addAccount: (account) =>
      mutate((wb) => ({ ...wb, settings: { ...wb.settings, accounts: [...wb.settings.accounts, account] } })),

    updateAccount: (id, patch) =>
      mutate((wb) => ({
        ...wb,
        settings: { ...wb.settings, accounts: wb.settings.accounts.map((a) => (a.id === id ? { ...a, ...patch } : a)) },
      })),

    deleteAccount: (id) => {
      mutate((wb) => ({
        ...wb,
        settings: { ...wb.settings, accounts: wb.settings.accounts.filter((a) => a.id !== id) },
        transactions: wb.transactions.filter((t) => t.accountId !== id),
      }));
      removeAccountPlans(id);
    },

    addBank: (bank) =>
      mutate((wb) => ({ ...wb, settings: { ...wb.settings, banks: [...(wb.settings.banks ?? []), bank] } })),

    updateBank: (id, patch) =>
      mutate((wb) => ({
        ...wb,
        settings: { ...wb.settings, banks: (wb.settings.banks ?? []).map((b) => (b.id === id ? { ...b, ...patch } : b)) },
      })),

    deleteBank: (id) =>
      mutate((wb) => ({
        ...wb,
        settings: {
          ...wb.settings,
          banks: (wb.settings.banks ?? []).filter((b) => b.id !== id),
          accounts: wb.settings.accounts.map((a) => (a.bankId === id ? { ...a, bankId: undefined } : a)),
        },
      })),

    // Scoped by account — same reasoning as Cash's scoping-by-currency above.
    addTransaction: (tx) =>
      mutate((wb) => {
        const withFields = withBankTransactionFields(tx);
        const withSerial = withFields.serialNumber !== undefined ? withFields : { ...withFields, serialNumber: nextSerialNumberForEntity(wb.transactions, (t) => t.accountId, withFields.accountId) };
        return { ...wb, transactions: [...wb.transactions, withSerial] };
      }),

    addTransactions: (txs) =>
      mutate((wb) => {
        const withFields = txs.map(withBankTransactionFields);
        const withSerial = assignSerialNumbersForEntities(wb.transactions, withFields, (t) => t.accountId);
        return { ...wb, transactions: [...wb.transactions, ...withSerial] };
      }),

    replaceTransactions: (ids, txs) =>
      mutate((wb) => {
        const remove = new Set(ids);
        const kept = wb.transactions.filter((t) => !remove.has(t.id));
        const withFields = txs.map(withBankTransactionFields);
        const withSerial = assignSerialNumbersForEntities(kept, withFields, (t) => t.accountId);
        return { ...wb, transactions: [...kept, ...withSerial] };
      }),

    updateTransaction: (id, patch) =>
      mutate((wb) => ({
        ...wb,
        transactions: wb.transactions.map((t) => (t.id === id ? withBankTransactionFields({ ...t, ...patch }) : t)),
      })),

    deleteTransaction: (id) => mutate((wb) => ({ ...wb, transactions: wb.transactions.filter((t) => t.id !== id) })),

    setBudget: (category, amount) =>
      mutate((wb) => ({
        ...wb,
        settings: { ...wb.settings, budgets: { ...(wb.settings.budgets ?? {}), [category]: amount } },
      })),
  };
});
