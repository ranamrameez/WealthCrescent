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
import { clearLegacyDeviceStorage } from '../../services/appData/localWorkbookBackupService';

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
 * Sign out and discard WealthCrescent-owned browser data without touching
 * unrelated GitHub Pages projects that share this origin. Firebase Auth
 * removes its own SDK-managed persistence; app-owned legacy keys and the
 * legacy finance database are cleared separately. Firebase cloud records
 * remain intact.
 */
export async function signOutUser() {
  await signOut(requireAuth());

  // Reset account-owned in-memory state without scheduling device writes.
  resetAllLocalWorkbooks({ persistLocal: false });

  try {
    await clearLegacyDeviceStorage();
  } catch (error) {
    console.error('Signed out, but one or more WealthCrescent device stores could not be cleared.', error);
    throw new Error('You are signed out, but some WealthCrescent device data could not be cleared. Close other WealthCrescent tabs and retry cleanup.');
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
 * A transient URL query marker records whether the current load should
 * receive a redirect result; it is removed immediately on return. No
 * app-owned browser storage is needed for this signal.
 */
const GOOGLE_REDIRECT_QUERY = 'wcGoogleRedirect';

function clearGoogleRedirectMarker() {
  const url = new URL(window.location.href);
  const wasPending = url.searchParams.get(GOOGLE_REDIRECT_QUERY) === '1';
  if (wasPending) {
    url.searchParams.delete(GOOGLE_REDIRECT_QUERY);
    window.history.replaceState(window.history.state, '', url);
  }
  return wasPending;
}

export async function signInWithGoogle() {
  const url = new URL(window.location.href);
  url.searchParams.set(GOOGLE_REDIRECT_QUERY, '1');
  window.history.replaceState(window.history.state, '', url);
  try {
    await signInWithRedirect(requireAuth(), new GoogleAuthProvider());
  } catch (error) {
    clearGoogleRedirectMarker();
    throw error;
  }
}

/** Resolves the Firebase redirect result and removes the transient URL marker without browser storage. */
export async function completeGoogleSignInRedirect(): Promise<{ signedIn: boolean; wasPending: boolean }> {
  const wasPending = clearGoogleRedirectMarker();
  const result = await getRedirectResult(requireAuth());
  return { signedIn: result !== null, wasPending };
}

export async function sendEmailLink(email: string) {
  const a = requireAuth();
  const actionCodeSettings = { url: window.location.href, handleCodeInApp: true };
  await sendSignInLinkToEmail(a, email, actionCodeSettings);
}

/** Completes a passwordless email-link sign-in. Without device storage, the user confirms the email again. */
export async function completeEmailLinkSignInIfPresent() {
  const a = requireAuth();
  if (!isSignInWithEmailLink(a, window.location.href)) return;
  const email = window.prompt('Confirm your email to complete sign-in') || '';
  if (!email) return;
  await signInWithEmailLink(a, email, window.location.href);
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
