import { CalculationEngine } from '../../lib/calc/CalculationEngine';
import type { CashEntry } from '../../types/cashWorkbook';

/** Project one account's Cash ledger into native-currency balances. */
export function queryCashBalances(entries: CashEntry[]) {
  return {
    cleared: CalculationEngine.cash.cashBalanceByCurrency(entries),
    pending: CalculationEngine.cash.cashPendingByCurrency(entries),
  };
}
