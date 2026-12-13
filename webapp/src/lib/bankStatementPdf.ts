import { parseDateInput } from './format';

export type PdfTextChunk = { text: string; x: number; y: number };

export function pdfStatementLines(chunks: PdfTextChunk[]): string[] {
  const lines: { y: number; chunks: PdfTextChunk[] }[] = [];
  for (const chunk of [...chunks].sort((a, b) => b.y - a.y)) {
    if (!chunk.text.trim()) continue;
    const line = lines.at(-1);
    if (line && Math.abs(line.y - chunk.y) <= 2) line.chunks.push(chunk);
    else lines.push({ y: chunk.y, chunks: [chunk] });
  }
  let ublBoundaries: number[] | undefined;
  let boundaries: [number, number] | undefined;
  return lines.map(line => {
    const ordered = line.chunks.sort((a, b) => a.x - b.x);
    const text = ordered.map(chunk => chunk.text.trim()).join(' ');
    if (ublStatementHeader.test(text)) {
      const starts = [
        ordered.find(chunk => /^date$/i.test(chunk.text.trim())),
        ordered.find(chunk => /^particulars$/i.test(chunk.text.trim())),
        ordered.find(chunk => /^inst\./i.test(chunk.text.trim())),
        ordered.find(chunk => /^debit$/i.test(chunk.text.trim())),
        ordered.find(chunk => /^credit$/i.test(chunk.text.trim())),
        ordered.find(chunk => /^balance$/i.test(chunk.text.trim())),
      ];
      if (starts.some(chunk => !chunk) || starts.some((chunk, index) => index > 0 && chunk!.x <= starts[index - 1]!.x)) {
        throw new Error('The UBL PDF transaction columns could not be separated.');
      }
      const positions = starts.map(chunk => chunk!.x);
      ublBoundaries = positions.slice(1).map(position => position - 2);
      boundaries = undefined;
      return text;
    }
    if (balanceHeader.test(text)) {
      ublBoundaries = undefined;
      const amount = ordered.find(chunk => /^amount$/i.test(chunk.text.trim()));
      const balance = ordered.find(chunk => /^balance$/i.test(chunk.text.trim()));
      const description = ordered.find(chunk => /^(description|narration|details)$/i.test(chunk.text.trim()));
      if (!description || !amount || !balance || description.x >= amount.x || amount.x >= balance.x) {
        throw new Error('The PDF amount and balance columns could not be separated.');
      }
      boundaries = [(description.x + amount.x) / 2, (amount.x + balance.x) / 2];
      return text;
    }
    if (tableHeader.test(text)) {
      ublBoundaries = undefined;
      boundaries = undefined;
    }
    if (ublBoundaries) {
      const columns: string[][] = Array.from({ length: 6 }, () => []);
      for (const chunk of ordered) {
        const column = ublBoundaries.findIndex(position => chunk.x < position);
        columns[column < 0 ? 5 : column].push(chunk.text.trim());
      }
      return columns.map(column => column.join(' ')).join('\t');
    }
    if (!boundaries || !datePrefix.test(text)) return text;
    const [amountStart, balanceStart] = boundaries;
    const columns: string[][] = [[], [], []];
    for (const chunk of ordered) columns[chunk.x >= balanceStart ? 2 : chunk.x >= amountStart ? 1 : 0].push(chunk.text.trim());
    return columns.map(column => column.join(' ')).join('\t');
  });
}
const tableHeader = /^date\s+(?:description|narration|details)\s+amount$/i;
const balanceHeader = /^date\s+(?:description|narration|details)\s+amount\s+balance$/i;
const ublStatementHeader = /^date\s+particulars\s+inst\.\s*no\.\s+debit\s+credit\s+balance$/i;
const balanceAmount = /^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/;
const datePrefix = /^(\d{4}-\d{2}-\d{2}|\d{1,2}[\s-][a-z]{3}[\s-]\d{4})(?=\s|$)/i;
const unsupportedDate = /^\d{1,2}[/-]\d{1,2}[/-]\d{2,4}(?=\s|$)/;
const rowFields = /^\s+(.+?)\s+([+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?)$/;

export function parseBankPdfStatement(pages: string[][]): string[][] {
  const rows: string[][] = [['Date', 'Description', 'Amount']];
  let foundHeader = false;
  for (const lines of pages) {
    let inTable = false;
    let hasBalance = false;
    let isUbl = false;
    let pending: { date: string; description: string; amount: string } | undefined;
    const flushPending = () => {
      if (pending) rows.push([pending.date, pending.description, pending.amount]);
      pending = undefined;
    };
    for (const line of lines) {
      if (ublStatementHeader.test(line)) {
        flushPending();
        inTable = true;
        isUbl = true;
        hasBalance = false;
        foundHeader = true;
        continue;
      }
      if (tableHeader.test(line) || balanceHeader.test(line)) {
        flushPending();
        inTable = true;
        isUbl = false;
        hasBalance = balanceHeader.test(line);
        foundHeader = true;
        continue;
      }
      if (!inTable) {
        if (foundHeader && (datePrefix.test(line) || unsupportedDate.test(line))) {
          throw new Error('A transaction page is missing its statement column headers.');
        }
        continue;
      }
      if (isUbl) {
        const columns = line.split('\t');
        const firstCell = (columns[0] ?? '').trim();
        if (columns.length !== 6) {
          if (datePrefix.test(firstCell) || unsupportedDate.test(firstCell)) {
            throw new Error('A UBL PDF transaction row does not contain all six statement columns.');
          }
          continue;
        }
        const [rawDateCell, rawDescription, , rawDebit, rawCredit, rawBalance] = columns;
        const rawDate = rawDateCell.trim();
        if (rawDate && unsupportedDate.test(rawDate)) {
          throw new Error('PDF dates must use YYYY-MM-DD or a month name.');
        }
        if (rawDate && !datePrefix.test(rawDate)) {
          throw new Error('A UBL PDF transaction has an unsupported or unreadable date.');
        }
        if (datePrefix.test(rawDate)) {
          flushPending();
          const date = parseDateInput(rawDate.replace(/\s+/g, '-').replace(/^(\d)-/, '0$1-'), 'DD-MMM-YYYY');
          const description = rawDescription.trim();
          const debitText = rawDebit.trim();
          const creditText = rawCredit.trim();
          const balanceText = rawBalance.trim();
          const parseDebitCredit = (value: string): number | null => {
            const normalized = value.trim();
            if (!normalized || normalized === '-' || normalized === '—') return 0;
            if (!balanceAmount.test(normalized)) return null;
            const amount = Number(normalized.replaceAll(',', ''));
            return Number.isFinite(amount) && amount >= 0 ? amount : null;
          };
          const debit = parseDebitCredit(debitText);
          const credit = parseDebitCredit(creditText);
          if (!date || !description || debit === null || credit === null || !balanceAmount.test(balanceText)) {
            throw new Error('A UBL PDF transaction is missing a valid date, description, debit, credit or balance.');
          }
          if (debit === 0 && credit === 0 && /opening balance/i.test(description)) continue;
          if ((debit > 0) === (credit > 0)) {
            throw new Error('A UBL PDF transaction must have exactly one non-zero debit or credit amount.');
          }
          pending = { date, description, amount: (debit > 0 ? -debit : credit).toString() };
        } else if (pending && rawDescription.trim() &&
          columns.slice(2).every(value => !value.trim())) {
          pending.description += ' ' + rawDescription.trim();
        }
        continue;
      }
      if (unsupportedDate.test(line)) throw new Error('PDF dates must use YYYY-MM-DD or a month name.');
      const rawDate = datePrefix.exec(line)?.[0];
      if (!rawDate) continue;
      const date = parseDateInput(rawDate.replace(/\s+/g, '-').replace(/^(\d)-/, '0$1-'), 'DD-MMM-YYYY');
      const columns = line.split('\t');
      if (hasBalance && (columns.length !== 3 || !balanceAmount.test(columns[1]) || !balanceAmount.test(columns[2]))) {
        throw new Error('A PDF transaction is missing a distinct amount or running balance.');
      }
      const row = hasBalance ? columns[0] + ' ' + columns[1] : line;
      const fields = rowFields.exec(row.slice(rawDate.length));
      const amount = fields?.[2].replaceAll(',', '');
      if (!date || !fields || !amount || !Number.isFinite(Number(amount)) || Number(amount) === 0) {
        throw new Error('A PDF transaction row could not be read reliably. Export the statement as CSV instead.');
      }
      rows.push([date, fields[1], amount]);
    }
    flushPending();
  }
  if (rows.length === 1) {
    throw new Error('No supported text transactions in this PDF. Use a PDF with Date, Description and Amount columns, or export a CSV.');
  }
  return rows;
}
export async function readPdfTextPages(file: File): Promise<PdfTextChunk[][]> {
  if (file.size > 10_000_000) throw new Error('Choose a PDF no larger than 10 MB.');
  const [{ getDocument, GlobalWorkerOptions }, { default: workerUrl }] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  GlobalWorkerOptions.workerSrc = workerUrl;
  const task = getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > 100) throw new Error('Choose a statement with no more than 100 pages.');
    const pages: PdfTextChunk[][] = [];
    for (let index = 1; index <= pdf.numPages; index++) {
      const page = await pdf.getPage(index);
      const content = await page.getTextContent();
      pages.push(content.items.flatMap(item =>
        'str' in item ? [{ text: item.str, x: item.transform[4], y: item.transform[5] }] : [],
      ));
      page.cleanup();
    }
    return pages;
  } finally {
    await task.destroy();
  }
}

export async function readBankStatementPdf(file: File): Promise<string[][]> {
  return parseBankPdfStatement((await readPdfTextPages(file)).map(pdfStatementLines));
}
