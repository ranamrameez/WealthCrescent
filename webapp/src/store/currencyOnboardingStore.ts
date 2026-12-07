import { create } from 'zustand';

interface CurrencyOnboardingState {
  seen: boolean;
  dismiss: () => void;
  /** Clears the local flag back to "never shown" — used on sign-out/
   * account-switch (`resetAllLocalWorkbooks()`) so a DIFFERENT account on
   * the same browser doesn't inherit the previous one's dismissal; the
   * cloud-sync hook (`useSyncCurrencyPreference.ts`) re-applies the new
   * account's own real value right after, so this is only ever the
   * brief in-between state, same as every other store this function
   * resets. */
  reset: () => void;
}


/** User-requested (2026-09-09): "We should ask user about his currencies on
 * signup. then can still customize in settings anytime." Same "global,
 * browser-local, own localStorage key" shape as `termsStore` (not a
 * financial preference, so it doesn't sync to Firebase and isn't
 * per-account) — tracks only whether the one-time currency-picker prompt
 * has been shown, never the picked currencies themselves (that's
 * `enabledCurrenciesStore`'s own job, unchanged, still the ongoing
 * Account > Currencies customization point this prompt is a shortcut
 * into, not a replacement for). Dismissing without picking anything is
 * fine — `enabledCurrenciesStore`'s own `null` default ("not configured,
 * show all") already covers that case safely. */
export const useCurrencyOnboardingStore = create<CurrencyOnboardingState>((set) => ({
  seen: false,
  dismiss: () => {
    set({ seen: true });
  },
  reset: () => {
    set({ seen: false });
  },
}));
