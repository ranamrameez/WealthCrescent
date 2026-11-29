import type { BrokerProfile, BrokerPortfolioData, PricePoint, QSESettings, Workbook } from '../../types/workbook';
import type { PSXWorkbook } from '../../types/psxWorkbook';
import type { CashWorkbook } from '../../types/cashWorkbook';
import type { BankWorkbook } from '../../types/bankWorkbook';
import type { CreditCardWorkbook } from '../../types/creditCard';
import type { PersonalLoansWorkbook } from '../../types/personalLoansWorkbook';
import type { EMIWorkbook } from '../../types/emiWorkbook';
import type { FundsWorkbook } from '../../types/fundsWorkbook';
import type { NetWorthValuationInputs } from '../../lib/calc/netWorthValuation';
import { applyLiveQse } from '../../lib/stockData/liveQse';
import { applyLivePsx } from '../../lib/stockData/livePsx';

export interface NetWorthWorkbooks {
  cash: CashWorkbook;
  bank: BankWorkbook;
  creditCards: CreditCardWorkbook;
  personalLoans: PersonalLoansWorkbook;
  emiLoans: EMIWorkbook;
  funds: FundsWorkbook;
  qse: Workbook;
  psx: PSXWorkbook;
}

function brokerLedgers<T extends QSESettings>(workbook: { settings: T; brokerProfiles?: BrokerProfile<T>[]; activeBrokerId?: string; transactions: BrokerPortfolioData['transactions']; transfers: BrokerPortfolioData['transfers']; adjustments: BrokerPortfolioData['adjustments']; dividends?: BrokerPortfolioData['dividends'] }) {
  if (!workbook.brokerProfiles?.length) return undefined;
  return workbook.brokerProfiles.map(profile => {
    const active = profile.id === workbook.activeBrokerId;
    const data = active ? workbook : profile.data;
    return { settings: active ? workbook.settings : profile.settings,
      transactions: data?.transactions ?? [], transfers: data?.transfers ?? [], adjustments: data?.adjustments ?? [], dividends: data?.dividends ?? [] };
  });
}

export function buildNetWorthInputs(
  { cash, bank, creditCards: cards, personalLoans, emiLoans, funds, qse: qseWorkbook, psx: psxWorkbook }: NetWorthWorkbooks,
  quotes: { qse: Record<string, PricePoint[]>; psx: Record<string, PricePoint[]> },
): NetWorthValuationInputs {
  const qse = applyLiveQse(qseWorkbook, quotes.qse);
  const psx = applyLivePsx(psxWorkbook, quotes.psx);
  return {
    qseBrokers: brokerLedgers(qse), psxBrokers: brokerLedgers(psx),
    cashEntries: cash.entries, cashSettings: cash.settings,
    bankAccounts: bank.settings.accounts, bankTransactions: bank.transactions,
    creditCards: cards.cards, creditCardTransactions: cards.transactions,
    personalLoans: personalLoans.loans, personalLoanRepayments: personalLoans.repayments,
    emiLoans: emiLoans.entries,
    emiRepayments: emiLoans.repayments,
    fundsFunds: funds.funds, fundsTransactions: funds.transactions, fundsTransfers: funds.transfers,
    fundsDefaultCurrency: funds.settings.legacyTransferCurrency ?? funds.settings.defaultCurrency,
    fundsIncludeCashInNetWorth: funds.settings.includeCashInNetWorth === true,
    fundsMarketPrices: funds.marketPrices, fundsPriceHistory: funds.priceHistory,
    qseTransactions: qse.transactions, qseTransfers: qse.transfers, qseAdjustments: qse.adjustments,
    qseDividends: qse.dividends, qseSettings: qse.settings, qsePriceHistory: qse.priceHistory, qseMarketPrices: qse.marketPrices,
    psxTransactions: psx.transactions, psxTransfers: psx.transfers, psxAdjustments: psx.adjustments,
    psxDividends: psx.dividends, psxSettings: psx.settings, psxPriceHistory: psx.priceHistory, psxMarketPrices: psx.marketPrices,
  };
}
