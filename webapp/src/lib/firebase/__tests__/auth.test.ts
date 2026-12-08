import { beforeEach, describe, expect, it, vi } from 'vitest';

// User-reported (2026-09): "Sign in with Google succeeds but the user
// still doesn't get logged in" — confirmed with the user the symptom is a
// SILENT failure (page reloads, still signed-out, no error either way).
// `completeGoogleSignInRedirect`'s `wasPending` flag is the fix: it tells
// apart "this page load isn't a redirect return at all" (stay silent, the
// common case) from "we WERE expecting to come back signed in but didn't"
// (a real failure worth surfacing) — see `auth.ts`'s own doc comment for
// the full reasoning. Mocks `firebase/auth`/`./client` directly since
// `signInWithGoogle`/`completeGoogleSignInRedirect` are thin wrappers
// around real Firebase SDK calls with no existing mock infrastructure in
// this test suite to build on.
const signInWithRedirect = vi.fn((..._args: unknown[]) => Promise.resolve(undefined));
const signOut = vi.fn((..._args: unknown[]) => Promise.resolve(undefined));
const resetAllLocalWorkbooks = vi.fn();
let redirectResult: unknown = null;
const getRedirectResult = vi.fn((..._args: unknown[]) => Promise.resolve(redirectResult));

vi.mock('firebase/auth', () => ({
  GoogleAuthProvider: vi.fn(),
  signInWithRedirect: (...args: unknown[]) => signInWithRedirect(...args),
  getRedirectResult: (...args: unknown[]) => getRedirectResult(...args),
  createUserWithEmailAndPassword: vi.fn(),
  isSignInWithEmailLink: vi.fn(),
  RecaptchaVerifier: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
  sendSignInLinkToEmail: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
  signInWithEmailLink: vi.fn(),
  signInWithPhoneNumber: vi.fn(),
  signOut: (...args: unknown[]) => signOut(...args),
}));

vi.mock('../client', () => ({ auth: {} }));
vi.mock('../../resetLocalData', () => ({ resetAllLocalWorkbooks: (...args: unknown[]) => resetAllLocalWorkbooks(...args) }));

import { completeGoogleSignInRedirect, signInWithGoogle, signOutUser } from '../auth';

describe('Google redirect sign-in silent-failure detection', () => {
  beforeEach(() => {
    sessionStorage.clear();
    window.history.replaceState({}, '', '/');
    redirectResult = null;
    signInWithRedirect.mockClear();
    getRedirectResult.mockClear();
  });

  it('marks a redirect in the return URL before navigating away', async () => {
    await signInWithGoogle();
    expect(new URL(window.location.href).searchParams.get('wcGoogleRedirect')).toBe('1');
  });

  it('clears a rejected redirect URL marker and lets the user retry', async () => {
    const error = new Error('Google sign-in could not start');
    signInWithRedirect.mockRejectedValueOnce(error);
    await expect(signInWithGoogle()).rejects.toBe(error);
    expect(await completeGoogleSignInRedirect()).toEqual({ signedIn: false, wasPending: false });

    await signInWithGoogle();
    expect(new URL(window.location.href).searchParams.get('wcGoogleRedirect')).toBe('1');
    expect(sessionStorage.length).toBe(0);
  });

  it('reports wasPending: false on an ordinary page load that never attempted a redirect', async () => {
    const { signedIn, wasPending } = await completeGoogleSignInRedirect();
    expect(signedIn).toBe(false);
    expect(wasPending).toBe(false);
  });

  it('reports wasPending: true + signedIn: false when a redirect was attempted but silently failed', async () => {
    await signInWithGoogle();
    redirectResult = null; // getRedirectResult() resolves with no error, but no user either
    const { signedIn, wasPending } = await completeGoogleSignInRedirect();
    expect(signedIn).toBe(false);
    expect(wasPending).toBe(true);
  });

  it('reports signedIn: true and clears the URL marker on a real successful return', async () => {
    await signInWithGoogle();
    redirectResult = { user: { uid: 'abc' } };
    const { signedIn, wasPending } = await completeGoogleSignInRedirect();
    expect(signedIn).toBe(true);
    expect(wasPending).toBe(true);
    expect(new URL(window.location.href).searchParams.has('wcGoogleRedirect')).toBe(false);
  });

  it('clears the URL marker after reading it, so a second page load is not mistaken for another pending redirect', async () => {
    await signInWithGoogle();
    await completeGoogleSignInRedirect();
    const second = await completeGoogleSignInRedirect();
    expect(second.wasPending).toBe(false);
  });
});

describe('sign out device cleanup', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    signOut.mockClear();
    resetAllLocalWorkbooks.mockClear();
    signOut.mockResolvedValue(undefined);
  });

  it('clears WealthCrescent-owned browser data but preserves unrelated same-origin storage', async () => {
    localStorage.setItem('WealthCrescent_qse_workbook_v1', '{"transactions":[1]}');
    localStorage.setItem('qse-market-favourites:previous-owner', '{"tickers":["ABC"]}');
    localStorage.setItem('wc:statement-reconciliation:qse:previous-owner:broker:old', '{"data":1}');
    localStorage.setItem('psx-api:/v1/quote', '{"data":1}');
    localStorage.setItem('another-project-key', 'keep-me');
    sessionStorage.setItem('psx-alerts-shown', '1');
    sessionStorage.setItem('another-project-session', 'keep-me');

    await signOutUser();

    expect(signOut).toHaveBeenCalledTimes(1);
    expect(resetAllLocalWorkbooks).toHaveBeenCalledWith({ persistLocal: false });
    expect(localStorage.getItem('WealthCrescent_qse_workbook_v1')).toBeNull();
    expect(localStorage.getItem('qse-market-favourites:previous-owner')).toBeNull();
    expect(localStorage.getItem('wc:statement-reconciliation:qse:previous-owner:broker:old')).toBeNull();
    expect(localStorage.getItem('psx-api:/v1/quote')).toBeNull();
    expect(localStorage.getItem('another-project-key')).toBe('keep-me');
    expect(sessionStorage.getItem('psx-alerts-shown')).toBeNull();
    expect(sessionStorage.getItem('another-project-session')).toBe('keep-me');
  });

  it('does not erase local data when Firebase sign-out fails', async () => {
    localStorage.setItem('WealthCrescent_qse_workbook_v1', '{"transactions":[1]}');
    sessionStorage.setItem('psx-alerts-shown', '1');
    localStorage.setItem('another-project-key', 'keep-me');
    signOut.mockRejectedValueOnce(new Error('network failure'));

    await expect(signOutUser()).rejects.toThrow('network failure');

    expect(localStorage.getItem('WealthCrescent_qse_workbook_v1')).not.toBeNull();
    expect(sessionStorage.getItem('psx-alerts-shown')).toBe('1');
    expect(localStorage.getItem('another-project-key')).toBe('keep-me');
    expect(resetAllLocalWorkbooks).not.toHaveBeenCalled();
  });
});
