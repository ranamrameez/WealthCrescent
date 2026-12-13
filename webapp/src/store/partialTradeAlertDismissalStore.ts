import { create } from 'zustand';

/** Which Partial Trade Alert occurrences the user has already dismissed —
 * a local UI-only "seen this" marker, not financial data, so it's global
 * and never synced to Firebase (same idiom as
 * `subscriptionAlertDismissalStore.ts`, which this mirrors). Keyed by
 * `exchange:ticker:date` — dismissing only silences today's occurrence;
 * a fresh trading day (or the opportunity reappearing after having
 * closed) gets a new key, so dismissal is never "forever." */

interface DismissalState {
  dismissed: Record<string, true>;
  isDismissed: (key: string) => boolean;
  dismiss: (key: string) => void;
}

export const usePartialTradeAlertDismissalStore = create<DismissalState>((set, get) => ({
  dismissed: {},
  isDismissed: (key) => !!get().dismissed[key],
  dismiss: (key) => {
    const next = { ...get().dismissed, [key]: true as const };
    set({ dismissed: next });
  },
}));
