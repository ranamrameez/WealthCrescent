import { createEmptyWorkbook } from '../../store/defaultWorkbook';
import { createEmptyPSXWorkbook } from '../../store/defaultPsxWorkbook';
import { createEmptyBankWorkbook } from '../../store/defaultBankWorkbook';
import { createEmptyCreditCardWorkbook } from '../../store/defaultCreditCardWorkbook';
import { createEmptyCashWorkbook } from '../../store/defaultCashWorkbook';
import { createEmptyEMIWorkbook } from '../../store/defaultEmiWorkbook';
import { createEmptyFundsWorkbook } from '../../store/defaultFundsWorkbook';
import { createEmptyPersonalLoansWorkbook } from '../../store/defaultPersonalLoansWorkbook';
import { createEmptyRentalsWorkbook } from '../../store/defaultRentalsWorkbook';
import { createEmptySubscriptionsWorkbook } from '../../store/defaultSubscriptionsWorkbook';
import { createEmptyPlannedBankWorkbook } from '../../store/defaultPlannedBankWorkbook';
import { createEmptyPlannedCashWorkbook } from '../../store/defaultPlannedCashWorkbook';
import { createEmptyPlannedCreditCardWorkbook } from '../../store/defaultPlannedCreditCardWorkbook';
import { createEmptyPlannedRentalsWorkbook } from '../../store/defaultPlannedRentalsWorkbook';
import { createEmptyInterEntityWorkbook } from '../../store/defaultInterEntityWorkbook';
import { createEmptyNetWorthSnapshotsWorkbook } from '../../store/defaultNetWorthSnapshotsWorkbook';
import { createEmptyCategoriesWorkbook } from '../../store/defaultCategoriesWorkbook';
import { createEmptyCategoryGroupsWorkbook } from '../../store/defaultCategoryGroupsWorkbook';
export const CLOUD_PATH_SUFFIX = {
  qse: 'workbook', psx: 'psx', bank: 'bank', creditCards: 'creditCards', cash: 'cash', emiLoans: 'emiLoans',
  funds: 'funds', personalLoans: 'personalLoans', rentals: 'rentals', subscriptions: 'subscriptions',
  plannedBank: 'plannedBank', plannedCash: 'plannedCash', plannedCreditCard: 'plannedCreditCard',
  plannedRentals: 'plannedRentals',
  interEntityTransfers: 'interEntityTransfers', netWorthSnapshots: 'netWorthSnapshots',
  categories: 'categories', categoryGroups: 'categoryGroups',
} as const;
export type WorkbookModuleKey = keyof typeof CLOUD_PATH_SUFFIX;
export const CREATE_EMPTY = {
  qse: createEmptyWorkbook, psx: createEmptyPSXWorkbook, bank: createEmptyBankWorkbook,
  creditCards: createEmptyCreditCardWorkbook,
  cash: createEmptyCashWorkbook, emiLoans: createEmptyEMIWorkbook, funds: createEmptyFundsWorkbook,
  personalLoans: createEmptyPersonalLoansWorkbook, rentals: createEmptyRentalsWorkbook,
  subscriptions: createEmptySubscriptionsWorkbook, plannedBank: createEmptyPlannedBankWorkbook,
  plannedCash: createEmptyPlannedCashWorkbook, plannedCreditCard: createEmptyPlannedCreditCardWorkbook,
  plannedRentals: createEmptyPlannedRentalsWorkbook,
  interEntityTransfers: createEmptyInterEntityWorkbook, netWorthSnapshots: createEmptyNetWorthSnapshotsWorkbook,
  categories: createEmptyCategoriesWorkbook, categoryGroups: createEmptyCategoryGroupsWorkbook,
} as const satisfies Record<WorkbookModuleKey, () => unknown>;


/** Read-only legacy device keys retained only for the explicit recovery export.
 * These are not a supported persistence target and must be removed after the
 * owner has verified the recovery file and cloud migration. */
export const LEGACY_LOCAL_STORAGE_KEYS = {
  qse: 'WealthCrescent_qse_workbook_v1',
  psx: 'WealthCrescent_psx_workbook_v1',
  bank: 'WealthCrescent_bank_workbook_v1',
  creditCards: 'WealthCrescent_credit_card_workbook_v1',
  cash: 'WealthCrescent_cash_workbook_v1',
  emiLoans: 'WealthCrescent_emi_workbook_v1',
  funds: 'WealthCrescent_funds_workbook_v1',
  personalLoans: 'WealthCrescent_personal_loans_workbook_v1',
  rentals: 'WealthCrescent_rentals_workbook_v1',
  subscriptions: 'WealthCrescent_subscriptions_workbook_v1',
  plannedBank: 'WealthCrescent_planned_bank_v1',
  plannedCash: 'WealthCrescent_planned_cash_v1',
  plannedCreditCard: 'WealthCrescent_planned_credit_card_v1',
  plannedRentals: 'WealthCrescent_planned_rentals_v1',
  interEntityTransfers: 'WealthCrescent_inter_entity_transfers_v1',
  netWorthSnapshots: 'WealthCrescent_net_worth_snapshots_v1',
  categories: 'WealthCrescent_categories_v1',
  categoryGroups: 'WealthCrescent_category_groups_v1',
} as const satisfies Record<WorkbookModuleKey, string>;

/** Non-workbook app-owned keys included in the device recovery archive. */
export const LEGACY_LOCAL_PREFERENCE_KEYS = {
  fxRates: 'WealthCrescent_fx_rates_v1',
  appearance: 'WealthCrescent_appearance_v1',
  enabledCurrencies: 'WealthCrescent_enabled_currencies_v1',
  currencyOnboardingSeen: 'WealthCrescent_currency_onboarding_seen_v1',
  termsAccepted: 'WealthCrescent_terms_accepted_v1',
  partialTradeAlertDismissals: 'WealthCrescent_partial_trade_alert_dismissals_v1',
  subscriptionAlertDismissals: 'WealthCrescent_subscription_alert_dismissals_v1',
} as const;

export const APP_DATA_MODULE_LABELS = {
  qse: 'QSE stocks', psx: 'PSX stocks', bank: 'Banking', creditCards: 'Credit Cards', cash: 'Cash', emiLoans: 'EMI/Loans',
  funds: 'Funds', personalLoans: 'Personal Loans', rentals: 'Rentals', subscriptions: 'Subscriptions',
  plannedBank: 'Bank Planning', plannedCash: 'Cash Planning', plannedCreditCard: 'Credit Card Planning',
  plannedRentals: 'Rentals Planning', interEntityTransfers: 'Transfers', netWorthSnapshots: 'Net Worth history',
  categories: 'Categories', categoryGroups: 'Category groups',
} as const satisfies Record<WorkbookModuleKey, string>;
