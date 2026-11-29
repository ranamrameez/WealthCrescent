import { useState } from 'react';
import { StandardButton } from '../standard/Button';
import type { StatementCoverage } from '../../services/finance/brokerStatementCoverage';
import { Field, TextInput } from './Field';

export function StatementCoverageFields({ onReview }: { onReview: (coverage: StatementCoverage) => void }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  return <>
    <p>Use a complete, unfiltered broker export for this account. Enter the dates covered by the export to preview app trades missing from it.</p>
    <div className="row gap-sm">
      <Field label="Statement start"><TextInput type="date" value={from} onChange={event => setFrom(event.target.value)} /></Field>
      <Field label="Statement end"><TextInput type="date" value={to} onChange={event => setTo(event.target.value)} /></Field>
      <StandardButton tone="secondary" disabled={!from || !to} onClick={() => onReview({ from, to })}>Review complete range</StandardButton>
    </div>
  </>;
}
