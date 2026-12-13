import { parseCSV } from './csv';
import { readTabularXlsx } from './tabularXlsx';

export const STATEMENT_FILE_ACCEPT = '.pdf,.csv,.tsv,.txt,.xlsx,.xlsm,.html,.htm,.json';
export const STATEMENT_FILE_FORMATS = 'PDF, Excel, CSV, TSV, text, HTML, or JSON';

const aliases = {
  date: ['date', 'transaction date', 'posting date', 'value date', 'payment date'],
  description: ['description', 'details', 'narration', 'particulars', 'memo'],
  amount: ['amount', 'transaction amount', 'net amount', 'signed amount', 'payment amount', 'transaction value'],
  debit: ['debit', 'debit amount', 'withdrawal', 'withdrawal amount', 'money out', 'paid out'],
  credit: ['credit', 'credit amount', 'deposit', 'deposit amount', 'money in', 'paid in'],
  category: ['category', 'transaction category'],
};

export function suggestStatementColumn(headers: string[], field: keyof typeof aliases): string {
  const matches = headers.filter(header => aliases[field].includes(
    header.replace(/ \(column \d+\)+$/, '').toLowerCase().trim().replace(/[_-]+/g, ' ').replace(/\s+/g, ' '),
  ));
  return matches.length === 1 ? matches[0] : '';
}

/** Parse common bank amount notation without guessing when the value is ambiguous. */
export function parseStatementAmount(raw: string): number | null {
  let value = raw.trim().replace(/[\\s\\u00a0]/g, '');
  if (!value || /^[-—–]$/.test(value)) return 0;
  let negative = false;
  if (/^\\(.*\\)$/.test(value)) { negative = true; value = value.slice(1, -1); }
  if (value.startsWith('-') || value.endsWith('-')) { negative = !negative; value = value.startsWith('-') ? value.slice(1) : value.slice(0, -1); }
  else if (value.startsWith('+')) value = value.slice(1);
  value = value.replace(/[Qq][Aa][Rr]|[Uu][Ss][Dd]|[Pp][Kk][Rr]|[$€£₹₨]/g, '');
  if (!/^\\d[\\d.,']*$/.test(value)) return null;
  value = value.replace(/'/g, '');
  const comma = value.lastIndexOf(',');
  const dot = value.lastIndexOf('.');
  if (comma >= 0 && dot >= 0) {
    const decimal = comma > dot ? ',' : '.';
    const grouping = decimal === ',' ? /\\./g : /,/g;
    value = value.replace(grouping, '').replace(decimal, '.');
  } else if (comma >= 0) {
    const parts = value.split(',');
    if (parts.length > 2) {
      const last = parts.at(-1) ?? '';
      value = last.length > 0 && last.length <= 2 ? parts.slice(0, -1).join('') + '.' + last : parts.join('');
    } else {
      value = parts[1].length > 0 && parts[1].length <= 2 ? parts[0] + '.' + parts[1] : parts.join('');
    }
  } else if (dot >= 0) {
    const parts = value.split('.');
    if (parts.length > 2) {
      const last = parts.at(-1) ?? '';
      value = last.length > 0 && last.length <= 2 ? parts.slice(0, -1).join('') + '.' + last : parts.join('');
    } else if (parts[1].length === 3) {
      value = parts.join('');
    }
  }
  const amount = Number(value);
  if (!Number.isFinite(amount)) return null;
  return negative ? -amount : amount;
}

export function statementColumnLabel(header: string, index: number, rows: string[][]): string {
  const sample = rows.slice(0, 10).find(row => row[index]?.trim())?.[index]?.trim();
  return sample ? `${header} — ${sample.length > 45 ? sample.slice(0, 45) + '…' : sample}` : header;
}

function readDelimited(text: string, extension: string, preserveHeaders: boolean): string[][] {
  if (extension === 'tsv') return parseCSV(text, '\t');
  const choices = [',', '\t', ';', '|'].map(delimiter => parseCSV(text, delimiter));
  const tabular = choices.filter(rows => (rows[0]?.length ?? 0) > 1 && rows.length > 1);
  const consistent = tabular.filter(rows => rows.slice(1, 20).every(row => row.length === rows[0].length));
  if (consistent.length === 1) return consistent[0];
  if (tabular.length === 1 && tabular[0].slice(1).every(row => row.length <= tabular[0][0].length)) {
    return tabular[0];
  }
  if (preserveHeaders) {
    const afterPreamble = choices.filter(rows => {
      const header = rows.findIndex(row => row.length > 1);
      if (header <= 0 || header === rows.length - 1) return false;
      const width = rows[header].length;
      return rows.slice(header + 1, header + 20).every(row => row.length === width);
    });
    if (afterPreamble.length === 1) return afterPreamble[0];
  }
  if (extension === 'csv') return choices[0];
  throw new Error('Could not identify the text columns. Use a header and a consistent delimiter, or save the file as CSV.');
}

function readJson(text: string): string[][] {
  const rows: unknown = JSON.parse(text);
  if (!Array.isArray(rows) || !rows.length || rows.some(row => !row || typeof row !== 'object' || Array.isArray(row))) {
    throw new Error('JSON statements must contain an array of transaction objects.');
  }
  const headers = [...new Set(rows.flatMap(row => Object.keys(row)))];
  return [headers, ...rows.map(row => headers.map(header => {
    const value: unknown = Object.hasOwn(row, header) ? row[header] : null;
    if (value == null) return '';
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value);
    throw new Error('JSON statement fields must be text, numbers, or booleans.');
  }))];
}

type ExcelDateSystem = '1900' | '1904';
const workbookDateSystems = new WeakMap<string[], ExcelDateSystem>();

/** Decode a numeric workbook date only after the user chooses its column. */
export function mappedStatementDate(row: string[], index: number): string {
  const value = (row[index] ?? '').trim();
  const system = workbookDateSystems.get(row);
  if (!system || !/^\d+(?:\.\d+)?$/.test(value)) return value;
  const serial = Math.floor(Number(value));
  if (serial < (system === '1904' ? 0 : 1) || serial > 2_957_000 || (system === '1900' && serial === 60)) return '';
  const epoch = system === '1904' ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, serial < 60 ? 31 : 30);
  return new Date(epoch + serial * 86_400_000).toISOString().slice(0, 10);
}

export async function readStatementImportFile(file: File, { preserveHeaders = false, deferWorkbookDates = false } = {}): Promise<string[][]> {
  if (file.size > 10_000_000) throw new Error('Statement is too large (maximum 10 MB).');
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  let rows: string[][];
  switch (extension) {
    case 'pdf': {
      const { parseBankPdfStatement, pdfStatementLines, readPdfTextPages } = await import('./bankStatementPdf');
      const pages = await readPdfTextPages(file);
      try {
        rows = parseBankPdfStatement(pages.map(pdfStatementLines));
      } catch (knownLayoutError) {
        try {
          const { extractMappablePdfTable } = await import('./statementPdfTable');
          rows = extractMappablePdfTable(pages);
        } catch {
          throw knownLayoutError;
        }
      }
      break;
    }
    case 'xlsx':
    case 'xlsm': {
      const { sheets, dateSystem } = readTabularXlsx(new Uint8Array(await file.arrayBuffer()));
      const populated = sheets.filter(sheet => sheet.rows.filter(row => row.some(cell => cell.trim())).length > 1);
      if (populated.length !== 1) throw new Error('Save the statement worksheet as its own workbook or CSV and try again.');
      rows = populated[0].rows.filter(row => row.some(cell => cell.trim()));
      for (const row of rows.slice(1)) workbookDateSystems.set(row, dateSystem);
      if (preserveHeaders && !deferWorkbookDates) {
        const dateHeader = suggestStatementColumn(rows[0], 'date');
        if (dateHeader) {
          const index = rows[0].indexOf(dateHeader);
          for (const row of rows.slice(1)) {
            const date = mappedStatementDate(row, index);
            if (!date && row[index]?.trim()) throw new Error('A workbook date is invalid. Format the date column as YYYY-MM-DD text and try again.');
            if (date) row[index] = date;
          }
        }
      }
      break;
    }
    case 'html':
    case 'htm': {
      const doc = document.implementation.createHTMLDocument();
      const template = doc.createElement('template');
      template.innerHTML = await file.text();
      const tables = [...template.content.querySelectorAll('table')].filter(table => !table.querySelector('table') && table.rows.length > 1);
      if (tables.length !== 1) throw new Error('Save the statement table as its own HTML or CSV file and try again.');
      if ([...tables[0].querySelectorAll('td, th')].some(cell => {
        const tableCell = cell as HTMLTableCellElement;
        return tableCell.colSpan !== 1 || tableCell.rowSpan !== 1;
      })) throw new Error('Save tables with merged cells as CSV before importing.');
      template.content.querySelectorAll('script, style').forEach(element => element.remove());
      rows = [...tables[0].rows].map(row => [...row.cells].map(cell => cell.textContent?.trim() ?? ''));
      break;
    }
    case 'json':
      rows = readJson(await file.text());
      break;
    case 'csv':
    case 'tsv':
    case 'txt':
      rows = readDelimited(await file.text(), extension, preserveHeaders);
      break;
    default:
      throw new Error(`Choose a statement in one of these formats: ${STATEMENT_FILE_FORMATS}.`);
  }
  const [header, ...body] = rows.filter(row => row.some(cell => cell.trim()));
  if (!header || !body.length) throw new Error('Could not find any data rows in that file.');
  const width = body.reduce((maximum, row) => Math.max(maximum, row.length), header.length);
  if (width > 256 || body.length * width > 500_000) throw new Error('Statement table has too many cells.');
  if (preserveHeaders) return [header, ...body];
  const labels = Array.from({ length: width }, (_, index) => header[index]?.trim() || `Column ${index + 1}`);
  const used = new Set<string>();
  return [labels.map((label, index) => {
    let unique = label;
    while (used.has(unique)) unique += ` (column ${index + 1})`;
    used.add(unique);
    return unique;
  }), ...body];
}
