import { beforeEach, describe, expect, it } from 'vitest';
import { TERMS_VERSION, useTermsStore } from '../termsStore';

describe('terms consent persistence (regression 2026-12-25)', () => {
  beforeEach(() => {
    useTermsStore.setState({ accepted: false, acceptedVersion: null, resolved: false });
  });

  it('records the accepted version for cloud-profile persistence', () => {
    useTermsStore.getState().accept();
    expect(useTermsStore.getState()).toMatchObject({
      accepted: true, acceptedVersion: TERMS_VERSION, resolved: true,
    });
    // Fresh load: hydrating from the account profile's stored version
    // must not re-prompt.
    useTermsStore.setState({ accepted: false, acceptedVersion: null, resolved: false });
    useTermsStore.getState().hydrate(TERMS_VERSION);
    expect(useTermsStore.getState()).toMatchObject({ accepted: true, resolved: true });
  });

  it('re-prompts only when the terms version changes', () => {
    useTermsStore.getState().hydrate('older-version');
    expect(useTermsStore.getState()).toMatchObject({ accepted: false, resolved: true });
    useTermsStore.getState().hydrate(null);
    expect(useTermsStore.getState().accepted).toBe(false);
  });
});
