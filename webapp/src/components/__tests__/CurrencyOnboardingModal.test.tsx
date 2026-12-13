import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { User } from 'firebase/auth';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CurrencyOnboardingModal } from '../CurrencyOnboardingModal';
import { useCurrencyOnboardingStore } from '../../store/currencyOnboardingStore';
import { useEnabledCurrenciesStore } from '../../store/enabledCurrenciesStore';
import { useTermsStore } from '../../store/termsStore';

const user = { uid: 'account-a' } as User;

beforeEach(() => {
  useTermsStore.setState({ accepted: true });
  useCurrencyOnboardingStore.setState({ seen: false });
  useEnabledCurrenciesStore.setState({ enabledCodes: null });
});

afterEach(cleanup);

describe('CurrencyOnboardingModal', () => {
  it('waits for the signed-in account profile before showing the preference prompt', () => {
    render(<CurrencyOnboardingModal user={user} preferencesReady={false} hasSavedCurrencySelection={false} accountDataReady />);
    expect(screen.queryByText('Which currencies do you use?')).not.toBeInTheDocument();
  });

  it('shows the prompt after the account profile confirms onboarding is still needed', () => {
    useTermsStore.setState({ accepted: true });
    useCurrencyOnboardingStore.setState({ seen: false });
    useEnabledCurrenciesStore.setState({ enabledCodes: null });
    expect(useTermsStore.getState().accepted).toBe(true);
    expect(useCurrencyOnboardingStore.getState().seen).toBe(false);
    expect(useEnabledCurrenciesStore.getState().enabledCodes).toBeNull();

    render(<CurrencyOnboardingModal user={user} preferencesReady={true} hasSavedCurrencySelection={false} accountDataReady={true} />);
    expect(screen.getByText('Which currencies do you use?')).toBeInTheDocument();
  });

  it('waits until workbook data is ready even when the profile preference has loaded', () => {
    render(<CurrencyOnboardingModal user={user} preferencesReady hasSavedCurrencySelection={false} accountDataReady={false} />);
    expect(screen.queryByText('Which currencies do you use?')).not.toBeInTheDocument();
  });

  it('does not show onboarding when the account already has a saved currency selection', () => {
    useEnabledCurrenciesStore.setState({ enabledCodes: ['QAR'] });
    render(<CurrencyOnboardingModal user={user} preferencesReady hasSavedCurrencySelection={true} accountDataReady />);
    expect(screen.queryByText('Which currencies do you use?')).not.toBeInTheDocument();
  });

  it('does not ask signed-out visitors to set an account-owned currency preference', () => {
    render(<CurrencyOnboardingModal user={null} preferencesReady hasSavedCurrencySelection={false} accountDataReady />);
    expect(screen.queryByText('Which currencies do you use?')).not.toBeInTheDocument();
  });
});
