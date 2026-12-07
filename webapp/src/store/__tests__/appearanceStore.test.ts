import { beforeEach, expect, it, vi } from 'vitest';

beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
});

it('uses the configured default appearance for a new session', async () => {
  const { DEFAULT_APPEARANCE, useAppearanceStore } = await import('../appearanceStore');
  expect(useAppearanceStore.getState().appearance).toEqual(DEFAULT_APPEARANCE);
});

it('ignores a stale legacy device appearance instead of hydrating from it', async () => {
  localStorage.setItem('WealthCrescent_appearance_v1', JSON.stringify({ colorTheme: 'forest', theme: 'dark', density: 'compact' }));
  const { DEFAULT_APPEARANCE, useAppearanceStore } = await import('../appearanceStore');
  expect(useAppearanceStore.getState().appearance).toEqual(DEFAULT_APPEARANCE);
});

it('normalizes appearance updates in memory without writing browser storage', async () => {
  const { useAppearanceStore } = await import('../appearanceStore');
  useAppearanceStore.getState().update({ colorTheme: 'wine', theme: 'dark' });
  expect(useAppearanceStore.getState().appearance).toMatchObject({ colorTheme: 'ocean', theme: 'dark' });
  expect(localStorage.getItem('WealthCrescent_appearance_v1')).toBeNull();
});

it('resets every appearance preference to configured defaults in memory', async () => {
  const { DEFAULT_APPEARANCE, useAppearanceStore } = await import('../appearanceStore');
  useAppearanceStore.getState().update({ theme: 'dark', fontSize: 'xl', density: 'console', colorTheme: 'forest', fabAlwaysOpen: true, dateFormat: 'MM/DD/YYYY' });
  useAppearanceStore.getState().resetToDefaults();
  expect(useAppearanceStore.getState().appearance).toEqual(DEFAULT_APPEARANCE);
  expect(localStorage.getItem('WealthCrescent_appearance_v1')).toBeNull();
});
