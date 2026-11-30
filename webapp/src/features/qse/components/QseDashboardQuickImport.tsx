import { statementColumnLabel, STATEMENT_FILE_ACCEPT } from '../../../lib/statementImportFile';
import { useEffect, useRef, useState } from 'react';
import type { DateFormat } from '../../../lib/format';
import { Modal } from '../../../components/Modal';
import { Notice } from '../../../components/Notice';
import { StandardButton } from '../../../components/standard/Button';
import { Field, Select, TextInput } from '../../../components/ui/Field';
import { getCurrentUser } from '../../../lib/firebase/useAuthState';
import { useEnsureSignedIn } from '../../../lib/firebase/useEnsureSignedIn';
import { findTheGroupHeader, mapTheGroupColumns, readTheGroupImportTable, THE_GROUP_FIELDS, type TheGroupField } from '../../../lib/theGroupStatement';
import { prepareQseStatementTradeReview, type QseStatementTradePreview } from '../../../services/finance/qseStatementImportService';
import { useWorkbookStore } from '../../../store/workbookStore';
import { useQSEStockData } from '../hooks/useQSEStockData';
import { QseStatementTradeReviewContent } from './QseStatementTradeReview';

export function QseDashboardQuickImport() {
  const [open, setOpen] = useState(false);
  return <>
    <StandardButton type="button" tone="secondary" size="small" onClick={() => setOpen(true)}>
      Import QSE statement
    </StandardButton>
    {open && <QuickImportDialog onClose={() => setOpen(false)} />}
  </>;
}

export function QuickImportDialog({ onClose, initialFile, tickerNames: suppliedTickers }: { onClose: () => void; initialFile?: File; tickerNames?: Record<string, string> }) {
  const { tickerNames: catalog } = useQSEStockData();
  const tickerNames = suppliedTickers ?? catalog;
  const ensureSignedIn = useEnsureSignedIn();
  const brokerName = useWorkbookStore(({ workbook }) =>
    workbook.brokerProfiles.find(broker => broker.id === workbook.activeBrokerId)?.name ?? 'Active QSE broker',
  );
  const [preview, setPreview] = useState<QseStatementTradePreview | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [source, setSource] = useState<{ table: string[][]; fileName: string; requested: { owner?: string; brokerId: string } }>();
  const [headerIndex, setHeaderIndex] = useState(0);
  const [columns, setColumns] = useState<Partial<Record<TheGroupField, number>>>({});
  const [dateFormat, setDateFormat] = useState<DateFormat>('DD/MM/YYYY');
  const dateFormats: DateFormat[] = ['DD/MM/YYYY', 'MM/DD/YYYY', 'DD-MM-YYYY', 'MM-DD-YYYY', 'DD-MMM-YYYY', 'YYYY-MMM-DD'];

  const chooseHeader = (table: string[][], index: number) => {
    setHeaderIndex(index);
    setColumns(Object.fromEntries(THE_GROUP_FIELDS.flatMap(field => {
      const matches = table[index].flatMap((value, column) => value.trim().toLowerCase() === field.toLowerCase() ? [column] : []);
      return matches.length === 1 ? [[field, matches[0]]] : [];
    })));
  };

  const reviewFile = async (file: File) => {
    setError('');
    setPreview(null);
    setSource(undefined);
    setDateFormat('DD/MM/YYYY');
    setBusy(true);
    const requested = { owner: getCurrentUser()?.uid, brokerId: useWorkbookStore.getState().workbook.activeBrokerId };
    try {
      const table = await readTheGroupImportTable(file);
      const knownHeader = findTheGroupHeader(table);
      setSource({ table, fileName: file.name, requested });
      chooseHeader(table, Math.max(0, knownHeader));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The statement could not be opened.');
    } finally {
      setBusy(false);
    }
  };

  const openedFile = useRef<File | undefined>(undefined);
  useEffect(() => {
    if (initialFile && openedFile.current !== initialFile) {
      openedFile.current = initialFile;
      void reviewFile(initialFile);
    }
  }, [initialFile]);

  const reviewMapping = async () => {
    if (!source) return;
    setBusy(true);
    setError('');
    try {
      const table = mapTheGroupColumns(source.table, headerIndex, columns, dateFormat);
      const next = await prepareQseStatementTradeReview(table, source.fileName, tickerNames, source.requested, ensureSignedIn);
      const reviewedKnownLayout = findTheGroupHeader(source.table) === headerIndex &&
        dateFormat === 'DD/MM/YYYY' && THE_GROUP_FIELDS.every((field, index) => columns[field] === index);
      if (next) setPreview({
        ...next,
        coverageIssue: next.coverageIssue ?? (reviewedKnownLayout ? undefined : 'Manually mapped statements support selective import. Complete-range removals require a recognized export layout.'),
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The selected columns could not be reviewed.');
    } finally {
      setBusy(false);
    }
  };
  const rows = source?.table.slice(headerIndex + 1) ?? [];
  const headings = source?.table[headerIndex] ?? [];
  const width = rows.reduce((max, row) => Math.max(max, row.length), headings.length);

  return <Modal title={preview ? 'Review The Group statement' : 'Import QSE statement'} onClose={onClose} widthClass={preview ? '60' : undefined} manageFocus>
    {preview ? <>
      <StandardButton type="button" tone="secondary" onClick={() => setPreview(null)}>Change column mapping</StandardButton>
      <QseStatementTradeReviewContent preview={preview} onClose={onClose} />
    </> : <div className="stack-md">
      <p>Import trades, rewards, and cash transfers from The Group into <strong>{brokerName}</strong>.</p>
      <div className="card stack-sm" role="group" aria-label="Statement file drop area"
        onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = busy ? 'none' : 'copy'; }}
        onDrop={event => {
          event.preventDefault();
          if (busy) return;
          const files = event.dataTransfer.files;
          if (files.length !== 1) { setError('Drop one statement file at a time.'); return; }
          void reviewFile(files[0]);
        }}>
      <p>Drop one statement file here or choose it below.</p>
      <Field label="The Group statement">
        <TextInput type="file" accept={STATEMENT_FILE_ACCEPT} disabled={busy} onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void reviewFile(file);
        }} />
      </Field>
      </div>
      {source && <>
        <p><strong>{source.fileName}</strong></p>
        <p>Match the statement columns before reviewing. Count, Unit and Price are required for buy and sell rows.</p>
        <div className="row gap-sm">
          <Field label="Header row"><Select value={headerIndex} disabled={busy} onChange={event => chooseHeader(source.table, Number(event.target.value))}>
            {source.table.slice(0, 50).map((row, index) => <option key={index} value={index}>{index + 1} — {row.join(' | ').slice(0, 100)}</option>)}
          </Select></Field>
          <Field label="Source date format"><Select value={dateFormat} disabled={busy} onChange={event => setDateFormat(event.target.value as DateFormat)}>
            {dateFormats.map(format => <option key={format}>{format}</option>)}
          </Select></Field>
          {THE_GROUP_FIELDS.map(field => <Field key={field} label={`${field} column`}>
            <Select value={columns[field] ?? ''} disabled={busy} onChange={event => {
              const value = event.target.value;
              setColumns(previous => {
                const next = { ...previous };
                if (value === '') delete next[field];
                else next[field] = Number(value);
                return next;
              });
            }}>
              <option value="">Select a column</option>
              {Array.from({ length: width }, (_, index) => <option key={index} value={index}>
                {statementColumnLabel(headings[index]?.trim() || `Column ${index + 1}`, index, rows)}
              </option>)}
            </Select>
          </Field>)}
        </div>
        <StandardButton type="button" disabled={busy} onClick={() => void reviewMapping()}>Review mapped statement</StandardButton>
      </>}
      {busy && <p role="status">Preparing statement review…</p>}
      {error && <div role="alert"><Notice tone="danger">{error}</Notice></div>}
      <StandardButton type="button" tone="secondary" onClick={onClose}>Cancel</StandardButton>
    </div>}
  </Modal>;
}
