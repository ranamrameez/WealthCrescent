import { normalizeBankWorkbook } from '../../lib/bankWorkbookNormalization';
import { CalculationEngine } from '../../lib/calc/CalculationEngine';
import { normalizePersonalLoansWorkbook } from '../../lib/personalLoansWorkbookNormalization';
import { hydrateCashWorkbook } from '../../lib/persistence/cashWorkbookHydration';
import { hydrateEmiWorkbook } from '../../lib/persistence/emiWorkbookHydration';
import { hydrateCreditCardWorkbook } from '../../store/defaultCreditCardWorkbook';
import { hydrateInvestmentWorkbooks } from './hydrateInvestmentWorkbooks';
import { buildNetWorthInputs, type NetWorthWorkbooks } from './netWorthInputs';

type AccountSummarySnapshots = Parameters<typeof hydrateInvestmentWorkbooks>[0] & {
  cash: Parameters<typeof hydrateCashWorkbook>[0];
  bank: Parameters<typeof normalizeBankWorkbook>[0];
  creditCards: (Partial<NetWorthWorkbooks['creditCards']> & { _updated?: string }) | null;
  personalLoans: Parameters<typeof normalizePersonalLoansWorkbook>[0];
  emiLoans: Parameters<typeof hydrateEmiWorkbook>[0];
};

/** Convert the fixed server snapshot keys to the dashboard calculator's inputs. */
export function hydrateAccountSummaryWorkbooks(snapshots: AccountSummarySnapshots): NetWorthWorkbooks {
  const { _updated, ...creditCards } = snapshots.creditCards ?? {};
  return {
    ...hydrateInvestmentWorkbooks(snapshots),
    cash: hydrateCashWorkbook(snapshots.cash),
    bank: normalizeBankWorkbook(snapshots.bank),
    creditCards: hydrateCreditCardWorkbook(creditCards),
    personalLoans: normalizePersonalLoansWorkbook(snapshots.personalLoans),
    emiLoans: hydrateEmiWorkbook(snapshots.emiLoans),
  };
}

export function calculateAccountSummaryValuation(
  workbooks: NetWorthWorkbooks,
  quotes: Parameters<typeof buildNetWorthInputs>[1],
  date: string,
) {
  return CalculationEngine.valuation.calculateNetWorth(buildNetWorthInputs(workbooks, quotes), { date });
}

export { readQseQuotePoints } from '../../lib/stockData/qsePrices';
export { readPsxQuotePoints } from '../../../../functions/psxQuoteInputs.mjs';
