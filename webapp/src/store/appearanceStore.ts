import { create } from 'zustand';
import type { Appearance } from '../types/workbook';
import { normalizeColorTheme } from '../themes/catalog';

import { appearanceChoices, configuredAppDefaults } from '../config/appDefaults';

export const DEFAULT_APPEARANCE: Appearance = { ...configuredAppDefaults.appearance };
const DATE_FORMATS = new Set(appearanceChoices.dateFormat);


interface AppearanceState {
  appearance: Appearance;
  update: (patch: Partial<Appearance>) => void;
  resetToDefaults: () => void;
}

export const useAppearanceStore = create<AppearanceState>((set, get) => ({
  appearance: { ...DEFAULT_APPEARANCE },

  update: (patch) => {
    const next = { ...get().appearance, ...patch };
    next.colorTheme = normalizeColorTheme(next.colorTheme);
    set({ appearance: next });
  },

  /** Reset only this account's appearance preferences to the current app defaults. */
  resetToDefaults: () => {
    const next = { ...DEFAULT_APPEARANCE };
    set({ appearance: next });
  },
}));
