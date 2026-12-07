import { useState } from 'react';
import { Modal } from '../../../components/Modal';
import { Notice } from '../../../components/Notice';
import { StatCard2 } from '../../../components/StatCard2';
import { StandardButton } from '../../../components/standard/Button';
import { Field, Select, TextInput } from '../../../components/ui/Field';
import { StatementCoverageFields } from '../../../components/ui/StatementCoverageFields';
import { useTablePagination } from '../../../hooks/useTablePagination';
import { applyQseStatementTrades, reviewQseStatementCoverage, type QseStatementTradePreview } from '../../../services/finance/qseStatementImportService';
import { toast } from '../../../components/Toast';
import type { StatementRecord } from '../../../lib/theGroupStatement';

const recordLabel = (row: StatementRecord) =>
  row.kind === 'trade' ? row.ticker : row.kind === 'transfer' ? 'Cash transfer' : 'Trading reward';

function recordFields(record: StatementRecord, currency: string): Array<[string, string | number]> {
  const date: [string, string] = ['Date', record.date];
  switch (record.kind) {
    case 'trade': return [['Symbol', record.ticker], date, ['Side', record.action], ['Shares', record.shares], [`Price (${currency})`, record.price], [`Commission (${currency})`, record.feeOverride ?? 'Calculated']];
    case 'transfer': return [date, ['Direction', record.type], [`Gross (${currency})`, record.gross], [`Fee (${currency})`, record.fee]];
    case 'adjustment': return [date, [`Amount (${currency})`, record.amount]];
  }
}

function RecordCard({ title, record, compare, currency }: { title: string; record: StatementRecord; compare?: StatementRecord; currency: string }) {
  const comparison = new Map(compare ? recordFields(compare, currency) : []);
  return <div className="card stack-sm">
    <strong>{title}</strong>
    <div className="stat-card-2-grid record-detail-grid">
      {recordFields(record, currency).map(([label, value]) => {
        const display = typeof value === 'number' ? value.toLocaleString(undefined, { maximumSignificantDigits: 15 }) : value;
        return <StatCard2 key={label} label={label} value={display}
          descriptionColor="var(--warn)" description={comparison.has(label) && comparison.get(label) !== value ? 'Differs' : undefined} />;
      })}
    </div>
  </div>;
}

export function QseStatementTradeReview(props: { preview: QseStatementTradePreview; onClose: () => void }) {
  return <Modal title="Review The Group statement" onClose={props.onClose} widthClass="60" manageFocus>
    <QseStatementTradeReviewContent {...props} />
  </Modal>;
}

export function QseStatementTradeReviewContent({ preview: initialPreview, onClose }: { preview: QseStatementTradePreview; onClose: () => void }) {
  const [preview, setPreview] = useState(initialPreview);
  const [selected, setSelected] = useState<Set<number>>(() => new Set());
  const [filter, setFilter] = useState('changes');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const addable = preview.rows.filter(row => !row.match && !row.conflict && !row.blocked && !row.protectedReward);
  const matches = preview.rows.filter(row => row.match && !row.conflict && !row.blocked && !row.protectedReward);
  const conflicts = preview.rows.filter(row => row.conflict);
  const mismatches = preview.rows.filter(row => row.mismatched);
  const filtered = preview.rows.filter(row => {
    const category = row.conflict ? 'conflicts' : row.match ? 'matches' : 'new';
    return (filter === 'all' || (filter === 'changes' && (!row.match || row.mismatched || row.blocked)) || filter === category || (filter === 'mismatches' && row.mismatched)) &&
      `${recordLabel(row.incoming)} ${row.incoming.date} ${row.incoming.kind === 'transfer' ? row.incoming.type : ''}`.toLowerCase().includes(search.trim().toLowerCase());
  });
  const { rows, controls } = useTablePagination(filtered);
  const select = (indices: number[], useStatement: boolean) => setSelected(current => {
    const next = new Set(current);
    for (const index of indices) {
      if (useStatement) next.add(index);
      else next.delete(index);
    }
    return next;
  });

  const apply = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const result = await applyQseStatementTrades(preview, selected);
      toast(result.added || result.updated || result.removed ? `Added ${result.added}, updated ${result.updated}, and removed ${result.removed} records.` : 'The selected records already match the ledger.');
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The selected records could not be imported.');
    } finally { setSaving(false); }
  };

  return <div className="stack-md">
      <p>{preview.fileName} · {preview.brokerName}</p>
      <Notice tone="warning">The statement rounds cash amounts and commissions. New trades use itemized statement commissions when present and configured fees otherwise. Existing fee overrides are kept. New rewards and transfers use the statement amounts. {preview.coverage ? 'Exact reward amounts are kept when they round to the statement figure.' : 'Existing reward amounts are protected.'} Stored transfer amounts and fees are kept when they round to the statement figure.</Notice>
      <div className="row gap-sm">
        <StatCard2 label="New" value={addable.length} />
        <StatCard2 label="Matched" value={matches.length} />
        <StatCard2 label="Mismatched" value={mismatches.length} />
        <StatCard2 label="Needs review" value={conflicts.length} />
      </div>
      {preview.coverageIssue && <Notice tone="warning">{preview.coverageIssue}</Notice>}
      {!preview.coverage && !preview.coverageIssue && <StatementCoverageFields onReview={coverage => {
        try {
          setPreview(reviewQseStatementCoverage(initialPreview, coverage));
          setError('');
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : 'Unable to review this range.');
        }
      }} />}
      {preview.coverage ? <>
        <p>Complete range {preview.coverage.from} through {preview.coverage.to}. Confirming imports the broker fills and removes the app-only trades listed below.</p>
        {preview.removals.length > 0 && <details open><summary>App-only trades to remove ({preview.removals.length})</summary>
          <ul>{preview.removals.map(trade => <li key={trade.id}>{trade.date} · {trade.ticker} · {trade.action} {trade.shares} @ {trade.price}</li>)}</ul>
        </details>}
      </> : <div className="row gap-sm">
        <StandardButton tone="secondary" disabled={!addable.length} onClick={() => select(addable.map(row => row.index), true)}>Select all new records</StandardButton>
        <StandardButton tone="secondary" disabled={!selected.size} onClick={() => setSelected(new Set())}>Clear selection</StandardButton>
      </div>}
      <div className="row gap-sm">
        <Field label="Show records"><Select value={filter} onChange={event => setFilter(event.target.value)}><option value="changes">New and mismatched</option><option value="all">All</option><option value="new">New</option><option value="matches">Matched</option><option value="mismatches">Mismatched</option><option value="conflicts">Needs review</option></Select></Field>
        <Field label="Filter by symbol, type, or date"><TextInput value={search} onChange={event => setSearch(event.target.value)} /></Field>
      </div>
      {error && <div role="alert"><Notice tone="danger">{error}</Notice></div>}
      <div className="row gap-sm">
        <StandardButton disabled={saving || (!preview.coverage && !selected.size)} onClick={() => void apply()}>{saving ? 'Saving to cloud…' : preview.coverage ? 'Apply statement reconciliation' : `Import selected records (${selected.size})`}</StandardButton>
        <StandardButton tone="secondary" onClick={onClose}>Cancel</StandardButton>
      </div>
      {controls}
      {rows.map(({ index, incoming, match, conflict, mismatched, blocked, protectedReward }) => {
        const label = recordLabel(incoming);
        const direction = incoming.kind === 'trade' ? incoming.action : incoming.kind === 'transfer' ? incoming.type : '';
        return <section key={index} className="stack-sm" aria-label={`${label} ${incoming.date} ${direction}, statement record ${index + 1}`}>
          <h4>{label} · {incoming.date}{direction && ` · ${direction}`}</h4>
          {mismatched && <Notice tone="warning">Values differ. {protectedReward ? 'Existing reward is protected.' : preview.coverage || selected.has(index) ? 'Statement values selected.' : 'Existing values selected.'}</Notice>}
          {conflict && <Notice tone="warning">{conflict.message}</Notice>}
          {blocked && <Notice tone="warning">Use Modify to change the gross amount on this linked transfer.</Notice>}
          <div className="grid-auto">
            {(conflict?.existing ?? (match ? [match] : [])).map((record, at) =>
              <RecordCard key={record.id ?? at} title="Existing" record={record} compare={incoming} currency={preview.currency} />)}
            <RecordCard title={match || conflict ? 'Statement' : 'New statement record'} record={incoming} compare={match} currency={preview.currency} />
          </div>
          {!preview.coverage && !conflict && !blocked && <label>
            <input type="checkbox" checked={selected.has(index)} disabled={protectedReward} onChange={event => select([index], event.target.checked)} />
            {protectedReward ? ' Existing reward amount is protected. Edit it with Modify.' : match ? ' Use statement values for this match' : ' Import this new record'}
          </label>}
        </section>;
      })}
  </div>;
}
