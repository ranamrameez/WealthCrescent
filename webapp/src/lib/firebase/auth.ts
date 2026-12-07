import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  GoogleAuthProvider,
  isSignInWithEmailLink,
  RecaptchaVerifier,
  sendPasswordResetEmail,
  sendSignInLinkToEmail,
  signInWithEmailAndPassword,
  signInWithEmailLink,
  signInWithPhoneNumber,
  signInWithRedirect,
  signOut,
  type ConfirmationResult,
} from 'firebase/auth';
import { auth } from './client';
import { resetAllLocalWorkbooks } from '../resetLocalData';

function requireAuth() {
  if (!auth) throw new Error('Cloud sync is unavailable — Firebase failed to load in this browser.');
  return auth;
}

export async function signUpWithEmail(email: string, password: string) {
  await createUserWithEmailAndPassword(requireAuth(), email, password);
}

export async function signInWithEmail(email: string, password: string) {
  await signInWithEmailAndPassword(requireAuth(), email, password);
}

/**
 * Sign out and discard every app-owned browser copy of account data.
 *
 * Firebase sign-out runs first so its own auth persistence can be removed by
 * the SDK. Only after it succeeds do we clear all origin local/session storage
 * and reset the in-memory workbook stores. WealthCrescent is hosted on its own
 * origin, so no unrelated application storage is expected to share this
 * storage namespace. Financial records remain in Firebase and are not deleted.
 */
async function deleteLegacyFinancialDatabase(): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase('wealthcrescent-finance');
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error ?? new Error('Could not clear the legacy financial database.'));
    request.onblocked = () => reject(new Error('The legacy financial database is still open in another tab. Close other WealthCrescent tabs and sign out again.'));
  });
}

export async function signOutUser() {
  await signOut(requireAuth());

  // Clear Zustand workbooks/preferences without scheduling new device writes.
  resetAllLocalWorkbooks({ persistLocal: false });

  // This app must not retain financial or account state on the device after
  // sign-out. Attempt every cleanup even if one browser storage API fails.
  const cleanupErrors: unknown[] = [];
  try { window.localStorage.clear(); } catch (error) { cleanupErrors.push(error); }
  try { window.sessionStorage.clear(); } catch (error) { cleanupErrors.push(error); }
  try { await deleteLegacyFinancialDatabase(); } catch (error) { cleanupErrors.push(error); }
  if (cleanupErrors.length) {
    console.error('Signed out, but one or more legacy browser stores could not be cleared.', cleanupErrors);
    throw new Error('You are signed out, but some legacy device data could not be cleared. Close other WealthCrescent tabs and retry cleanup.');
  }
}

export async function resetPassword(email: string) {
  await sendPasswordResetEmail(requireAuth(), email);
}

/** User-reported critical bug (2026-08-27): `signInWithPopup` opened the
 * Google popup, sometimes even showed the user's own email in it, then
 * hung indefinitely — neither window closed on its own, no status update
 * either way, and manually dismissing both left the app reporting "not
 * logged in." Root cause: `signInWithPopup` depends on a `postMessage`
 * bridge (plus polling `popup.closed`) between the popup and the opener
 * window, on a DIFFERENT origin (`authDomain`, `qse-app.firebaseapp.com`)
 * than the app itself (`ranamrameez.github.io`) — exactly the cross-origin
 * popup case modern Chrome's Cross-Origin-Opener-Policy defaults and
 * third-party storage partitioning are known to silently break. Firebase's
 * own documented mitigation is setting a `Cross-Origin-Opener-Policy:
 * same-origin-allow-popups` response header on the app's OWN origin —
 * not possible here since this app is static-hosted on GitHub Pages,
 * which doesn't expose custom response headers. `signInWithRedirect` sidesteps
 * the whole popup/postMessage mechanism (a full-page navigation to Google
 * and back, using the same storage/cookie context the whole time), which
 * is why it's the standard fallback for this exact failure mode.
 *
 * **Real, accepted tradeoff**: unlike the popup flow, this one tears down
 * the current page (and with it, whatever in-memory JS was mid-flight —
 * the `requireSignIn()` promise a gated write was waiting on cannot
 * resolve in this page load). The user returns already signed in and
 * needs to retry whatever write they were doing, which now succeeds
 * immediately without prompting again — a real UX cost, but a strictly
 * better outcome than the popup hanging forever with no way to complete
 * at all. `completeGoogleSignInRedirect()` (called once on app load,
 * `useAuthState.ts`) picks up the result when the user lands back.
 *
 * User-reported follow-up (2026-09): even after this fix, "Sign in with
 * Google succeeds but the user still doesn't get logged in" — confirmed
 * with the user that the actual symptom is "the page reloads and still
 * shows signed-out, with no error either way." That's `getRedirectResult()`
 * resolving to `null` with no thrown error on the return trip — Firebase's
 * own documented failure mode for this exact "authDomain on a different
 * origin than the app's own hosting domain" setup (this app's authDomain,
 * `qse-app.firebaseapp.com`, is different from `ranamrameez.github.io`)
 * when the browser restricts cross-site storage/cookies for the sign-in
 * correlation step — genuinely NOT something fixable from this app's own
 * JS (no custom response headers are available on GitHub Pages' static
 * hosting, and this app doesn't own a domain it could point a matching
 * Firebase Hosting authDomain at). What WAS a real, fixable gap: this
 * exact failure was previously indistinguishable from "this page load
 * just isn't a redirect return at all" (the normal case for every other
 * page load) — both produced `signedIn: false` with no toast either way,
 * so a genuine failure was silent, giving the user no signal to explain
 * why they're still signed out or what to try next. `GOOGLE_REDIRECT_PENDING_KEY`
 * (own `sessionStorage` key, set right before navigating away) answers
 * "was this page load actually expecting to come back signed in?" —
 * `sessionStorage` survives a normal same-tab top-level navigation away
 * and back (the same mechanism Firebase's own internal redirect-tracking
 * already depends on to work at all), so if it's STILL missing on return,
 * the redirect genuinely failed to complete, not just "this is an
 * unrelated page load." */
const GOOGLE_REDIRECT_PENDING_KEY = 'WealthCrescent_google_redirect_pending';

export async function signInWithGoogle() {
  try { window.sessionStorage.setItem(GOOGLE_REDIRECT_PENDING_KEY, '1'); } catch { /* ignore — worst case, a failed redirect just goes unexplained like before this fix */ }
  try {
    await signInWithRedirect(requireAuth(), new GoogleAuthProvider());
  } catch (error) {
    try {
      window.sessionStorage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
    } catch {
      // Preserve the original sign-in error if session storage is unavailable.
    }
    throw error;
  }
}

/** Call once on app load (see `signInWithGoogle`'s own doc comment for
 * why this exists) — resolves the pending Google redirect sign-in, if
 * the current page load is a return from one. `onAuthStateChanged`
 * (the app's single global auth listener, `useAuthState.ts`) fires
 * independently once the SDK processes this, so this function's own
 * job is just: surface clear feedback either way. `wasPending` (see
 * `GOOGLE_REDIRECT_PENDING_KEY`'s own doc comment above) is what lets the
 * caller tell "signedIn: false because this isn't a redirect return at
 * all" (the common case, stay silent) apart from "signedIn: false even
 * though we WERE expecting to come back signed in" (a real, previously-
 * silent failure worth surfacing). */
export async function completeGoogleSignInRedirect(): Promise<{ signedIn: boolean; wasPending: boolean }> {
  let wasPending = false;
  try {
    wasPending = window.sessionStorage.getItem(GOOGLE_REDIRECT_PENDING_KEY) === '1';
    window.sessionStorage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
  } catch { /* ignore — treat as "not pending," same as before this fix */ }
  const result = await getRedirectResult(requireAuth());
  return { signedIn: result !== null, wasPending };
}

const EMAIL_LINK_STORAGE_KEY = 'WealthCrescent_email_for_link';

export async function sendEmailLink(email: string) {
  const a = requireAuth();
  const actionCodeSettings = { url: window.location.href, handleCodeInApp: true };
  await sendSignInLinkToEmail(a, email, actionCodeSettings);
  window.localStorage.setItem(EMAIL_LINK_STORAGE_KEY, email);
}

/** Call once on app load — completes a passwordless email-link sign-in if
 * the current URL is one of those links. */
export async function completeEmailLinkSignInIfPresent() {
  const a = requireAuth();
  if (!isSignInWithEmailLink(a, window.location.href)) return;
  let email = window.localStorage.getItem(EMAIL_LINK_STORAGE_KEY);
  if (!email) {
    email = window.prompt('Confirm your email to complete sign-in') || '';
  }
  if (!email) return;
  await signInWithEmailLink(a, email, window.location.href);
  window.localStorage.removeItem(EMAIL_LINK_STORAGE_KEY);
}

let recaptchaVerifier: RecaptchaVerifier | null = null;

export function ensureRecaptcha(containerId: string) {
  const a = requireAuth();
  if (!recaptchaVerifier) {
    recaptchaVerifier = new RecaptchaVerifier(a, containerId, { size: 'invisible' });
  }
  return recaptchaVerifier;
}

export async function sendPhoneCode(phoneNumber: string, containerId: string): Promise<ConfirmationResult> {
  const a = requireAuth();
  const verifier = ensureRecaptcha(containerId);
  return signInWithPhoneNumber(a, phoneNumber, verifier);
}

export async function verifyPhoneCode(confirmation: ConfirmationResult, code: string) {
  await confirmation.confirm(code);
}
