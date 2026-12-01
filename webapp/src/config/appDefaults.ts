import type { Appearance } from '../types/workbook';
import { COLOR_THEMES } from '../themes/catalog';
import { CURRENCIES } from '../lib/currencies';
import config from './app-defaults.json';

export const appearanceChoices = {
  theme: ['light', 'dark'],
  font: ['body', 'system', 'arial', 'arial-narrow', 'default', 'legible', 'rounded', 'serif'],
  fontSize: ['small', 'medium', 'large', 'xl'],
  colorTheme: COLOR_THEMES.flatMap(group => group.options.map(([id]) => id)),
  density: ['comfortable', 'compact', 'console'],
  numberDisplay: ['compact', 'raw'],
  dateFormat: ['DD-MMM-YYYY', 'YYYY-MMM-DD', 'DD-MM-YYYY', 'MM-DD-YYYY', 'DD/MM/YYYY', 'MM/DD/YYYY', 'dddd, MMM DD, YYYY', 'ddd, DD MMM, YYYY'],
};

export const cashCurrencyChoices: readonly string[] = CURRENCIES.map(item => item.code);

export interface AppDefaults {
  appearance: Appearance;
  cash: { defaultCurrency: string };
}

export function validateAppDefaults(value: AppDefaults): string | undefined {
  for (const field of Object.keys(appearanceChoices) as (keyof typeof appearanceChoices)[]) {
    const selected = value.appearance[field];
    if (typeof selected !== 'string' || !appearanceChoices[field].includes(selected)) return `Invalid appearance setting: ${field}.`;
  }
  if (!cashCurrencyChoices.includes(value.cash.defaultCurrency)) return 'Choose a supported Cash currency.';
  if (typeof value.appearance.transferDefaultDescription !== 'string' || value.appearance.transferDefaultDescription.length > 120) {
    return 'Transfer description must be 120 characters or fewer.';
  }
  if (value.appearance.fabAlwaysOpen !== undefined && typeof value.appearance.fabAlwaysOpen !== 'boolean') {
    return 'Quick-actions default must be enabled or disabled.';
  }
}

export const configuredAppDefaults = config as AppDefaults;
