import { useEffect, useRef } from 'react';
import { SuggestedLinksPage, SuggestedLinksProvider } from './features/organize/SuggestedLinks';
import { CategoriesPage } from './features/categories/CategoriesPage';
import { DataManagementPage } from './features/organize/pages/DataManagementPage';
import { RecordSearchPage } from './features/search/RecordSearchPage';
import { TradeJournalPage as QseTradeJournalPage } from './features/qse/pages/TradeJournalPage';
import { TradeJournalPage as PsxTradeJournalPage } from './features/psx/pages/TradeJournalPage';
import { ProfilerPage } from './features/psx/pages/ProfilerPage';
import { TradingToolPage } from './features/stocks/pages/TradingToolPage';
import { MarketPricesPage } from './features/qse/pages/MarketPricesPage';
import { HashRouter, Navigate, Route } from 'react-router-dom';
import { PageContent } from './components/PageContent';
import { LoadingSurface } from './components/LoadingSurface';
import { AppShell } from './components/AppShell';
import { CalculatorLauncher } from './components/CalculatorLauncher';
import { ConfirmDialogHost } from './components/ConfirmDialog';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Notice } from './components/Notice';
import { LinkedEditChoiceDialogHost } from './components/LinkedEditChoiceDialog';
import { PSXTickerDatalist } from './components/PSXTickerDatalist';
import { SignInModalHost } from './components/SignInModal';
import { SubscriptionAlertsPopup } from './components/SubscriptionAlertsPopup';
import { PartialTradeAlertsPopup } from './components/PartialTradeAlertsPopup';
import { TermsGateModal } from './components/TermsGateModal';
import { CurrencyOnboardingModal } from './components/CurrencyOnboardingModal';
import { TickerDatalist } from './components/TickerDatalist';
import { Toast, toast } from './components/Toast';
import { useFirebaseSync } from './lib/firebase/useFirebaseSync';
import { usePSXFirebaseSync } from './lib/firebase/usePSXFirebaseSync';
import { useCategoryFirebaseSync } from './lib/firebase/useCategoryFirebaseSync';
import { useCategoryGroupFirebaseSync } from './lib/firebase/useCategoryGroupFirebaseSync';
import { useSyncCurrencyPreference } from './lib/firebase/useSyncCurrencyPreference';
import { useSyncTermsConsent } from './lib/firebase/useSyncTermsConsent';
import { useNativeBridgeSync } from './lib/nativeBridge';
import { useAppearanceStore } from './store/appearanceStore';
import { AnalyticsPage } from './features/qse/pages/AnalyticsPage';
import { DashboardPage } from './features/qse/pages/DashboardPage';
import { PortfolioPage } from './features/qse/pages/PortfolioPage';
import { TransactionsPage } from './features/qse/pages/TransactionsPage';
import { WatchlistPage } from './features/qse/pages/WatchlistPage';
import { StockPage } from './features/qse/pages/StockPage';
import { SettingsPage } from './features/qse/pages/SettingsPage';
import { RiskAnalysisPage } from './features/qse/pages/RiskAnalysisPage';
import { TradeStrategyPage } from './features/qse/pages/TradeStrategyPage';
import { AnalyticsPage as PSXAnalyticsPage } from './features/psx/pages/AnalyticsPage';
import { DashboardPage as PSXDashboardPage } from './features/psx/pages/DashboardPage';
import { PortfolioPage as PSXPortfolioPage } from './features/psx/pages/PortfolioPage';
import { TransactionsPage as PSXTransactionsPage } from './features/psx/pages/TransactionsPage';
import { WatchlistPage as PSXWatchlistPage } from './features/psx/pages/WatchlistPage';
import { StockPage as PSXStockPage } from './features/psx/pages/StockPage';
import { SettingsPage as PSXSettingsPage } from './features/psx/pages/SettingsPage';
import { TradeStrategyPage as PSXTradeStrategyPage } from './features/psx/pages/TradeStrategyPage';
import { MarketPricesPage as PSXMarketPricesPage } from './features/psx/pages/MarketPricesPage';
import { RiskAnalysisPage as PSXRiskAnalysisPage } from './features/psx/pages/RiskAnalysisPage';
import { CashCurrencyPage, CashPage } from './features/cash/pages/CashPage';
import { useCashFirebaseSync } from './lib/firebase/useCashFirebaseSync';
import { usePlannedCashFirebaseSync } from './lib/firebase/usePlannedCashFirebaseSync';
import { PersonalLoansPage } from './features/personalLoans/pages/PersonalLoansPage';
import { usePersonalLoansFirebaseSync } from './lib/firebase/usePersonalLoansFirebaseSync';
import { BankPage, AccountDetailPage, BankDetailPage } from './features/bank/pages/BankPage';
import { CreditCardDetailPage } from './features/bank/pages/CreditCardsSection';
import { useBankFirebaseSync } from './lib/firebase/useBankFirebaseSync';
import { usePlannedBankFirebaseSync } from './lib/firebase/usePlannedBankFirebaseSync';
import { useCreditCardFirebaseSync } from './lib/firebase/useCreditCardFirebaseSync';
import { usePlannedCreditCardFirebaseSync } from './lib/firebase/usePlannedCreditCardFirebaseSync';
import { EMIPage } from './features/emi/pages/EMIPage';
import { useEMIFirebaseSync } from './lib/firebase/useEMIFirebaseSync';
import { FundsPage } from './features/funds/pages/FundsPage';
import { useFundsFirebaseSync } from './lib/firebase/useFundsFirebaseSync';
import { RentalsPage } from './features/rentals/pages/RentalsPage';
import { useRentalsFirebaseSync } from './lib/firebase/useRentalsFirebaseSync';
import { usePlannedRentalsFirebaseSync } from './lib/firebase/usePlannedRentalsFirebaseSync';
import { SubscriptionsPage } from './features/subscriptions/pages/SubscriptionsPage';
import { useSubscriptionsFirebaseSync } from './lib/firebase/useSubscriptionsFirebaseSync';
import { PlanningPage } from './features/planning/pages/PlanningPage';
import { useInterEntityTransfersFirebaseSync } from './lib/firebase/useInterEntityTransfersFirebaseSync';
import { useNetWorthSnapshotsFirebaseSync } from './lib/firebase/useNetWorthSnapshotsFirebaseSync';
import { LegalPage } from './pages/LegalPage';
import { NetWorthPage } from './features/netWorth/pages/NetWorthPage';
import { AppDataPage } from './features/appData/pages/AppDataPage';
import { AccountPage } from './features/account/pages/AccountPage';
import { BrokersPage } from './features/stocks/pages/BrokersPage';

function useApplyAppearance() {
  const appearance = useAppearanceStore((s) => s.appearance);

  // Applied directly during render (not in a useEffect): chart-bearing
  // children mount and read these CSS variables via their own effects,
  // which run *before* a useEffect in this parent would — a real bug
  // where charts picked up the theme-less :root default colors (the dark
  // palette) on first paint regardless of the user's actual theme,
  // producing near-black datalabel boxes on a light theme. Setting the
  // attributes synchronously here guarantees they're correct before any
  // child ever paints.
  const root = document.documentElement;
  root.setAttribute('data-theme', appearance.theme);
  root.setAttribute('data-font', appearance.font);
  root.setAttribute('data-fontsize', appearance.fontSize);
  root.setAttribute('data-color', appearance.colorTheme);
  root.setAttribute('data-density', appearance.density || 'comfortable');
}

// Browsing, calculators, and (later) read-only features like news/analysis
// don't require an account — only saving/editing data does, prompted via
// the SignInModal popup at the point of that action (see requireSignIn()).
// There is deliberately no "continue without an account" local-only mode
// any more: that ambiguous state (data existing before it's tied to any
// account) is what led to a real data-loss incident — see
// feedback_cloud_sync_safety memory.
function App() {
  useApplyAppearance();
  const { user, authResolved, status, cloudEmpty, cloudReady, uploadLocalToCloud, workbookOwner: qseOwner } = useFirebaseSync();
  // Same account, separate cloud path — see usePSXFirebaseSync. Both syncs
  // run all the time (not just while their routes are active) so a PSX
  // trade logged, say, right before switching to QSE has already started
  // pushing before the component unmounts.
  const psxSync = usePSXFirebaseSync();
  const cashSync = useCashFirebaseSync();
  const plannedCashSync = usePlannedCashFirebaseSync();
  const personalLoansSync = usePersonalLoansFirebaseSync();
  const bankSync = useBankFirebaseSync();
  const plannedBankSync = usePlannedBankFirebaseSync();
  const creditCardSync = useCreditCardFirebaseSync();
  const plannedCreditCardSync = usePlannedCreditCardFirebaseSync();
  const emiSync = useEMIFirebaseSync();
  const fundsSync = useFundsFirebaseSync();
  const rentalsSync = useRentalsFirebaseSync();
  // Rentals' Planning feature (README item 38) has no dedicated tab/status
  // UI yet, unlike Cash/Bank's — projected rent plans are regenerate-safe
  // speculative data, not irreplaceable history, so skipping the manual
  // "upload local to cloud" affordance for cloudEmpty is an accepted v1
  // simplification. Still run the sync itself so plans persist/pull.
  const plannedRentalsSync = usePlannedRentalsFirebaseSync();
  const transfersSync = useInterEntityTransfersFirebaseSync();
  const subscriptionsSync = useSubscriptionsFirebaseSync();
  const netWorthSnapshotsSync = useNetWorthSnapshotsFirebaseSync();
  // Shared Category registry (Cash/Bank/Rentals' categoryID FK target) —
  // no dedicated page/status UI of its own yet, same "still run the sync,
  // skip the manual upload-if-empty affordance" treatment as Rentals'
  // Planning feature just above.
  const categorySync = useCategoryFirebaseSync();
  // Category groups (the "bird's-eye view" — README Pending item 5) — same
  // no-dedicated-status-UI treatment as the Category registry itself.
  const categoryGroupSync = useCategoryGroupFirebaseSync();
  // User-reported (2026-09-14): "the app asks the user on every new device,
  // which is wrong" — mirrors the enabled-currencies/onboarding-seen
  // preference into the account's real cloud profile so it follows the
  // account, not the browser. See that hook's own doc comment.
  const currencyPreferenceState = useSyncCurrencyPreference(user);
  useSyncTermsConsent(user, authResolved);
  const currencyPreferencesReady = currencyPreferenceState.ready;
  // Keeps the native Android app's SMS-detection feature in sync with which Bank accounts
  // have an smsSenderId/smsSenderNumber configured — see lib/nativeBridge.ts. A no-op outside
  // the Android app's own WebView (window.AndroidBridge never exists in a normal browser).
  useNativeBridgeSync();
  const searchWorkbookOwners = {
    qse: qseOwner, psx: psxSync.workbookOwner, cash: cashSync.workbookOwner,
    bank: bankSync.workbookOwner, cards: creditCardSync.workbookOwner, rentals: rentalsSync.workbookOwner,
    funds: fundsSync.workbookOwner, emi: emiSync.workbookOwner, loans: personalLoansSync.workbookOwner,
    subscriptions: subscriptionsSync.workbookOwner, cashPlans: plannedCashSync.workbookOwner,
    bankPlans: plannedBankSync.workbookOwner, cardPlans: plannedCreditCardSync.workbookOwner,
    rentalPlans: plannedRentalsSync.workbookOwner, transfers: transfersSync.workbookOwner,
    snapshots: netWorthSnapshotsSync.workbookOwner,
  };

  // README Pending item 76: one worst-of-N sync-status indicator in the
  // Sidebar instead of each module's own status buried in its own
  // "Account" section — see SyncStatusIndicator.tsx for the full design
  // reasoning. Deliberately excludes the "planned" secondary stores
  // (plannedCashSync/plannedBankSync/plannedRentalsSync) — same "not
  // irreplaceable primary data" reasoning already applied to their own
  // upload-local-to-cloud affordance elsewhere in this file.
  const syncStatuses = [
    { name: 'QSE', status },
    { name: 'PSX', status: psxSync.status },
    { name: 'Cash', status: cashSync.status },
    { name: 'Personal Loans', status: personalLoansSync.status },
    { name: 'Banking', status: bankSync.status },
    { name: 'Credit Cards', status: creditCardSync.status },
    { name: 'EMI / Loans', status: emiSync.status },
    { name: 'Funds', status: fundsSync.status },
    { name: 'Rentals', status: rentalsSync.status },
    { name: 'Transfers', status: transfersSync.status },
    { name: 'Subscriptions', status: subscriptionsSync.status },
    { name: 'Net Worth Snapshots', status: netWorthSnapshotsSync.status },
    { name: 'Categories', status: categorySync.status },
    { name: 'Category groups', status: categoryGroupSync.status },
    { name: 'Cash planning', status: plannedCashSync.status },
    { name: 'Bank planning', status: plannedBankSync.status },
    { name: 'Credit card planning', status: plannedCreditCardSync.status },
    { name: 'Rentals planning', status: plannedRentalsSync.status },
  ];

  // Account-owned pages remain hidden until every module has either loaded
  // this UID's cloud snapshot or received an explicit empty-cloud snapshot.
  // A stale local workbook is never a substitute for an unresolved cloud read.
  const cloudStatesReady = [
    cloudReady,
    psxSync.cloudReady,
    cashSync.cloudReady,
    personalLoansSync.cloudReady,
    bankSync.cloudReady,
    creditCardSync.cloudReady,
    emiSync.cloudReady,
    fundsSync.cloudReady,
    rentalsSync.cloudReady,
    transfersSync.cloudReady,
    subscriptionsSync.cloudReady,
    netWorthSnapshotsSync.cloudReady,
    categorySync.cloudReady,
    categoryGroupSync.cloudReady,
    plannedCashSync.cloudReady,
    plannedBankSync.cloudReady,
    plannedCreditCardSync.cloudReady,
    plannedRentalsSync.cloudReady,
  ];
  const accountDataReady = !user || cloudStatesReady.every(Boolean);
  const failedCloudModule = user ? syncStatuses.find(item => /sync error|unavailable|failed/i.test(item.status)) : undefined;

  // Keep the normal app shell visible while cloud snapshots are loading, but
  // cover all account pages with the existing skeleton surface until every
  // UID-owned workbook is confirmed. The module-by-module detail stays out of
  // the start page; one concise toast reports the wait or a failed module.
  const activeUid = user?.uid;
  const failedCloudModuleName = failedCloudModule?.name;
  const startupToastState = useRef<{ uid: string; kind: 'loading' | 'failed' } | null>(null);
  useEffect(() => {
    if (!authResolved || !activeUid || accountDataReady) {
      startupToastState.current = null;
      return;
    }
    const kind = failedCloudModuleName ? 'failed' : 'loading';
    if (startupToastState.current?.uid === activeUid && startupToastState.current.kind === kind) return;
    startupToastState.current = { uid: activeUid, kind };
    toast(failedCloudModuleName
      ? `${failedCloudModuleName} sync issue. Your financial data remains hidden.`
      : 'Syncing your account data securely…');
  }, [authResolved, activeUid, accountDataReady, failedCloudModuleName]);

  return (
    <ErrorBoundary>
      <TermsGateModal />
      <CurrencyOnboardingModal user={user} preferencesReady={currencyPreferencesReady} hasSavedCurrencySelection={currencyPreferenceState.hasSavedCurrencySelection} accountDataReady={accountDataReady} />
      <ConfirmDialogHost />
      <LinkedEditChoiceDialogHost />
      <SignInModalHost />
      <HashRouter useTransitions={false}>
        <div className="app-notification-stack"><Toast /></div>
        {!authResolved ? (
          <AppShell user={null} showPageFab={false}>
            <LoadingSurface className="page-loading-surface" pending>
              <div style={{ minHeight: 'calc(100dvh - 120px)' }} />
            </LoadingSurface>
          </AppShell>
        ) : user && !accountDataReady ? (
          failedCloudModule ? (
            <AppShell user={user} showPageFab={false}>
              <div className="standard-page">
                <Notice tone="warning" dismissible={false}><span role="alert">{failedCloudModule.name}: {failedCloudModule.status}. Financial data remains hidden. You can still export a local recovery file below before retrying cloud access.</span></Notice>
                <AppDataPage />
              </div>
            </AppShell>
          ) : (
            <AppShell user={user} showPageFab={false}>
              <LoadingSurface className="page-loading-surface" pending>
                <div style={{ minHeight: 'calc(100dvh - 120px)' }} />
              </LoadingSurface>
            </AppShell>
          )
        ) : (
        <>
        <SuggestedLinksProvider key={user?.uid ?? 'guest'} owner={user?.uid} owners={{ ...searchWorkbookOwners, categories: categorySync.workbookOwner }}>
        <AppShell user={user}>
          <ErrorBoundary>
            <PageContent>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/search" element={<RecordSearchPage owner={user?.uid} workbookOwners={searchWorkbookOwners} />} />
              <Route path="/organize/suggested-links" element={<SuggestedLinksPage />} />
              <Route path="/organize/data-management" element={<Navigate to="/organize/data-management/import" replace />} />
              <Route path="/organize/data-management/:action" element={<DataManagementPage />} />
              <Route path="/organize/categories/:categoryId?" element={<CategoriesPage
                owner={user?.uid} categoryOwner={categorySync.workbookOwner} groupOwner={categoryGroupSync.workbookOwner} workbookOwners={searchWorkbookOwners} />} />
              <Route path="/net-worth" element={<Navigate to="/dashboard" replace />} />
              <Route path="/qse" element={<DashboardPage />} />
              <Route path="/brokers" element={<BrokersPage />} />
              <Route path="/trade-journal" element={<QseTradeJournalPage />} />
              <Route path="/trade-journal/legacy" element={<TradingToolPage tool="journal-qse" />} />
              <Route path="/portfolio" element={<PortfolioPage />} />
              <Route path="/transactions" element={<TransactionsPage />} />
              <Route path="/watchlist" element={<WatchlistPage />} />
              <Route path="/market-prices" element={<MarketPricesPage />} />
              <Route path="/stock/:ticker" element={<StockPage />} />
              <Route path="/analytics" element={<AnalyticsPage />} />
              <Route path="/risk-analysis" element={<RiskAnalysisPage />} />
              <Route path="/trade-strategy" element={<TradeStrategyPage />} />
              <Route
                path="/settings"
                element={
                  <SettingsPage
                    user={user}
                    syncStatus={status}
                    cloudEmpty={cloudEmpty}
                    uploadLocalToCloud={uploadLocalToCloud}
                  />
                }
              />
              <Route path="/psx" element={<PSXDashboardPage />} />
              <Route path="/psx/brokers" element={<BrokersPage />} />
              <Route path="/psx/trade-journal" element={<PsxTradeJournalPage />} />
              <Route path="/psx/trade-journal/legacy" element={<TradingToolPage tool="journal-psx" />} />
              <Route path="/psx/portfolio" element={<PSXPortfolioPage />} />
              <Route path="/psx/transactions" element={<PSXTransactionsPage />} />
              <Route path="/psx/watchlist" element={<PSXWatchlistPage />} />
              <Route path="/psx/market-prices" element={<PSXMarketPricesPage />} />
              <Route path="/psx/stock/:ticker" element={<PSXStockPage />} />
              <Route path="/psx/analytics" element={<PSXAnalyticsPage />} />
              <Route path="/psx/trade-planner" element={<Navigate to="/psx/trade-strategy" replace />} />
              <Route path="/psx/trade-strategy" element={<PSXTradeStrategyPage />} />
              <Route path="/psx/risk-analysis" element={<PSXRiskAnalysisPage />} />
              <Route path="/psx/profiler" element={<ProfilerPage />} />
              <Route
                path="/psx/settings"
                element={
                  <PSXSettingsPage
                    user={user}
                    syncStatus={psxSync.status}
                    cloudEmpty={psxSync.cloudEmpty}
                    uploadLocalToCloud={psxSync.uploadLocalToCloud}
                  />
                }
              />
              <Route
                path="/cash"
                element={
                  <CashPage
                    user={user}
                    syncStatus={cashSync.status}
                    cloudEmpty={cashSync.cloudEmpty}
                    uploadLocalToCloud={cashSync.uploadLocalToCloud}
                    plannedSyncStatus={plannedCashSync.status}
                    plannedCloudEmpty={plannedCashSync.cloudEmpty}
                    uploadPlannedLocalToCloud={plannedCashSync.uploadLocalToCloud}
                  />
                }
              />
              <Route path="/cash/:currency" element={<CashCurrencyPage />} />
              <Route
                path="/personal-loans"
                element={
                  <PersonalLoansPage
                    user={user}
                    syncStatus={personalLoansSync.status}
                    cloudEmpty={personalLoansSync.cloudEmpty}
                    uploadLocalToCloud={personalLoansSync.uploadLocalToCloud}
                  />
                }
              />
              <Route
                path="/bank"
                element={
                  <BankPage
                    user={user}
                    syncStatus={bankSync.status}
                    cloudEmpty={bankSync.cloudEmpty}
                    uploadLocalToCloud={bankSync.uploadLocalToCloud}
                    plannedSyncStatus={plannedBankSync.status}
                    plannedCloudEmpty={plannedBankSync.cloudEmpty}
                    uploadPlannedLocalToCloud={plannedBankSync.uploadLocalToCloud}
                    plannedCreditCardCloudEmpty={plannedCreditCardSync.cloudEmpty}
                    uploadPlannedCreditCardLocalToCloud={plannedCreditCardSync.uploadLocalToCloud}
                  />
                }
              />
              <Route path="/bank/account/:id" element={<AccountDetailPage />} />
              <Route path="/bank/bank/:id" element={<BankDetailPage />} />
              <Route path="/bank/card/:id" element={<CreditCardDetailPage />} />
              <Route
                path="/emi-loans"
                element={
                  <EMIPage
                    user={user}
                    syncStatus={emiSync.status}
                    cloudEmpty={emiSync.cloudEmpty}
                    uploadLocalToCloud={emiSync.uploadLocalToCloud}
                  />
                }
              />
              <Route
                path="/funds"
                element={
                  <FundsPage
                    user={user}
                    syncStatus={fundsSync.status}
                    cloudEmpty={fundsSync.cloudEmpty}
                    uploadLocalToCloud={fundsSync.uploadLocalToCloud}
                  />
                }
              />
              <Route
                path="/rentals"
                element={
                  <RentalsPage
                    user={user}
                    syncStatus={rentalsSync.status}
                    cloudEmpty={rentalsSync.cloudEmpty}
                    uploadLocalToCloud={rentalsSync.uploadLocalToCloud}
                  />
                }
              />
              <Route
                path="/rentals/:propertyId"
                element={
                  <RentalsPage
                    user={user}
                    syncStatus={rentalsSync.status}
                    cloudEmpty={rentalsSync.cloudEmpty}
                    uploadLocalToCloud={rentalsSync.uploadLocalToCloud}
                  />
                }
              />
              <Route
                path="/planning"
                element={
                  <PlanningPage
                    cashPlannedSyncStatus={plannedCashSync.status}
                    cashPlannedCloudEmpty={plannedCashSync.cloudEmpty}
                    uploadCashPlannedLocalToCloud={plannedCashSync.uploadLocalToCloud}
                    bankPlannedSyncStatus={plannedBankSync.status}
                    bankPlannedCloudEmpty={plannedBankSync.cloudEmpty}
                    uploadBankPlannedLocalToCloud={plannedBankSync.uploadLocalToCloud}
                  />
                }
              />
              <Route
                path="/subscriptions"
                element={
                  <SubscriptionsPage
                    user={user}
                    syncStatus={subscriptionsSync.status}
                    cloudEmpty={subscriptionsSync.cloudEmpty}
                    uploadLocalToCloud={subscriptionsSync.uploadLocalToCloud}
                  />
                }
              />
              <Route
                path="/dashboard"
                element={
                  <NetWorthPage
                    syncStatus={netWorthSnapshotsSync.status}
                    cloudEmpty={netWorthSnapshotsSync.cloudEmpty}
                    uploadLocalToCloud={netWorthSnapshotsSync.uploadLocalToCloud}
                  />
                }
              />
              <Route path="/budget" element={<Navigate to="/planning" replace />} />
              <Route path="/app-data" element={<AppDataPage />} />
              <Route path="/account" element={<AccountPage syncStatuses={syncStatuses} />} />
              <Route path="/legal" element={<LegalPage />} />
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </PageContent>
          </ErrorBoundary>
        </AppShell>
        </SuggestedLinksProvider>
        <CalculatorLauncher />
        <div className="app-notification-stack">
          <SubscriptionAlertsPopup />
          <PartialTradeAlertsPopup />
        </div>
        <TickerDatalist />
        <PSXTickerDatalist />
        </>
        )}
      </HashRouter>
    </ErrorBoundary>
  );
}

export default App;
