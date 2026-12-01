import { describe, expect, it } from 'vitest';
import { configuredAppDefaults, validateAppDefaults } from './appDefaults';
import { DEFAULT_APPEARANCE } from '../store/appearanceStore';
import { createEmptyCashWorkbook } from '../store/defaultCashWorkbook';

describe('administrator defaults', () => {
  it('validates the published configuration and uses it in the app', () => {
    expect(validateAppDefaults(configuredAppDefaults)).toBeUndefined();
    expect(DEFAULT_APPEARANCE).toEqual(configuredAppDefaults.appearance);
    expect(createEmptyCashWorkbook().settings.defaultCurrency).toBe(configuredAppDefaults.cash.defaultCurrency);
  });

  it('rejects unsupported themes and currencies', () => {
    expect(validateAppDefaults({ ...configuredAppDefaults, appearance: { ...configuredAppDefaults.appearance, colorTheme: 'unsupported' } })).toMatch(/colorTheme/);
    expect(validateAppDefaults({ ...configuredAppDefaults, cash: { defaultCurrency: '???' } })).toMatch(/currency/);
  });
});
