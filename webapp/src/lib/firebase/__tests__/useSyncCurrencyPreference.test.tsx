import '@testing-library/jest-dom/vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { User } from 'firebase/auth';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UserProfile } from '../profile';
import { useCurrencyOnboardingStore } from '../../../store/currencyOnboardingStore';
import { useEnabledCurrenciesStore } from '../../../store/enabledCurrenciesStore';

const profileMocks = vi.hoisted(() => ({
  fetchProfile: vi.fn(),
  saveAppearancePreference: vi.fn(),
  saveCurrencyPreference: vi.fn(),
}));

vi.mock('../profile', () => ({
  fetchProfile: profileMocks.fetchProfile,
  saveAppearancePreference: profileMocks.saveAppearancePreference,
  saveCurrencyPreference: profileMocks.saveCurrencyPreference,
}));

import { useSyncCurrencyPreference } from '../useSyncCurrencyPreference';

const user = { uid: 'account-a' } as User;

beforeEach(() => {
  vi.clearAllMocks();
  profileMocks.saveAppearancePreference.mockResolvedValue(undefined);
  profileMocks.saveCurrencyPreference.mockResolvedValue(undefined);
  useCurrencyOnboardingStore.setState({ seen: false });
  useEnabledCurrenciesStore.setState({ enabledCodes: null });
});

describe('useSyncCurrencyPreference readiness', () => {
  it('does not report ready until the active account profile has loaded', async () => {
    let resolveProfile!: (profile: UserProfile) => void;
    profileMocks.fetchProfile.mockReturnValue(new Promise(resolve => { resolveProfile = resolve; }));

    const { result } = renderHook(() => useSyncCurrencyPreference(user));

    expect(result.current.ready).toBe(false);
    await act(async () => {
      resolveProfile({ displayName: '', avatarEmoji: '', currencyOnboardingSeen: true });
    });

    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.hasSavedCurrencySelection).toBe(false);
    expect(useCurrencyOnboardingStore.getState().seen).toBe(true);
  });

  it('treats an existing saved currency selection as completed onboarding', async () => {
    profileMocks.fetchProfile.mockResolvedValue({
      displayName: '',
      avatarEmoji: '',
      enabledCurrencies: ['QAR'],
    });

    const { result } = renderHook(() => useSyncCurrencyPreference(user));

    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(useEnabledCurrenciesStore.getState().enabledCodes).toEqual(['QAR']);
    expect(result.current.hasSavedCurrencySelection).toBe(true);
    expect(useCurrencyOnboardingStore.getState().seen).toBe(false);
  });

  it('does not report ready when the account profile cannot be read', async () => {
    profileMocks.fetchProfile.mockRejectedValue(new Error('offline'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const { result } = renderHook(() => useSyncCurrencyPreference(user));

    await waitFor(() => expect(profileMocks.fetchProfile).toHaveBeenCalledWith(user.uid));
    expect(result.current.ready).toBe(false);
    warn.mockRestore();
  });
});
