import { beforeEach, describe, expect, it } from 'vitest';
import { useCurrencyOnboardingStore } from '../currencyOnboardingStore';

beforeEach(() => {
  localStorage.clear();
  useCurrencyOnboardingStore.setState({ seen: false });
});

describe('useCurrencyOnboardingStore', () => {
  it('defaults to unseen', () => {
    expect(useCurrencyOnboardingStore.getState().seen).toBe(false);
  });
  it('dismiss() flips seen for the current app session only', () => {
    useCurrencyOnboardingStore.getState().dismiss();
    expect(useCurrencyOnboardingStore.getState().seen).toBe(true);
    expect(localStorage.getItem('WealthCrescent_currency_onboarding_seen_v1')).toBeNull();
  });
  it('reset() clears seen in memory on account switch', () => {
    useCurrencyOnboardingStore.getState().dismiss();
    useCurrencyOnboardingStore.getState().reset();
    expect(useCurrencyOnboardingStore.getState().seen).toBe(false);
  });
});
