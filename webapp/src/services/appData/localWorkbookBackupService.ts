import { useWorkbookStore } from '../../store/workbookStore';
import { usePSXWorkbookStore } from '../../store/psxWorkbookStore';
import { useBankWorkbookStore } from '../../store/bankWorkbookStore';
import { useCreditCardWorkbookStore } from '../../store/creditCardWorkbookStore';
import { useCashWorkbookStore } from '../../store/cashWorkbookStore';
import { useEMIWorkbookStore } from '../../store/emiWorkbookStore';
import { useFundsWorkbookStore } from '../../store/fundsWorkbookStore';
import { usePersonalLoansWorkbookStore } from '../../store/personalLoansWorkbookStore';
import { useRentalsWorkbookStore } from '../../store/rentalsWorkbookStore';
import { useSubscriptionsWorkbookStore } from '../../store/subscriptionsWorkbookStore';
import { usePlannedBankWorkbookStore } from '../../store/plannedBankWorkbookStore';
import { usePlannedCashWorkbookStore } from '../../store/plannedCashWorkbookStore';
import { usePlannedCreditCardWorkbookStore } from '../../store/plannedCreditCardWorkbookStore';
import { usePlannedRentalsWorkbookStore } from '../../store/plannedRentalsWorkbookStore';
import { useInterEntityTransfersStore } from '../../store/interEntityTransfersStore';
import { useNetWorthSnapshotsWorkbookStore } from '../../store/netWorthSnapshotsWorkbookStore';
import { useCategoryStore } from '../../store/categoryStore';
import { useCategoryGroupStore } from '../../store/categoryGroupStore';
import { LEGACY_LOCAL_PREFERENCE_KEYS, LEGACY_LOCAL_STORAGE_KEYS, type WorkbookModuleKey } from './workbookRegistry';

/** Explicit device recovery export. It must not claim to contain cloud execution history. */
export function exportLocalWorkbookBackup(): Record<string, unknown> {
  const workbooks = {
    qse: useWorkbookStore.getState().workbook, psx: usePSXWorkbookStore.getState().workbook,
    bank: useBankWorkbookStore.getState().workbook, creditCards: useCreditCardWorkbookStore.getState().workbook,
    cash: useCashWorkbookStore.getState().workbook, emiLoans: useEMIWorkbookStore.getState().workbook,
    funds: useFundsWorkbookStore.getState().workbook, personalLoans: usePersonalLoansWorkbookStore.getState().workbook,
    rentals: useRentalsWorkbookStore.getState().workbook, subscriptions: useSubscriptionsWorkbookStore.getState().workbook,
    plannedBank: usePlannedBankWorkbookStore.getState().workbook, plannedCash: usePlannedCashWorkbookStore.getState().workbook,
    plannedCreditCard: usePlannedCreditCardWorkbookStore.getState().workbook, plannedRentals: usePlannedRentalsWorkbookStore.getState().workbook,
    interEntityTransfers: useInterEntityTransfersStore.getState().workbook, netWorthSnapshots: useNetWorthSnapshotsWorkbookStore.getState().workbook,
    categories: useCategoryStore.getState().workbook, categoryGroups: useCategoryGroupStore.getState().workbook,
  } satisfies Record<WorkbookModuleKey, unknown>;

  // Capture the previous app version's persisted snapshots separately from
  // the live in-memory stores. Auth/cloud initialization may already have
  // replaced in-memory state with the active account's data; this explicit
  // recovery export must still preserve legacy device-only records for review.
  const legacyLocalStorage: Partial<Record<WorkbookModuleKey, unknown>> = {};
  for (const [module, key] of Object.entries(LEGACY_LOCAL_STORAGE_KEYS) as [WorkbookModuleKey, string][]) {
    let raw: string | null;
    try { raw = localStorage.getItem(key); }
    catch { throw new Error(`Could not read legacy device data for ${module}. Allow browser storage access and retry the recovery export.`); }
    if (raw === null) continue;
    try { legacyLocalStorage[module] = JSON.parse(raw); }
    catch { throw new Error(`Legacy device data for ${module} is invalid JSON. Do not clear browser storage; preserve it for manual recovery.`); }
  }

  const legacyLocalPreferences: Record<string, unknown> = {};
  // The embedded Trade Journal previously proxied its own localStorage keys
  // through the parent page. Preserve those values in the explicit recovery
  // archive; they are never read into the live app or auto-uploaded.
  const legacyTradeJournal: Record<string, string> = {};
  const tradeJournalPrefix = 'WealthCrescent.tradeJournal.';
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(tradeJournalPrefix)) continue;
      const value = localStorage.getItem(key);
      if (value !== null) legacyTradeJournal[key.slice(tradeJournalPrefix.length)] = value;
    }
  } catch {
    throw new Error('Could not read the legacy Trade Journal device data. Allow browser storage access and retry the recovery export.');
  }
  if (Object.keys(legacyTradeJournal).length) legacyLocalPreferences.tradeJournal = legacyTradeJournal;

  for (const [name, key] of Object.entries(LEGACY_LOCAL_PREFERENCE_KEYS)) {
    let raw: string | null;
    try { raw = localStorage.getItem(key); }
    catch { throw new Error(`Could not read legacy device preference ${name}. Allow browser storage access and retry the recovery export.`); }
    if (raw === null) continue;
    try { legacyLocalPreferences[name] = JSON.parse(raw); }
    catch { legacyLocalPreferences[name] = raw; }
  }

  // Preserve old dynamic preference/review keys that predate the registry.
  // They are included only in this explicit recovery archive and are never
  // hydrated into the current account or uploaded automatically.
  const workbookKeys = new Set(Object.values(LEGACY_LOCAL_STORAGE_KEYS));
  const preferenceKeys = new Set(Object.values(LEGACY_LOCAL_PREFERENCE_KEYS));
  const legacyDynamicPrefixes = [
    'WealthCrescent_', 'qse-market-favourites:', 'psx-market-favourites:',
    'wc:suggested-links:', 'wc:statement-reconciliation:',
  ];
  const additionalLegacyKeys: Record<string, unknown> = {};
  try {
    for (const key of Object.keys(localStorage)) {
      if (workbookKeys.has(key as never) || preferenceKeys.has(key as never) ||
          key.startsWith(tradeJournalPrefix) ||
          key === 'WealthCrescent_email_for_link' ||
          key === 'WealthCrescent_google_redirect_pending' ||
          !legacyDynamicPrefixes.some(prefix => key.startsWith(prefix))) continue;
      const raw = localStorage.getItem(key);
      if (raw === null) continue;
      try { additionalLegacyKeys[key] = JSON.parse(raw); }
      catch { additionalLegacyKeys[key] = raw; }
    }
  } catch {
    throw new Error('Could not read legacy dynamic device preferences. Allow browser storage access and retry the recovery export.');
  }
  if (Object.keys(additionalLegacyKeys).length) legacyLocalPreferences.additionalKeys = additionalLegacyKeys;

  return JSON.parse(JSON.stringify({
    ...workbooks,
    _legacyLocalStorage: legacyLocalStorage,
    _legacyLocalPreferences: legacyLocalPreferences,
    _backup: { version: 2, scope: 'local-workbooks', createdAt: new Date().toISOString(), includesLegacyDeviceSnapshots: true, includesLegacyDevicePreferences: true, includesDynamicDevicePreferences: true },
  }));
}

/** Clears only legacy app-owned browser data after an explicitly confirmed cloud reset.
 * Firebase SDK authentication persistence is intentionally not touched. */
export async function clearLegacyDeviceStorage(): Promise<void> {
  try {
    const prefixes = [
      'WealthCrescent_', 'WealthCrescent.tradeJournal.',
      'qse-market-favourites:', 'psx-market-favourites:',
      'wc:suggested-links:', 'wc:statement-reconciliation:', 'psx-api:',
    ];
    const exactSessionKeys = new Set(['qse-alerts-shown', 'psx-alerts-shown']);
    for (const key of Object.values(LEGACY_LOCAL_STORAGE_KEYS)) localStorage.removeItem(key);
    for (const key of Object.values(LEGACY_LOCAL_PREFERENCE_KEYS)) localStorage.removeItem(key);
    for (const key of Object.keys(localStorage)) {
      if (prefixes.some(prefix => key.startsWith(prefix))) localStorage.removeItem(key);
    }
    // GitHub Pages project sites share an origin. Clear only this app's
    // namespaced session keys; never erase unrelated projects' session data.
    for (const key of Object.keys(sessionStorage)) {
      if (exactSessionKeys.has(key) || prefixes.some(prefix => key.startsWith(prefix))) sessionStorage.removeItem(key);
    }
  } catch {
    throw new Error('Could not clear legacy browser financial data. Allow browser storage access and retry cleanup.');
  }
  if (typeof indexedDB === 'undefined') return;
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase('wealthcrescent-finance');
    request.onsuccess = () => resolve();
    request.onerror = () => reject(new Error('Could not delete the legacy browser finance database.'));
    request.onblocked = () => reject(new Error('The legacy finance database is still open in another tab. Close other WealthCrescent tabs and retry cleanup.'));
  });
}
