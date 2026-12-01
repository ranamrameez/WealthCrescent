import { create } from 'zustand';
import type { Appearance } from '../types/workbook';
import { normalizeColorTheme } from '../themes/catalog';

import { appearanceChoices, configuredAppDefaults } from '../config/appDefaults';

const STORAGE_KEY = 'WealthCrescent_appearance_v1';

export const DEFAULT_APPEARANCE: Appearance = { ...configuredAppDefaults.appearance };
const DATE_FORMATS = new Set(appearanceChoices.dateFormat);

function load(): Appearance {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Appearance>;
      const legacy = parsed.dateFormat;
      const dateFormat = typeof legacy === 'string' && DATE_FORMATS.has(legacy)
        ? legacy
        : DEFAULT_APPEARANCE.dateFormat;
      const transferDefaultDescription =
        parsed.transferDefaultDescription === 'Transfer By Default'
          ? 'Transfer'
          : parsed.transferDefaultDescription ?? DEFAULT_APPEARANCE.transferDefaultDescription;
      return {
        ...DEFAULT_APPEARANCE,
        ...parsed,
        transferDefaultDescription,
        dateFormat,
        colorTheme: normalizeColorTheme(parsed.colorTheme ?? DEFAULT_APPEARANCE.colorTheme),
      } as Appearance;
    }
  } catch {
    /* ignore, fall through to defaults */
  }
  return { ...DEFAULT_APPEARANCE };
}

function persist(a: Appearance) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(a));
  } catch (e) {
    console.warn('Failed to save appearance preference', e);
  }
}

interface AppearanceState {
  appearance: Appearance;
  update: (patch: Partial<Appearance>) => void;
  resetToDefaults: () => void;
}

export const useAppearanceStore = create<AppearanceState>((set, get) => ({
  appearance: load(),

  update: (patch) => {
    const next = { ...get().appearance, ...patch };
    next.colorTheme = normalizeColorTheme(next.colorTheme);
    set({ appearance: next });
    persist(next);
  },

  /** Reset only this account's appearance preferences to the current app defaults. */
  resetToDefaults: () => {
    const next = { ...DEFAULT_APPEARANCE };
    set({ appearance: next });
    persist(next);
  },
}));
