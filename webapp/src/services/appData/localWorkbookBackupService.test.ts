import { expect, it } from 'vitest';
import { useCashWorkbookStore } from '../../store/cashWorkbookStore';
import { exportLocalWorkbookBackup } from './localWorkbookBackupService';
import { APP_DATA_MODULE_LABELS, CLOUD_PATH_SUFFIX } from './workbookRegistry';
it('exports every registered native workbook and isolates recovery data from subsequent edits', () => {
  const original = useCashWorkbookStore.getState().workbook;
  try {
    useCashWorkbookStore.setState({ workbook: { ...original, entries: [{ id: 'unsynced', date: '2026-11-19', amount: 123.45, isDeposit: false, currencyCode: 'QAR', source: 'manual', isPending: true, planLink: { module: 'cash', planId: 'plan', occurrenceDate: '2026-11-19' } }] } });
    const backup = exportLocalWorkbookBackup();
    expect(Object.keys(backup).filter(key => key !== '_backup' && key !== '_legacyLocalStorage' && key !== '_legacyLocalPreferences').sort()).toEqual(Object.keys(CLOUD_PATH_SUFFIX).sort());
    expect(Object.keys(APP_DATA_MODULE_LABELS).sort()).toEqual(Object.keys(CLOUD_PATH_SUFFIX).sort());
    expect(backup.cash).toMatchObject({ entries: [{ id: 'unsynced', amount: 123.45, isPending: true, planLink: { planId: 'plan' } }] });
    expect(backup._backup).toMatchObject({ version: 2, scope: 'local-workbooks' });
    expect(backup).not.toHaveProperty('paymentExecutions');
    (backup.cash as { entries: { amount: number }[] }).entries[0].amount = 999;
    expect(useCashWorkbookStore.getState().workbook.entries[0].amount).toBe(123.45);
  } finally { useCashWorkbookStore.setState({ workbook: original }); }
});

it('includes legacy FX and account preference snapshots in the device recovery archive', () => {
  const key = 'WealthCrescent_fx_rates_v1';
  const legacy = { base: 'USD', rates: { USD: 1, QAR: 3.64 }, fetchedAt: '2026-12-07T00:00:00Z', source: 'manual' };
  const previous = localStorage.getItem(key);
  try {
    localStorage.setItem(key, JSON.stringify(legacy));
    const backup = exportLocalWorkbookBackup();
    expect(backup._legacyLocalPreferences).toMatchObject({ fxRates: legacy });
    expect(backup._backup).toMatchObject({ includesLegacyDevicePreferences: true });
  } finally {
    if (previous === null) localStorage.removeItem(key);
    else localStorage.setItem(key, previous);
  }
});
it('preserves legacy device snapshots in a separate recovery section after cloud initialization clears memory', () => {
  const key = 'WealthCrescent_qse_workbook_v1';
  const legacy = { transactions: [{ id: 'legacy-device-trade', ticker: 'IQCD', action: 'BUY', shares: 10, price: 10 }] };
  const previous = localStorage.getItem(key);
  try {
    localStorage.setItem(key, JSON.stringify(legacy));
    const backup = exportLocalWorkbookBackup();
    expect(backup._legacyLocalStorage).toMatchObject({ qse: legacy });
    expect(backup._backup).toMatchObject({ scope: 'local-workbooks', includesLegacyDeviceSnapshots: true });
  } finally {
    if (previous === null) localStorage.removeItem(key);
    else localStorage.setItem(key, previous);
  }
});

it('includes legacy embedded Trade Journal keys only in the explicit device recovery archive', () => {
  const key = 'WealthCrescent.tradeJournal.tj.data';
  const previous = localStorage.getItem(key);
  try {
    localStorage.setItem(key, JSON.stringify({ trades: [{ ticker: 'OGDC' }] }));
    const backup = exportLocalWorkbookBackup();
    expect(backup._legacyLocalPreferences).toMatchObject({
      tradeJournal: { 'tj.data': JSON.stringify({ trades: [{ ticker: 'OGDC' }] }) },
    });
  } finally {
    if (previous === null) localStorage.removeItem(key);
    else localStorage.setItem(key, previous);
  }
});

it('preserves dynamic legacy favourites and statement-review keys only in the recovery archive', () => {
  const values = {
    'qse-market-favourites:previous-owner': JSON.stringify(['IQCD', 'GWCS']),
    'psx-market-favourites:previous-owner': JSON.stringify(['OGDC']),
    'wc:statement-reconciliation:qse:previous-owner:broker:old': JSON.stringify({ rows: [1, 2] }),
    'WealthCrescent_last_currency_qse': 'QAR',
  };
  const previous = new Map(Object.keys(values).map(key => [key, localStorage.getItem(key)]));
  try {
    for (const [key, value] of Object.entries(values)) localStorage.setItem(key, value);
    const backup = exportLocalWorkbookBackup();
    expect(backup._legacyLocalPreferences).toMatchObject({
      additionalKeys: {
        'qse-market-favourites:previous-owner': ['IQCD', 'GWCS'],
        'psx-market-favourites:previous-owner': ['OGDC'],
        'wc:statement-reconciliation:qse:previous-owner:broker:old': { rows: [1, 2] },
        'WealthCrescent_last_currency_qse': 'QAR',
      },
    });
    expect(backup._backup).toMatchObject({ includesDynamicDevicePreferences: true });
  } finally {
    for (const [key, value] of previous) {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    }
  }
});
