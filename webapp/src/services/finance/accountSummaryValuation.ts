import { CalculationEngine } from '../../lib/calc/CalculationEngine';
import { buildNetWorthInputs, type NetWorthWorkbooks } from './netWorthInputs';

export function calculateAccountSummaryValuation(
  workbooks: NetWorthWorkbooks,
  quotes: Parameters<typeof buildNetWorthInputs>[1],
  date: string,
) {
  return CalculationEngine.valuation.calculateNetWorth(buildNetWorthInputs(workbooks, quotes), { date });
}
