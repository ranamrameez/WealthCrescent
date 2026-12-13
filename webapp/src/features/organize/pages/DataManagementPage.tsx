import { useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { BackButton } from '../../../components/BackButton';
import { Card } from '../../../components/Card';
import { ConfirmDialogHost, confirmDialog } from '../../../components/ConfirmDialog';
import { Modal } from '../../../components/Modal';
import { Notice } from '../../../components/Notice';
import { PageHeading } from '../../../components/PageHeading';
import { Select, Field, TextInput } from '../../../components/ui/Field';
import { toast } from '../../../components/Toast';
import { ImportStatementSection } from '../../bank/pages/BankPage';
import { useBankDirectory } from '../../../hooks/useBankQueries';
import { APP_DATA_MODULE_LABELS } from '../../../services/appData/workbookRegistry';
import { exportFullCloudBackup, reviewFullBackup, restoreReviewedFullBackup } from '../../../services/appData/fullBackupService';
import { removeAllFinancialData } from '../../../services/appData/removeAllFinancialData';
import { useEnsureSignedIn } from '../../../lib/firebase/useEnsureSignedIn';
import { getCurrentUser } from '../../../lib/firebase/useAuthState';
import { toCSV } from '../../../lib/csv';

type Action = 'import' | 'export' | 'clear';
type ModuleChoice = 'bank' | 'full-account' | 'all-data';

const today = () => new Date().toISOString().slice(0, 10);

function download(content: BlobPart, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function DataManagementPage() {
  const navigate = useNavigate();
  const { action: rawAction } = useParams<{ action: string }>();
  const action: Action = rawAction === 'export' || rawAction === 'clear' ? rawAction : 'import';
  const ensureSignedIn = useEnsureSignedIn();
  const { accounts, transactions } = useBankDirectory(true);
  const [moduleChoice, setModuleChoice] = useState<ModuleChoice>(action === 'clear' ? 'all-data' : 'bank');
  const [accountId, setAccountId] = useState('');
  const [fileBusy, setFileBusy] = useState(false);
  const [clearText, setClearText] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const account = useMemo(() => accounts.find(item => item.id === accountId) ?? accounts.find(item => item.isActive !== false) ?? null, [accounts, accountId]);

  const close = () => navigate('/organize/categories');

  const exportBank = async () => {
    if (!(await ensureSignedIn('Sign in to export Banking data.'))) return;
    const selected = account;
    if (!selected) return toast('Choose a bank account first.');
    if (!(await confirmDialog(`Export all transactions for ${selected.name} (${selected.currencyCode}) to a CSV file?`, 'Confirm Bank export?'))) return;
    const rows = transactions.filter(row => row.accountId === selected.id);
    const csv = toCSV([
      ['Date', 'Description', 'Amount', 'Direction', 'Category', 'Source', 'Statement reference'],
      ...rows.map(row => [row.date, row.description, row.amount, row.isDeposit ? 'Credit' : 'Debit', row.category ?? '', row.source ?? '', row.statementRef ?? '']),
    ]);
    download(csv, `WealthCrescent-Bank-${selected.name.replace(/[^a-z0-9_-]+/gi, '-')}-${today()}.csv`, 'text/csv;charset=utf-8');
    toast(`Exported ${rows.length} Bank transactions.`);
  };

  const exportFull = async () => {
    if (!(await ensureSignedIn('Sign in to export your full cloud backup.'))) return;
    const user = getCurrentUser();
    if (!user) return toast('Sign in again to export your backup.');
    if (!(await confirmDialog('Download a complete cloud backup for this signed-in account, including every financial module and payment execution history?', 'Confirm full backup export?'))) return;
    setFileBusy(true);
    try {
      const backup = await exportFullCloudBackup(user.uid);
      download(JSON.stringify(backup, null, 2), `WealthCrescent-full-backup-${today()}.json`, 'application/json');
      toast('Full cloud backup downloaded.');
    } catch (error) { toast(error instanceof Error ? error.message : 'Could not export the full backup.'); }
    finally { setFileBusy(false); }
  };

  const importFull = async (file: File) => {
    if (fileBusy) return;
    setFileBusy(true);
    try {
      let parsed: unknown;
      try { parsed = JSON.parse(await file.text()); }
      catch { throw new Error('That file is not valid JSON.'); }
      if (!(await ensureSignedIn('Sign in to restore a full account backup.'))) return;
      const user = getCurrentUser();
      if (!user) throw new Error('Sign in again to review this backup.');
      const preview = await reviewFullBackup(user.uid, parsed);
      const labels = preview.modules.map(key => APP_DATA_MODULE_LABELS[key]);
      if (preview.includesPaymentHistory) labels.push(`Payment execution history (${preview.executionCount})`);
      if (preview.includesAuxiliaryData) labels.push('Trade Journal and statement recovery data');
      if (!(await confirmDialog(`This replaces the selected cloud data groups for ${user.email ?? user.uid}: ${labels.join(', ')}. Export a full backup first. The restore is account-scoped and will refresh the selected workbooks.`, 'Confirm full backup restore?'))) return;
      await restoreReviewedFullBackup(preview);
      toast('Backup restored. Selected workbooks are syncing.');
    } catch (error) { toast(error instanceof Error ? error.message : 'Could not restore this backup.'); }
    finally { setFileBusy(false); }
  };

  const clearAll = async () => {
    if (clearText !== 'DELETE ALL DATA' || fileBusy) return;
    if (!(await ensureSignedIn('Sign in to clear financial data.'))) return;
    const user = getCurrentUser();
    if (!user) return toast('Sign in again before clearing data.');
    if (!(await confirmDialog(`A complete backup will be downloaded first. Then all financial modules, transactions, plans, transfers, custom categories, history, Trade Journal and statement recovery data for ${user.email ?? user.uid} will be reset. Login, appearance and shared market data remain.`, 'Confirm full account reset?'))) return;
    setFileBusy(true);
    try {
      const backup = await exportFullCloudBackup(user.uid);
      download(JSON.stringify(backup, null, 2), `WealthCrescent-pre-reset-backup-${today()}.json`, 'application/json');
      if (getCurrentUser()?.uid !== user.uid) throw new Error('Your sign-in changed. No data was cleared.');
      if (!(await confirmDialog('The recovery backup download has been initiated. This permanently resets every financial module for this account. Continue only if you have saved the backup file.', 'Final confirmation — DELETE ALL DATA?'))) return;
      await removeAllFinancialData(user.uid);
      setClearText('');
      toast('All financial data was reset. Defaults restored.');
    } catch (error) { toast(error instanceof Error ? error.message : 'Could not reset financial data.'); }
    finally { setFileBusy(false); }
  };

  const title = action === 'import' ? 'Import data' : action === 'export' ? 'Export data' : 'Clear data';

  return <div className="standard-page">
    <PageHeading back={<BackButton to="/dashboard">← Overview</BackButton>}><h1 className="pagetitle">Data Management</h1></PageHeading>
    <p className="text-muted">Manage data by module. Every import, export and reset is reviewed before it is applied.</p>
    <div className="chip-tabs mb-md" aria-label="Data management actions">
      {(['import', 'export', 'clear'] as const).map(item => <button type="button" key={item} className={action === item ? 'chip active' : 'chip'} onClick={() => navigate(`/organize/data-management/${item}`)}>{item[0].toUpperCase() + item.slice(1)}</button>)}
    </div>
    <Card>
      <h3 className="mt-0">{title}</h3>
      <Field label="Choose module" width={320}>
        <Select value={moduleChoice} onChange={event => { setModuleChoice(event.target.value as ModuleChoice); setClearText(''); }}>
          {action === 'clear'
            ? <><option value="all-data">All financial data</option><option value="bank" disabled>Bank account only — safety workflow not available yet</option></>
            : <><option value="bank">Bank transactions</option><option value="full-account">Full account backup</option></>}
        </Select>
      </Field>
      {action === 'import' && moduleChoice === 'bank' && <>
        <Field label="Bank account" width={320}>
          <Select value={account?.id ?? ''} onChange={event => setAccountId(event.target.value)}>
            <option value="">Choose an account</option>
            {accounts.map(item => <option key={item.id} value={item.id}>{item.name} ({item.currencyCode}){item.isActive === false ? ' — Closed' : ''}</option>)}
          </Select>
        </Field>
        {account ? <ImportStatementSection account={account} /> : <Notice tone="info">Choose the destination account. The importer accepts the formats supported by the shared statement reader and lets you map signed Amount or separate Debit/Credit columns.</Notice>}
      </>}
      {action === 'import' && moduleChoice === 'full-account' && <>
        <Notice tone="warning">Full account restore replaces the selected cloud workbooks and payment history after review. This is not a per-module transaction import.</Notice>
        <input ref={input} type="file" accept=".json,application/json" className="hidden-file-input" aria-label="Full account backup file" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void importFull(file); }} />
        <button type="button" className="btn secondary" disabled={fileBusy} onClick={() => input.current?.click()}>{fileBusy ? 'Reviewing backup…' : 'Choose full account backup'}</button>
      </>}
      {action === 'export' && moduleChoice === 'bank' && <>
        <Field label="Bank account" width={320}>
          <Select value={account?.id ?? ''} onChange={event => setAccountId(event.target.value)}>
            <option value="">Choose an account</option>
            {accounts.map(item => <option key={item.id} value={item.id}>{item.name} ({item.currencyCode})</option>)}
          </Select>
        </Field>
        <p className="text-muted">Exports all transactions for the selected account to a CSV file, including date, description, signed amount, direction, category and source reference.</p>
        <button type="button" className="btn" disabled={!account || fileBusy} onClick={() => void exportBank()}>Export Bank transactions</button>
      </>}
      {action === 'export' && moduleChoice === 'full-account' && <>
        <Notice tone="info">Downloads the complete signed-in cloud account snapshot, including payment execution history, Trade Journal and statement recovery backups.</Notice>
        <button type="button" className="btn" disabled={fileBusy} onClick={() => void exportFull()}>{fileBusy ? 'Preparing backup…' : 'Export full account backup'}</button>
      </>}
      {action === 'clear' && <>
        <Notice tone="warning">Account-wide reset only. Module-specific clearing stays unavailable until it can preserve a recoverable before-image and safely unlink only the selected side of linked transfers. A complete cloud backup is downloaded before reset.</Notice>
        <p className="text-muted">Type DELETE ALL DATA to confirm the full reset.</p>
        <TextInput aria-label="Clear confirmation" value={clearText} onChange={event => setClearText(event.target.value)} placeholder="DELETE ALL DATA" disabled={fileBusy} />
        <button type="button" className="btn danger mt-md" disabled={clearText !== 'DELETE ALL DATA' || fileBusy} onClick={() => void clearAll()}>{fileBusy ? 'Resetting…' : 'Clear all financial data'}</button>
      </>}
    </Card>
    <Modal title={title} onClose={close} width="720px">
      <p className="text-muted">This workspace is also available from Organize → Data Management. Choose a module above and review the destination before confirming.</p>
      <button type="button" className="btn secondary" onClick={close}>Close</button>
    </Modal>
  </div>;
}
