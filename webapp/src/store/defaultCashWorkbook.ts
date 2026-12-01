import type { CashSettings, CashWorkbook } from '../types/cashWorkbook';

import { configuredAppDefaults } from '../config/appDefaults';

export const DEFAULT_CASH_SETTINGS: CashSettings = {
  defaultCurrency: configuredAppDefaults.cash.defaultCurrency,
};

export function createEmptyCashWorkbook(): CashWorkbook {
  return {
    settings: { ...DEFAULT_CASH_SETTINGS },
    entries: [],
  };
}
