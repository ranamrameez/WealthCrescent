import { beforeEach, describe, expect, it } from 'vitest';
import { useEnabledCurrenciesStore } from '../enabledCurrenciesStore';

beforeEach(() => {
  localStorage.clear();
  useEnabledCurrenciesStore.setState({ enabledCodes: null });
});

describe('useEnabledCurrenciesStore', () => {
  it('defaults to null (not configured — everything shown)', () => {
    expect(useEnabledCurrenciesStore.getState().enabledCodes).toBeNull();
  });
  it('toggling a code off from null starts the subset as everything minus that one', () => {
    expect(useEnabledCurrenciesStore.getState().toggle('EUR')).toBe(true);
    const codes = useEnabledCurrenciesStore.getState().enabledCodes!;
    expect(codes).toContain('USD');
    expect(codes).not.toContain('EUR');
  });
  it('toggling a code back on re-adds it', () => {
    useEnabledCurrenciesStore.getState().toggle('EUR');
    useEnabledCurrenciesStore.getState().toggle('EUR');
    expect(useEnabledCurrenciesStore.getState().enabledCodes).toContain('EUR');
  });
  it('refuses to empty the subset to zero', () => {
    useEnabledCurrenciesStore.getState().setEnabledCodes(['USD']);
    expect(useEnabledCurrenciesStore.getState().toggle('USD')).toBe(false);
    expect(useEnabledCurrenciesStore.getState().enabledCodes).toEqual(['USD']);
  });
  it('updates and resets in memory without persisting to the device', () => {
    useEnabledCurrenciesStore.getState().setEnabledCodes(['PKR', 'USD']);
    expect(useEnabledCurrenciesStore.getState().enabledCodes).toEqual(['PKR', 'USD']);
    useEnabledCurrenciesStore.getState().setEnabledCodes(null);
    expect(useEnabledCurrenciesStore.getState().enabledCodes).toBeNull();
    expect(localStorage.getItem('WealthCrescent_enabled_currencies_v1')).toBeNull();
  });
});
