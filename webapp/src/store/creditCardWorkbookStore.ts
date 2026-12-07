import { removeCardPlans } from '../lib/planLifecycle';
import { create } from 'zustand';
import { assignSeqForEntities, nextSeqForEntity } from '../lib/seq';
import { createEmptyCreditCardWorkbook, hydrateCreditCardWorkbook, withCreditCardTransactionTimestamp } from './defaultCreditCardWorkbook';
import type { CreditCard, CreditCardTransaction, CreditCardWorkbook } from '../types/creditCard';

interface CreditCardStoreState {
  workbook: CreditCardWorkbook;
  setWorkbook: (wb: CreditCardWorkbook, _opts?: { skipPersist?: boolean }) => void;
  addCard: (card: CreditCard) => void;
  updateCard: (id: string, patch: Partial<CreditCard>) => void;
  deleteCard: (id: string) => void;
  addTransaction: (tx: CreditCardTransaction) => void;
  updateTransaction: (id: string, patch: Partial<CreditCardTransaction>) => void;
  deleteTransaction: (id: string) => void;
}


export const useCreditCardWorkbookStore = create<CreditCardStoreState>((set, get) => {
  const mutate = (updater: (wb: CreditCardWorkbook) => CreditCardWorkbook) => {
    const next = updater(get().workbook);
    set({ workbook: next });
    persist(next);
  };

  return {
    workbook: hydrateCreditCardWorkbook(createEmptyCreditCardWorkbook()),

    setWorkbook: (wb) => {
      const next = hydrateCreditCardWorkbook(wb);
      set({ workbook: next });
    },

    addCard: (card) => mutate((wb) => ({ ...wb, cards: [...wb.cards, card] })),

    updateCard: (id, patch) =>
      mutate((wb) => ({ ...wb, cards: wb.cards.map((c) => (c.id === id ? { ...c, ...patch } : c)) })),

    deleteCard: (id) => {
      mutate((wb) => ({
        ...wb,
        cards: wb.cards.filter((c) => c.id !== id),
        transactions: wb.transactions.filter((t) => t.cardId !== id),
      }));
      removeCardPlans(id);
    },

    addTransaction: (tx) =>
      mutate((wb) => {
        const withFields = withCreditCardTransactionTimestamp(tx);
        const withSeq = withFields.seq !== undefined ? withFields : { ...withFields, seq: nextSeqForEntity(wb.transactions, (t) => t.cardId, withFields.cardId) };
        return { ...wb, transactions: [...wb.transactions, withSeq] };
      }),

    updateTransaction: (id, patch) =>
      mutate((wb) => ({
        ...wb,
        transactions: wb.transactions.map((t) => (t.id === id ? withCreditCardTransactionTimestamp({ ...t, ...patch }) : t)),
      })),

    deleteTransaction: (id) => mutate((wb) => ({ ...wb, transactions: wb.transactions.filter((t) => t.id !== id) })),
  };
});

/** Exposed for the one-time legacy-liability migration (see
 * `features/bank/pages/BankPage.tsx`'s `MigrateLegacyCreditCards`) — bulk
 * import needs `assignSeqForEntities`, not the single-record path above. */
export function addCreditCardTransactions(txs: CreditCardTransaction[]) {
  const state = useCreditCardWorkbookStore.getState();
  const withFields = txs.map(withCreditCardTransactionTimestamp);
  const withSeq = assignSeqForEntities(state.workbook.transactions, withFields, (t) => t.cardId);
  state.setWorkbook({ ...state.workbook, transactions: [...state.workbook.transactions, ...withSeq] });
}
