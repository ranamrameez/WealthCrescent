import type { User } from 'firebase/auth';
import { useEffect, useRef } from 'react';
import { fetchProfile, saveTermsConsent } from './profile';
import { TERMS_VERSION, useTermsStore } from '../../store/termsStore';

/** Resolves Disclaimer/Terms consent once auth is known and mirrors it to
 * the account profile. Signed-in: cloud profile is authoritative; an
 * acceptance earlier in this session (e.g. as guest) seeds the profile.
 * Guest: session-only (cloud-only storage policy). On failure we log and
 * fall back to the session value rather than trapping the user. */
export function useSyncTermsConsent(user: User | null, authResolved: boolean) {
  const acceptedVersion = useTermsStore((s) => s.acceptedVersion);
  const readyForUid = useRef<string | null>(null);

  useEffect(() => {
    readyForUid.current = null;
    if (!authResolved) {
      useTermsStore.getState().setResolved(false);
      return;
    }
    if (!user) {
      if (!useTermsStore.getState().accepted) useTermsStore.getState().hydrate(null);
      else useTermsStore.getState().setResolved(true);
      return;
    }
    let cancelled = false;
    useTermsStore.getState().setResolved(false);
    (async () => {
      try {
        const cloud = await fetchProfile(user.uid);
        if (cancelled) return;
        const cloudVersion = cloud.termsConsent?.version ?? null;
        if (cloudVersion === TERMS_VERSION) {
          useTermsStore.getState().hydrate(cloudVersion);
        } else {
          const sessionVersion = useTermsStore.getState().acceptedVersion;
          const known = sessionVersion === TERMS_VERSION ? sessionVersion : cloudVersion;
          useTermsStore.getState().hydrate(known);
          if (known === TERMS_VERSION) {
            saveTermsConsent(user.uid, TERMS_VERSION).catch((error) =>
              console.warn('Terms consent was not saved to the account profile.', error));
          }
        }
        readyForUid.current = user.uid;
      } catch (error) {
        if (cancelled) return;
        console.warn('Terms consent could not be read from the account profile; using device value.', error);
        if (!useTermsStore.getState().accepted) useTermsStore.getState().hydrate(null);
      else useTermsStore.getState().setResolved(true);
        readyForUid.current = user.uid;
      }
    })();
    return () => { cancelled = true; };
  }, [user, authResolved]);

  useEffect(() => {
    if (!user || readyForUid.current !== user.uid) return;
    if (acceptedVersion !== TERMS_VERSION) return;
    saveTermsConsent(user.uid, TERMS_VERSION).catch((error) =>
      console.warn('Terms consent was not saved to the account profile.', error));
  }, [user, acceptedVersion]);
}
