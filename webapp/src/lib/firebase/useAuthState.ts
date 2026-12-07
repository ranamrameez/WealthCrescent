import { onAuthStateChanged, type User } from 'firebase/auth';
import { create } from 'zustand';
import { toast } from '../../components/Toast';
import { resetAllLocalWorkbooks } from '../resetLocalData';
import { auth, firebaseReady } from './client';
import { completeEmailLinkSignInIfPresent, completeGoogleSignInRedirect } from './auth';

interface AuthState {
  user: User | null;
  /** False until the first onAuthStateChanged callback fires — lets callers
   * distinguish "we don't know yet" (returning user, session still
   * resolving) from "confirmed signed out", so a sign-in gate doesn't flash
   * for someone who's actually already signed in. */
  authResolved: boolean;
}

const useAuthStore = create<AuthState>(() => ({ user: null, authResolved: !firebaseReady }));

let started = false;
/** Tracks the previously-seen uid. `undefined` means no auth callback
 * has fired in this page load and is deliberately distinct from `null`
 * (confirmed signed out). The first callback always clears untrusted
 * in-memory device workbooks before the active account's cloud snapshots
 * are applied; later callbacks clear them only when the uid changes. */
let lastUid: string | null | undefined;

/** A single, app-wide Firebase auth listener — both QSE and PSX workbook
 * sync read from this instead of each running their own
 * onAuthStateChanged subscription. */
export function useAuthState(): AuthState {
  if (!started && firebaseReady && auth) {
    started = true;
    completeEmailLinkSignInIfPresent().catch((e) => console.warn('Email-link sign-in failed', e));
    // Picks up a Google sign-in that finished via `signInWithRedirect` (see
    // that function's own doc comment) — `onAuthStateChanged` below fires
    // independently once this resolves with a real user, so this is only
    // responsible for user-facing feedback: a toast either way, since a
    // redirect-based sign-in has no modal left open to show one itself.
    // User-reported (2026-09): a redirect that fails to complete used to be
    // completely silent (indistinguishable from "this page load just isn't
    // a redirect return") — `wasPending` (see `completeGoogleSignInRedirect`'s
    // own doc comment) tells the two apart, so a genuine failure now says
    // so instead of leaving the user staring at "not signed in" with zero
    // explanation.
    completeGoogleSignInRedirect()
      .then(({ signedIn, wasPending }) => {
        if (signedIn) toast('Signed in with Google.');
        else if (wasPending) {
          toast('Google sign-in didn\'t finish — your browser may be blocking cross-site cookies/storage for the sign-in step. Try again, allow third-party cookies for this site, or use a different browser.');
        }
      })
      .catch((e) => toast(e instanceof Error ? e.message : 'Google sign-in failed.'));
    onAuthStateChanged(auth, (user) => {
      const uid = user?.uid ?? null;
      // Hide account pages while switching identity, then clear the
      // in-memory stores without overwriting legacy device snapshots. Only
      // after the reset is complete do we resolve auth and reveal cloud data.
      const identityChanged = lastUid === undefined || uid !== lastUid;
      lastUid = uid;
      if (identityChanged) {
        useAuthStore.setState({ user, authResolved: false });
        resetAllLocalWorkbooks({ persistLocal: false });
      }
      useAuthStore.setState({ user, authResolved: true });
    });
  } else if (!started) {
    // Firebase is unavailable or auth could not be initialized: do not expose
    // workbooks hydrated from this device. Treat this as resolved signed-out
    // state so the app can show its cloud-unavailable/recovery UI.
    started = true;
    resetAllLocalWorkbooks({ persistLocal: false });
    useAuthStore.setState({ user: null, authResolved: true });
  }
  return useAuthStore();
}

/** Non-hook read of the current user, for code that isn't a React component and can't call
 * useAuthState()/useEnsureSignedIn() — currently just the native-app JS bridge (see
 * lib/nativeBridge.ts), which runs as a plain async function invoked from Kotlin, not as
 * part of any component's render. Mirrors useAuthState()'s own `user` field exactly; this
 * file already owns useAuthStore, so this is just a plain read of it. */
export function getCurrentUser(): User | null {
  return useAuthStore.getState().user;
}
