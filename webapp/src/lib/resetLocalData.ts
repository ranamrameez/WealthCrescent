import { useBankWorkbookStore } from '../store/bankWorkbookStore';
import { useCashWorkbookStore } from '../store/cashWorkbookStore';
import { useCategoryStore } from '../store/categoryStore';
import { useCategoryGroupStore } from '../store/categoryGroupStore';
import { useCreditCardWorkbookStore } from '../store/creditCardWorkbookStore';
import { createEmptyBankWorkbook } from '../store/defaultBankWorkbook';
import { createEmptyCategoriesWorkbook } from '../store/defaultCategoriesWorkbook';
import { createEmptyCategoryGroupsWorkbook } from '../store/defaultCategoryGroupsWorkbook';
import { createEmptyCashWorkbook } from '../store/defaultCashWorkbook';
import { createEmptyCreditCardWorkbook } from '../store/defaultCreditCardWorkbook';
import { createEmptyEMIWorkbook } from '../store/defaultEmiWorkbook';
import { createEmptyFundsWorkbook } from '../store/defaultFundsWorkbook';
import { createEmptyInterEntityWorkbook } from '../store/defaultInterEntityWorkbook';
import { createEmptyNetWorthSnapshotsWorkbook } from '../store/defaultNetWorthSnapshotsWorkbook';
import { createEmptyPersonalLoansWorkbook } from '../store/defaultPersonalLoansWorkbook';
import { createEmptyPlannedBankWorkbook } from '../store/defaultPlannedBankWorkbook';
import { createEmptyPlannedCashWorkbook } from '../store/defaultPlannedCashWorkbook';
import { createEmptyPlannedRentalsWorkbook } from '../store/defaultPlannedRentalsWorkbook';
import { createEmptyPSXWorkbook } from '../store/defaultPsxWorkbook';
import { createEmptyRentalsWorkbook } from '../store/defaultRentalsWorkbook';
import { createEmptySubscriptionsWorkbook } from '../store/defaultSubscriptionsWorkbook';
import { createEmptyWorkbook } from '../store/defaultWorkbook';
import { clearCachedFxRates, resetCachedFxRatesInMemory } from './fx';
import { useCurrencyOnboardingStore } from '../store/currencyOnboardingStore';
import { DEFAULT_APPEARANCE, useAppearanceStore } from '../store/appearanceStore';
import { useEnabledCurrenciesStore } from '../store/enabledCurrenciesStore';
import { useEMIWorkbookStore } from '../store/emiWorkbookStore';
import { useFundsWorkbookStore } from '../store/fundsWorkbookStore';
import { useInterEntityTransfersStore } from '../store/interEntityTransfersStore';
import { useNetWorthSnapshotsWorkbookStore } from '../store/netWorthSnapshotsWorkbookStore';
import { usePersonalLoansWorkbookStore } from '../store/personalLoansWorkbookStore';
import { usePlannedBankWorkbookStore } from '../store/plannedBankWorkbookStore';
import { usePlannedCashWorkbookStore } from '../store/plannedCashWorkbookStore';
import { createEmptyPlannedCreditCardWorkbook } from '../store/defaultPlannedCreditCardWorkbook';
import { usePlannedCreditCardWorkbookStore } from '../store/plannedCreditCardWorkbookStore';
import { usePlannedRentalsWorkbookStore } from '../store/plannedRentalsWorkbookStore';
import { usePSXWorkbookStore } from '../store/psxWorkbookStore';
import { useRentalsWorkbookStore } from '../store/rentalsWorkbookStore';
import { useSubscriptionsWorkbookStore } from '../store/subscriptionsWorkbookStore';
import { useWorkbookStore } from '../store/workbookStore';
import { discardPendingLocalStorageWrites, flushLocalStorageWrites } from './localStoragePersistence';

/** Critical fix: signing out used to leave every module's data sitting in
 * memory and in localStorage — the next person to use the browser (or the
 * same person signing into a *different* account) would see the previous
 * account's QSE/PSX/Cash/Bank/etc. data until a cloud pull happened to
 * overwrite it, and could even hit the "cloud looks empty, upload local
 * data?" prompt and push the previous account's data into their own new
 * cloud path. Called from `useAuthState.ts` on any auth transition away
 * from a signed-in uid (sign-out, or switching accounts) — never on a
 * page-load resume of an already-signed-in session, which legitimately
 * still owns its local data.
 *
 * Deliberately does NOT touch `appearanceStore`/`termsStore` — those are
 * global browser preferences (theme, font, terms acceptance), not
 * per-account data, per this app's existing design decision that
 * appearance must never live inside a per-account workbook.
 *
 * Audited 2026-08-26 while adding the EMI repayment ledger and Net Worth
 * snapshot stores: Subscriptions and all three Planned* stores (Cash/Bank/
 * Rentals) had been added to the app after this list was last written and
 * were never added here — the exact class of bug this function exists to
 * prevent, just for those five stores. Fixed by adding them, plus the two
 * new stores from today, rather than letting the gap grow further; if a
 * future module adds a new per-account local store, it belongs in this
 * list too. */
function setStoreStateInMemory(store: unknown, partial: Record<string, unknown>) {
  const setState = (store as { setState?: (value: Record<string, unknown>) => void }).setState;
  setState?.(partial);
}

function resetStoreInMemory<T>(store: unknown, workbook: T, opts: { skipPersist: boolean }) {
  const getState = (store as {
    getState?: () => { setWorkbook?: (value: T, options?: { skipPersist?: boolean }) => void };
  }).getState;
  getState?.().setWorkbook?.(workbook, opts);
}

export function resetAllLocalWorkbooks(options: { persistLocal?: boolean } = {}) {
  const persistLocal = options.persistLocal !== false;
  if (!persistLocal) discardPendingLocalStorageWrites();
  const opts = { skipPersist: !persistLocal };
  resetStoreInMemory(useWorkbookStore, createEmptyWorkbook(), opts);
  resetStoreInMemory(usePSXWorkbookStore, createEmptyPSXWorkbook(), opts);
  resetStoreInMemory(useCashWorkbookStore, createEmptyCashWorkbook(), opts);
  resetStoreInMemory(usePersonalLoansWorkbookStore, createEmptyPersonalLoansWorkbook(), opts);
  resetStoreInMemory(useBankWorkbookStore, createEmptyBankWorkbook(), opts);
  resetStoreInMemory(useCreditCardWorkbookStore, createEmptyCreditCardWorkbook(), opts);
  resetStoreInMemory(useEMIWorkbookStore, createEmptyEMIWorkbook(), opts);
  resetStoreInMemory(useFundsWorkbookStore, createEmptyFundsWorkbook(), opts);
  resetStoreInMemory(useRentalsWorkbookStore, createEmptyRentalsWorkbook(), opts);
  resetStoreInMemory(useInterEntityTransfersStore, createEmptyInterEntityWorkbook(), opts);
  resetStoreInMemory(useSubscriptionsWorkbookStore, createEmptySubscriptionsWorkbook(), opts);
  resetStoreInMemory(usePlannedCashWorkbookStore, createEmptyPlannedCashWorkbook(), opts);
  resetStoreInMemory(usePlannedBankWorkbookStore, createEmptyPlannedBankWorkbook(), opts);
  resetStoreInMemory(usePlannedCreditCardWorkbookStore, createEmptyPlannedCreditCardWorkbook(), opts);
  resetStoreInMemory(usePlannedRentalsWorkbookStore, createEmptyPlannedRentalsWorkbook(), opts);
  resetStoreInMemory(useNetWorthSnapshotsWorkbookStore, createEmptyNetWorthSnapshotsWorkbook(), opts);
  resetStoreInMemory(useCategoryStore, createEmptyCategoriesWorkbook(), opts);
  resetStoreInMemory(useCategoryGroupStore, createEmptyCategoryGroupsWorkbook(), opts);
  // User-reported (2026-09-09): "saving currency rates should belong that
  // user only" — the FX rate cache (lib/fx.ts) isn't a per-account
  // workbook, but it's still personal preference data that must not leak
  // across accounts on a shared browser, same reasoning as everything else
  // in this function.
  if (persistLocal) clearCachedFxRates();
  else {
    resetCachedFxRatesInMemory();
    setStoreStateInMemory(useAppearanceStore, { appearance: { ...DEFAULT_APPEARANCE } });
  }
  // User-reported (2026-09-14): the enabled-currencies picker/onboarding
  // dismissal are account-specific preference too (now cloud-synced via
  // `useSyncCurrencyPreference.ts`) — same leak-prevention reasoning as
  // the FX cache above. `useSyncCurrencyPreference` re-applies the NEW
  // account's own real cloud value right after this reset fires.
  if (persistLocal) {
    useEnabledCurrenciesStore.getState().setEnabledCodes(null);
    useCurrencyOnboardingStore.getState().reset();
  } else {
    setStoreStateInMemory(useEnabledCurrenciesStore, { enabledCodes: null });
    setStoreStateInMemory(useCurrencyOnboardingStore, { seen: false });
  }
  // Logout/account-switch resets must be durable before the caller proceeds;
  // queued idle writes from the old account must not repopulate cleared data.
  if (persistLocal) flushLocalStorageWrites();
}
