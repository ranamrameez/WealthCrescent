import { expect, it } from 'vitest';
import { extractMappablePdfTable, extractStatementPdfTable, type StatementPdfLayout } from '../statementPdfTable';

const page = (rows: string[][]) => rows.flatMap((row, i) => row.map((text, j) => ({ text, x: j * 100, y: 800 - i * 18 })));

it.each<[StatementPdfLayout, string[], string[]]>([
  ['qse', ['Date', 'Type', 'Count', 'Unit', 'Price', 'Amount'], ['13/11/2026', 'Trading Reward', '', '', '', '1']],
  ['psx', ['Date', 'Description', 'Debit', 'Credit'], ['2026-11-13', 'Fund transfer', '', '100.25']],
  ['psx', ['Scrip', 'Quantity', 'Gross Rate', 'Type', 'Execution Date'], ['TEST', '10', '12.50', 'Buy', '13/11/2026']],
  ['installment', ['Payment Date', 'Paid Installment', 'Fine'], ['2026-11-13', '100', '']],
  ['funds', ['Index', 'Bank', 'FundCode', 'Name', 'Total Invested', 'Withdrawn', 'Notes', 'Current Balance', 'P/L', 'Currency', 'Risk'], ['1', 'Bank', 'TEST', 'Fund', '100', '0', '', '120', '20', 'PKR', 'Low']],
])('preserves positions and blank cells for %s across pages', (layout, headers, row) => {
  expect(extractStatementPdfTable([page([headers, row]), page([headers, row, ['Page 2 of 2']])], layout)).toEqual([headers, row, row]);
});

it('rejects missing or changed layouts instead of returning a partial table', () => {
  const first = page([['Date', 'Description', 'Debit', 'Credit'], ['2026-11-13', 'Fund transfer', '', '100.25']]);
  expect(() => extractStatementPdfTable([first, []], 'psx')).toThrow(/Each PDF page/);
  const next = page([['Date', 'Description', 'Credit', 'Debit'], ['2026-11-14', 'Fund transfer', '200', '']]);
  expect(() => extractStatementPdfTable([first, next], 'psx')).toThrow(/layout changes/);
});

it('retains unfamiliar and partially recognized headings for manual mapping', () => {
  const headings = ['Value Day', 'Reference Text', 'Amount', 'Ledger Total'];
  const first = ['26/11/2026', 'Grocery', '-12.35', '87.65'];
  const second = ['27/11/2026', 'Deposit', '100', '187.65'];
  expect(extractMappablePdfTable([
    page([['Account statement'], headings, first]),
    page([headings, second, ['Page 2 of 2']]),
  ])).toEqual([headings, first, second]);
});

it('does not silently omit pages missing the unfamiliar table', () => {
  const first = page([['Booked', 'Narrative', 'Movement'], ['2026-11-26', 'Grocery', '-12.35']]);
  expect(() => extractMappablePdfTable([first, []])).toThrow(/same column headings/);
});
