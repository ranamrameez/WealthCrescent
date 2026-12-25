import { create } from 'zustand';

/** Bump when the Disclaimer/Terms text materially changes. Returning users
 * who accepted this version are not re-prompted; a new version re-prompts. */
export const TERMS_VERSION = 'v1';

interface TermsState {
  accepted: boolean;
  acceptedVersion: string | null;
  /** False until consent state has been resolved (cloud profile for a
   * signed-in account, device preference for a guest). The gate stays
   * hidden while unresolved so returning users never see a flash of it. */
  resolved: boolean;
  accept: () => void;
  hydrate: (acceptedVersion: string | null) => void;
  setResolved: (resolved: boolean) => void;
}


/** Disclaimer/Terms consent. Regression 2026-12-25: this store was
 * in-memory only after local financial-data saving was removed, so the
 * acceptance popup appeared on EVERY load. Consent is not financial data:
 * acceptance is stored per account in the cloud profile
 * (useSyncTermsConsent), so it follows the account across devices. The
 * cloud-only storage policy forbids browser persistence, so guests accept
 * per session and that acceptance seeds their account on sign-in.
 * Never auto-accept a version the user has not actually accepted. */
export const useTermsStore = create<TermsState>((set) => ({
  accepted: false,
  acceptedVersion: null,
  resolved: false,
  accept: () => {
    set({ accepted: true, acceptedVersion: TERMS_VERSION, resolved: true });
  },
  hydrate: (acceptedVersion) => set({
    acceptedVersion,
    accepted: acceptedVersion === TERMS_VERSION,
    resolved: true,
  }),
  setResolved: (resolved) => set({ resolved }),
}));
