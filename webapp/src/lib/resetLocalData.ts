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
import { clearRememberedTransferSources } from '../hooks/useLastTransferSource';
import { clearSuggestedLinkPreferencesCache } from '../services/finance/suggestedLinkPreferencesCache';

/** Clears every account-owned workbook from memory. Auth initialization
 * and UID transitions call this with persistLocal=false: queued device writes
 * are discarded, in-memory account data/preferences are reset, and legacy
 * storage keys are left untouched for the explicit recovery export. The
 * default persistLocal=true remains for an explicit full local-data reset,
 * where the caller has already chosen to clear the legacy cache. */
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
  clearRememberedTransferSources();
  clearSuggestedLinkPreferencesCache();
  const persistLocal = options.persistLocal !== false;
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
  // FX rates are account-specific preferences. On an auth transition,
  // reset only the in-memory cache so the previous owner's rates cannot be
  // used by the next account; preserve the old key for the device recovery
  // export. An explicit full local reset removes the key.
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
  // Explicit local resets flush their cleared snapshot. Auth transitions
  // instead discard queued writes above and preserve legacy keys for export.
}
