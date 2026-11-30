import { readPdfTextPages, type PdfTextChunk } from './bankStatementPdf';

export type StatementPdfLayout = 'qse' | 'psx' | 'installment' | 'funds';
const normalize = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '');

function isHeader(cells: string[], layout: StatementPdfLayout) {
  const includes = (...fields: string[]) => fields.every(field => cells.includes(field));
  switch (layout) {
    case 'qse': return ['date', 'type', 'count', 'unit', 'price', 'amount'].every((field, index) => cells[index] === field);
    case 'psx': return includes('date', 'description', 'debit', 'credit') || includes('scrip', 'quantity', 'grossrate', 'type', 'executiondate');
    case 'installment': return (includes('scheduledamount') && (includes('duemonth') || includes('duedate'))) ||
      (cells.some(cell => ['paymentdate', 'paiddate', 'actualpaymentdate'].includes(cell)) &&
        cells.some(cell => ['paidinstallment', 'paymentamount', 'paidamount'].includes(cell)));
    case 'funds': return cells.length === 11 && cells[2] === 'fundcode' &&
      cells[4] === 'totalinvested' && cells[5] === 'withdrawn' && cells[7] === 'currentbalance';
  }
}

function positionedLines(page: PdfTextChunk[]) {
  const lines: PdfTextChunk[][] = [];
  for (const chunk of [...page].filter(item => item.text.trim()).sort((a, b) => b.y - a.y)) {
    const line = lines.at(-1);
    if (line && Math.abs(line[0].y - chunk.y) <= 2) line.push(chunk);
    else lines.push([chunk]);
  }
  return lines.map(line => line.sort((a, b) => a.x - b.x));
}

const pageNumber = /^(?:page \d+(?: of \d+)?|\d+\/\d+)$/i;

function columnRows(headings: PdfTextChunk[], lines: PdfTextChunk[][]) {
  const boundaries = headings.slice(1).map((chunk, index) => (headings[index].x + chunk.x) / 2);
  return lines.filter(line => !(line.length === 1 && pageNumber.test(line[0].text.trim()))).map(line => {
    const cells = headings.map(() => '');
    for (const chunk of line) {
      const before = boundaries.findIndex(x => chunk.x < x);
      const column = before < 0 ? boundaries.length : before;
      cells[column] = (cells[column] + ' ' + chunk.text.trim()).trim();
    }
    return cells;
  });
}

// Identify a selectable-text table by its geometry and source values. Field
// names are deliberately left to the mapping screen.
export function extractMappablePdfTable(pages: PdfTextChunk[][]): string[][] {
  const [first, ...rest] = pages.map(positionedLines);
  const date = /^(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/ ](?:\d{1,2}|[a-z]{3})[-/ ]\d{2,4})$/i;
  const signedNumber = /^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/;
  const candidates = (first ?? []).slice(0, -1).flatMap((line, index) => {
    if (line.length < 3 || line.length > 32 || line.some(chunk => !/^[\p{L}]/u.test(chunk.text.trim()))) return [];
    if (line.some((chunk, column) => column > 0 && chunk.x - line[column - 1].x < 8)) return [];
    const next = columnRows(line, first.slice(index + 1, index + 2))[0];
    return next?.some(value => date.test(value)) && next.some(value => signedNumber.test(value)) &&
      next.filter(Boolean).length >= 3 ? [{ line, index }] : [];
  });
  if (candidates.length !== 1) throw new Error('Could not locate one selectable-text table in this PDF. Export it as Excel or CSV to map its columns.');
  const [{ line, index }] = candidates;
  const header = line.map(chunk => chunk.text.trim());
  const signature = (headings: PdfTextChunk[]) => JSON.stringify(headings.map(chunk => chunk.text.trim().toLowerCase()));
  const rows = columnRows(line, first.slice(index + 1));
  for (const lines of rest) {
    const matching = lines.findIndex(headings => signature(headings) === signature(line));
    if (matching < 0) throw new Error('The PDF has pages without the same column headings. Export it as Excel or CSV to review every row.');
    rows.push(...columnRows(lines[matching], lines.slice(matching + 1)));
  }
  return [header, ...rows];
}

export function extractStatementPdfTable(pages: PdfTextChunk[][], layout: StatementPdfLayout): string[][] {
  let header: string[] | undefined;
  const rows: string[][] = [];
  for (const page of pages) {
    const lines = positionedLines(page);
    const index = lines.findIndex(line => isHeader(line.map(chunk => normalize(chunk.text)), layout));
    if (index < 0) throw new Error('Each PDF page must have the supported statement column headers in selectable text.');
    const headings = lines[index];
    const pageHeader = headings.map(chunk => chunk.text.trim());
    if (header && header.map(normalize).join('|') !== pageHeader.map(normalize).join('|')) {
      throw new Error('The PDF column layout changes between pages.');
    }
    header = pageHeader;
    rows.push(...columnRows(headings, lines.slice(index + 1)));
  }
  if (!header || !rows.length) throw new Error('No supported statement rows were found in this PDF.');
  return [header, ...rows];
}

export async function readStatementPdfTable(file: File, layout: StatementPdfLayout) {
  return extractStatementPdfTable(await readPdfTextPages(file), layout);
}
