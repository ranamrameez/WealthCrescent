import { CalculationEngine } from '../../lib/calc/CalculationEngine';
import type { NetWorthValuationInputs } from '../../lib/calc/netWorthValuation';
import { useCashWorkbookStore } from '../../store/cashWorkbookStore';
import { useBankWorkbookStore } from '../../store/bankWorkbookStore';
import { useCreditCardWorkbookStore } from '../../store/creditCardWorkbookStore';
import { usePersonalLoansWorkbookStore } from '../../store/personalLoansWorkbookStore';
import { useEMIWorkbookStore } from '../../store/emiWorkbookStore';
import { useFundsWorkbookStore } from '../../store/fundsWorkbookStore';
import { useWorkbookStore } from '../../store/workbookStore';
import { usePSXWorkbookStore } from '../../store/psxWorkbookStore';
import { useQseFeed } from '../../features/qse/hooks/useLiveQseWorkbook';
import { usePsxFeed } from '../../features/psx/hooks/useLivePsxWorkbook';
import { buildNetWorthInputs } from './netWorthInputs';

const listeners = new Set<() => void>();
const cache = new Map<string, ReturnType<typeof CalculationEngine.valuation.calculateNetWorth>>();
let inputSnapshot: NetWorthValuationInputs | undefined;
const scopedInputs = new Map<string, NetWorthValuationInputs>();
function invalidate() { inputSnapshot = undefined; scopedInputs.clear(); cache.clear(); listeners.forEach(listener => listener()); }
for (const source of [useCashWorkbookStore, useBankWorkbookStore, useCreditCardWorkbookStore, usePersonalLoansWorkbookStore, useEMIWorkbookStore, useFundsWorkbookStore, useWorkbookStore, usePSXWorkbookStore, useQseFeed, usePsxFeed]) source.subscribe(invalidate);

export function getNetWorthInputs(): NetWorthValuationInputs {
  if (inputSnapshot) return inputSnapshot;
  inputSnapshot = buildNetWorthInputs({
    cash: useCashWorkbookStore.getState().workbook,
    bank: useBankWorkbookStore.getState().workbook,
    creditCards: useCreditCardWorkbookStore.getState().workbook,
    personalLoans: usePersonalLoansWorkbookStore.getState().workbook,
    emiLoans: useEMIWorkbookStore.getState().workbook,
    funds: useFundsWorkbookStore.getState().workbook,
    qse: useWorkbookStore.getState().workbook,
    psx: usePSXWorkbookStore.getState().workbook,
  }, {
    qse: useQseFeed.getState().points,
    psx: usePsxFeed.getState().points,
  });
  return inputSnapshot;
}

export function getScopedNetWorthInputs(selectedModules?: readonly string[]): NetWorthValuationInputs {
  const key = JSON.stringify(selectedModules ? [...selectedModules].sort() : null);
  const cached = scopedInputs.get(key);
  if (cached) return cached;
  const inputs = CalculationEngine.valuation.scopeNetWorthInputs(getNetWorthInputs(), selectedModules);
  if (scopedInputs.size >= 32) scopedInputs.clear();
  scopedInputs.set(key, inputs);
  return inputs;
}

let midnightTimer: ReturnType<typeof setInterval> | undefined;
export function subscribeNetWorthSummary(listener: () => void) {
  listeners.add(listener);
  // Day-sensitive EMI and future-dated ledger records must refresh at midnight.
  let day = new Date().toISOString().slice(0, 10);
  if (!midnightTimer) midnightTimer = setInterval(() => {
    const nextDay = new Date().toISOString().slice(0, 10);
    if (nextDay !== day) { day = nextDay; invalidate(); }
  }, 60_000);
  return () => { listeners.delete(listener); if (!listeners.size && midnightTimer) { clearInterval(midnightTimer); midnightTimer = undefined; } };
}

export function getNetWorthSummary(selectedModules?: readonly string[], date = new Date().toISOString().slice(0, 10)) {
  const key = JSON.stringify([date, selectedModules ? [...selectedModules].sort() : null]);
  const cached = cache.get(key);
  if (cached) return cached;
  const result = CalculationEngine.valuation.calculateNetWorth(getNetWorthInputs(), { date, selectedModules });
  if (cache.size >= 32) cache.clear();
  cache.set(key, result);
  return result;
}
