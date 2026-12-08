import { STATEMENT_FILE_ACCEPT, statementColumnLabel } from '../../../lib/statementImportFile';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Modal } from '../../../components/Modal';
import { Notice } from '../../../components/Notice';
import { StandardButton } from '../../../components/standard/Button';
import { Field, Select, TextInput } from '../../../components/ui/Field';
import { StatementCoverageFields } from '../../../components/ui/StatementCoverageFields';
import { toast } from '../../../components/Toast';
import { useTablePagination } from '../../../hooks/useTablePagination';
import { parseAhlOrderHistory } from '../../../lib/ahlOrderHistory';
import { getCurrentUser } from '../../../lib/firebase/useAuthState';
import { useEnsureSignedIn } from '../../../lib/firebase/useEnsureSignedIn';
import { readPsxBrokerTables, type DateOrder } from '../../../lib/psxCashStatement';
import { applyAhlOrderReview, prepareAhlOrderReview } from '../../../services/finance/ahlOrderReview';
import { isAhlBroker } from '../../../services/finance/psxCashTransferReview';
import { usePSXWorkbookStore } from '../../../store/psxWorkbookStore';
import { PsxCashTransferActions } from './PsxCashTransferActions';

type Preview = ReturnType<typeof prepareAhlOrderReview>;

function OrderReview({ preview: initialPreview, close, allowCoverage }: { preview: Preview; close: () => void; allowCoverage: boolean }) {
  const [preview, setPreview] = useState(initialPreview);
  const [showAll, setShowAll] = useState(false);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const { rows, controls } = useTablePagination(showAll ? preview.rows : preview.rows.filter(row => row.status !== 'existing'));
  const newIds = preview.rows.filter(row => row.status === 'new').map(row => row.fill.sourceId);
  const save = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const added = await applyAhlOrderReview(preview, selected);
      toast(`Imported ${added} AHL fills and removed ${preview.removals.length} app-only trades.`);
      close();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save fills.');
    } finally { setSaving(false); }
  };

  return <div className="stack-md">
    <p>Review fills for <strong>{preview.brokerName}</strong>. Trade dates come from Execution Date. Fees use the broker profile’s settings.</p>
    {allowCoverage && !preview.coverage && <StatementCoverageFields onReview={coverage => {
      try {
        setPreview(prepareAhlOrderReview(initialPreview.rows.map(row => row.fill), initialPreview.brokerId, initialPreview.owner, coverage));
        setError('');
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Unable to review this range.');
      }
    }} />}
    {preview.coverage && <>
      <p>Complete execution range {preview.coverage.from} through {preview.coverage.to}. Confirming imports the broker fills and removes the app-only trades listed below.</p>
      {preview.removals.length > 0 && <details open><summary>App-only trades to remove ({preview.removals.length})</summary>
        <ul>{preview.removals.map(trade => <li key={trade.id}>{trade.date} · {trade.ticker} · {trade.action} {trade.shares} @ {trade.price}</li>)}</ul>
      </details>}
    </>}
    {error && <div role="alert"><Notice tone="danger">{error}</Notice></div>}
    <div className="row gap-sm">
      {!preview.coverage && <><StandardButton tone="secondary" disabled={!newIds.length} onClick={() => setSelected(new Set(newIds))}>Select all new fills</StandardButton>
      <StandardButton tone="secondary" disabled={!selected.size} onClick={() => setSelected(new Set())}>Clear selection</StandardButton></>}
      <StandardButton disabled={saving || (!preview.coverage && !selected.size)} onClick={() => void save()}>{saving ? 'Saving to cloud…' : preview.coverage ? 'Apply statement reconciliation' : `Import selected (${selected.size})`}</StandardButton>
      <label><input type="checkbox" checked={showAll} onChange={event => setShowAll(event.target.checked)} /> Show existing matches</label>
    </div>
    <div className="table-scroll">
      <table>
        <thead><tr><th scope="col">Import</th><th scope="col">Execution</th><th scope="col">Clearing</th><th scope="col">Ticker</th><th scope="col">Side</th><th scope="col">Shares</th><th scope="col">Price (PKR)</th><th scope="col">Status</th></tr></thead>
        <tbody>{rows.map(({ fill, status }) => <tr key={fill.sourceId}>
          <td>{preview.coverage ? (status === 'existing' ? 'Keep' : 'Add') : <input type="checkbox" aria-label={`Import ${fill.ticker} ${fill.action} on ${fill.date}, fill ${fill.sourceId.split(':').at(-1)}`}
            checked={selected.has(fill.sourceId)} disabled={status === 'existing'} onChange={event => {
              const next = new Set(selected);
              if (event.target.checked) next.add(fill.sourceId);
              else next.delete(fill.sourceId);
              setSelected(next);
            }} />}</td>
          <td>{fill.date}</td><td>{fill.clearingDate ?? '—'}</td><td>{fill.ticker}</td><td>{fill.action}</td>
          <td>{fill.shares}</td><td>{fill.price.toFixed(2)}</td>
          <td>{status === 'existing' ? 'Already recorded' : status === 'overlap' ? 'Review overlap' : 'New'}</td>
        </tr>)}</tbody>
      </table>
    </div>
    {controls}
  </div>;
}

const executionColumns = ['Scrip', 'Quantity', 'Gross Rate', 'Type', 'Execution Date', 'Clearing Date'];

function AhlOrderMapping({ tables, busy, onReview }: {
  tables: string[][][];
  busy: boolean;
  onReview: (table: string[][], dateOrder?: DateOrder) => void;
}) {
  const [tableIndex, setTableIndex] = useState(0);
  const [headerIndex, setHeaderIndex] = useState(0);
  const [columns, setColumns] = useState<number[]>([]);
  const [dateOrder, setDateOrder] = useState<DateOrder | ''>('');
  const table = tables[tableIndex];
  const rows = table.slice(headerIndex + 1);
  const width = table.slice(headerIndex).reduce((max, row) => Math.max(max, row.length), 0);
  const headers = Array.from({ length: width }, (_, index) => table[headerIndex][index]?.trim() || `Column ${index + 1}`);
  const selected = columns.filter(index => index >= 0);
  const valid = executionColumns.slice(0, 5).every((_, index) => columns[index] >= 0)
    && new Set(selected).size === selected.length;
  return <fieldset disabled={busy} className="stack-md">
    <legend>Map execution columns</legend>
    <p>Choose the table and header row, then match the required fields. Mapped files support selective import.</p>
    {tables.length > 1 && <Field label="Source table"><Select value={tableIndex} onChange={event => {
      setTableIndex(Number(event.target.value));
      setHeaderIndex(0);
      setColumns([]);
    }}>{tables.map((rows, index) => <option key={index} value={index}>Table {index + 1} ({rows.length} rows)</option>)}</Select></Field>}
    <Field label="Header row"><Select value={headerIndex} onChange={event => {
      setHeaderIndex(Number(event.target.value));
      setColumns([]);
    }}>{table.slice(0, -1).map((row, index) => <option key={index} value={index}>
      {index + 1} · {row.join(' | ').slice(0, 100)}
    </option>)}</Select></Field>
    {executionColumns.map((column, field) => <Field key={column} label={field === 5 ? `${column} (optional)` : column}>
      <Select value={columns[field] ?? -1} onChange={event => {
        const next = [...columns];
        next[field] = Number(event.target.value);
        setColumns(next);
      }}>
        <option value={-1}>Choose a source column</option>
        {headers.map((header, index) => <option key={index} value={index}>
          {index + 1} · {statementColumnLabel(header, index, rows)}
        </option>)}
      </Select>
    </Field>)}
    <Field label="Numeric date order">
      <Select value={dateOrder} onChange={event => setDateOrder(event.target.value as DateOrder | '')}>
        <option value="">Automatic (day first if unclear)</option>
        <option value="day-first">Day / Month / Year</option>
        <option value="month-first">Month / Day / Year</option>
      </Select>
    </Field>
    <StandardButton type="button" disabled={!valid} onClick={() => {
      onReview([executionColumns, ...rows.map(row => executionColumns.map((_, index) => row[columns[index]] ?? ''))], dateOrder || undefined);
    }}>Review mapped executions</StandardButton>
  </fieldset>;
}

function AhlOrderImportDialog({ brokerId, close }: { brokerId: string; close: () => void }) {
  const ensureSignedIn = useEnsureSignedIn();
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<Preview>();
  const [mapping, setMapping] = useState<(Awaited<ReturnType<typeof readPsxBrokerTables>> & { owner?: string })>();
  const [error, setError] = useState('');

  const review = async (fills: ReturnType<typeof parseAhlOrderHistory>, owner?: string) => {
    if (await ensureSignedIn('Sign in to import AHL order history.')) {
      setPreview(prepareAhlOrderReview(fills, brokerId, owner));
    }
  };

  const read = async (file: File) => {
    const owner = getCurrentUser()?.uid;
    setBusy(true);
    setError('');
    setMapping(undefined);
    try {
      const source = await readPsxBrokerTables(file);
      let fills: ReturnType<typeof parseAhlOrderHistory>;
      try {
        fills = parseAhlOrderHistory(source.tables, source.dateSystem);
      } catch (cause) {
        const tables = source.tables.filter(table => table.length > 1);
        if (!tables.length) throw cause;
        setMapping({ ...source, tables, owner });
        setError(cause instanceof Error ? cause.message : 'Choose the source columns to continue.');
        return;
      }
      await review(fills, owner);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to read order history.');
    } finally {
      setBusy(false);
    }
  };

  const reviewMapped = async (table: string[][], dateOrder?: DateOrder) => {
    if (!mapping) return;
    setBusy(true);
    setError('');
    try {
      await review(parseAhlOrderHistory([table], mapping.dateSystem, dateOrder), mapping.owner);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to read mapped executions.');
    } finally {
      setBusy(false);
    }
  };

  return <Modal title={preview ? 'Review AHL order history' : 'Import AHL order history'} onClose={close} widthClass={preview ? '60' : undefined} manageFocus>
    {preview && <div className="stack-md">
      {mapping && <StandardButton type="button" tone="secondary" onClick={() => setPreview(undefined)}>Edit column mapping</StandardButton>}
      <OrderReview preview={preview} close={close} allowCoverage={!mapping} />
    </div>}
    <div hidden={!!preview}>
      <div className="stack-md">
        <p>Choose an AHL order-history export containing executed buy and sell fills.</p>
        <Field label="AHL order history (.html, .txt, .csv, .xlsx or .pdf)">
          <TextInput type="file" accept={STATEMENT_FILE_ACCEPT} disabled={busy} onChange={event => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void read(file);
          }} />
        </Field>
        {busy && <p role="status">Preparing order history review…</p>}
        {error && <div role="alert"><Notice tone="danger">{error}</Notice></div>}
        {mapping && <AhlOrderMapping tables={mapping.tables} busy={busy} onReview={(table, dateOrder) => void reviewMapped(table, dateOrder)} />}
      </div>
    </div>
  </Modal>;
}

export function AhlBrokerImports() {
  const broker = usePSXWorkbookStore(({ workbook }) => workbook.brokerProfiles.find(profile => profile.id === workbook.activeBrokerId));
  const [openFor, setOpenFor] = useState<string>();
  if (!broker || broker.archived || broker.deactivated || !isAhlBroker(broker.id, broker.name)) return null;

  return <>
    <div className="row gap-sm">
      <StandardButton type="button" size="small" tone="secondary" onClick={() => setOpenFor(broker.id)}>Import AHL order history</StandardButton>
      <PsxCashTransferActions statementOnly label="Import AHL account statement (cash)" />
      <Link to="/psx/trade-journal">Review PSX trades in Trade Journal</Link>
    </div>
    {openFor === broker.id && <AhlOrderImportDialog brokerId={broker.id} close={() => setOpenFor(undefined)} />}
  </>;
}
