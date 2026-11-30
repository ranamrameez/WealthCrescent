import { readTabularXlsx } from './tabularXlsx';
import { parseCSV } from './csv';
import { parseDateInput, type DateFormat } from './format';
import { mappedStatementDate, readStatementImportFile } from './statementImportFile';
import type { Transaction, Transfer, Adjustment } from '../types/workbook';
import { QSE_TICKER_NAMES } from './stockData/qseSeed';

export type StatementRecord = (Transaction & { kind: 'trade' }) | (Transfer & { kind: 'transfer' }) | (Adjustment & { kind: 'adjustment' });
const brokerAliases: Record<string, string> = {
  vodafone: 'VFQS', 'qatar fuel': 'QFLS', mesaied: 'MPHC', mesaieed: 'MPHC',
  'techno q': 'TQES', 'rayyan b': 'MARK', qib: 'QIBK', 'lesha bank': 'QFBQ',
  'industries qatar': 'IQCD', gwc: 'GWCS', 'gulf warehousing company': 'GWCS',
  'qatar german med': 'QGMD', 'qatar german medical devices': 'QGMD',
  'qatar german for medical devices': 'QGMD', 'qatari german co for medical devices': 'QGMD',
};
const normalizeStock = (value: string) => value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

function stockResolver(catalog: Record<string, string>) {
  const entries = Object.entries({ ...QSE_TICKER_NAMES, ...catalog });
  const symbols = new Set([...entries.map(([ticker]) => ticker.toUpperCase()), ...Object.values(brokerAliases)]);
  const names = new Map<string, Set<string>>();
  for (const [name, ticker] of [...entries.map(([ticker, name]) => [name, ticker.toUpperCase()]), ...Object.entries(brokerAliases)]) {
    const key = normalizeStock(name);
    const matches = names.get(key) ?? new Set<string>();
    matches.add(ticker);
    names.set(key, matches);
  }
  return (unit: string) => {
    const lookup = (text: string) => symbols.has(text.trim().toUpperCase())
      ? new Set([text.trim().toUpperCase()]) : names.get(normalizeStock(text)) ?? new Set<string>();
    const exact = lookup(unit);
    if (exact.size === 1) return [...exact][0];
    if (exact.size > 1) return undefined;
    const parts = unit.split(/\s+[-–—]\s+|[()/|]/).map(part => part.trim()).filter(Boolean);
    if (!parts.some(part => symbols.has(part.toUpperCase()))) return undefined;
    const combined = new Set(parts.flatMap(part => [...lookup(part)]));
    return combined.size === 1 ? [...combined][0] : undefined;
  };
}

type StatementTrade = Extract<StatementRecord, { kind: 'trade' }>;
interface StatementConflict { existing: StatementRecord[]; message: string; }
interface StatementOptions { tickerNames?: Record<string, string>; reviewTrades?: boolean; exactTradeRows?: boolean; }
export const THE_GROUP_FIELDS = ['Date', 'Type', 'Count', 'Unit', 'Price', 'Amount'] as const;
export type TheGroupField = typeof THE_GROUP_FIELDS[number];
export const findTheGroupHeader = (table: string[][]) => table.findIndex(row =>
  THE_GROUP_FIELDS.every((field, index) => row[index]?.trim().toLowerCase() === field.toLowerCase()));

export async function readTheGroupImportTable(file: File): Promise<string[][]> {
  if (/\.pdf$/i.test(file.name)) {
    const { readPdfTextPages } = await import('./bankStatementPdf');
    const { extractStatementPdfTable, extractMappablePdfTable } = await import('./statementPdfTable');
    const pages = await readPdfTextPages(file);
    try { return extractStatementPdfTable(pages, 'qse'); }
    catch { return extractMappablePdfTable(pages); }
  }
  return readStatementImportFile(file, { preserveHeaders: true, deferWorkbookDates: true });
}

export function mapTheGroupColumns(table: string[][], headerIndex: number, columns: Partial<Record<TheGroupField, number>>, dateFormat: DateFormat): string[][] {
  const assigned = Object.values(columns);
  if (['Date', 'Type', 'Amount'].some(field => columns[field as TheGroupField] === undefined) || new Set(assigned).size !== assigned.length) {
    throw new Error('Choose different columns for Date, Type and Amount, plus Count, Unit and Price for trades.');
  }
  return [
    ...table.slice(0, headerIndex).map(() => []),
    [...THE_GROUP_FIELDS, ...(table[headerIndex].some(cell => /^due balance$/i.test(cell.trim())) ? ['Due Balance'] : [])],
    ...table.slice(headerIndex + 1).map(row => THE_GROUP_FIELDS.map(field => {
      const index = columns[field];
      if (index === undefined) return '';
      const original = row[index]?.trim() ?? '';
      if (field !== 'Date' || !original) return original;
      const iso = parseDateInput(mappedStatementDate(row, index), dateFormat);
      return iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : original === "ⓘ" ? original : `Unrecognized date: ${original}`;
    })),
  ];
}

export function readStatementXlsx(bytes: Uint8Array): string[][] {
  const workbook = readTabularXlsx(bytes);
  const rows = workbook.sheets[0]?.rows ?? [];
  const header = rows.findIndex(row => row[0]?.trim().toLowerCase() === 'date' && row[1]?.trim().toLowerCase() === 'type' && row[2]?.trim().toLowerCase() === 'count');
  if (header < 0) return rows;
  return rows.map((row, index) => {
    if (index <= header || !/^\d+(?:\.\d+)?$/.test(row[0]?.trim() ?? '')) return row;
    const serial = Math.floor(Number(row[0]));
    const modern = workbook.dateSystem === '1904';
    if (serial < (modern ? 0 : 1) || serial > 2_957_000 || (!modern && serial === 60)) {
      throw new Error(`Statement row ${index + 1}: invalid workbook date.`);
    }
    const epoch = modern ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, serial < 60 ? 31 : 30);
    const [year, month, day] = new Date(epoch + serial * 86_400_000).toISOString().slice(0, 10).split('-');
    return [`${day}/${month}/${year}`, ...row.slice(1)];
  });
}
export function parseTheGroupStatement(table: string[][], existing: StatementRecord[] = [], options: StatementOptions = {}) {
  const resolveStock = stockResolver(options.tickerNames ?? {});
  const header = table.findIndex(row => row[0]?.trim().toLowerCase() === 'date' && row[1]?.trim().toLowerCase() === 'type' && row[2]?.trim().toLowerCase() === 'count');
  if (header < 0) throw new Error('Expected The Group Cash statement columns: Date, Type, Count, Unit, Price, Amount.');
  const records: StatementRecord[] = [];
  const unreadableDateRows: number[] = [];
  const itemizedCash = table[header].some(cell => /^due balance$/i.test(cell.trim()));
  const attachedFeeRows = new Set<number>();

  const numeric = (value: string | undefined) => value?.trim() ? Number(value.replace(/,/g, '')) : NaN;
  for (const [index, row] of table.slice(header + 1).entries()) {
    if (attachedFeeRows.has(index)) continue;
    const dateCell = row[0]?.trim();
    const type = row[1]?.trim().toLowerCase();
    if (!dateCell) {
      if (type === 'buy' || type === 'sell') {
        // Older exports repeat a dated trade as an undated detail row.
        const prior = table[header + index];
        const repeatsTrade = /^(\d{2})\/(\d{2})\/(\d{4})$/.test(prior?.[0]?.trim() ?? '') &&
          prior[1]?.trim().toLowerCase() === type &&
          [2, 3, 4, 5].every(column => (prior[column]?.trim() ?? '') === (row[column]?.trim() ?? ''));
        if (!repeatsTrade) unreadableDateRows.push(header + index + 2);
      } else if (type === 'trading reward') {
        unreadableDateRows.push(header + index + 2);
      }
      continue;
    }
    if (dateCell === 'ⓘ') continue;
    const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(dateCell);
    if (!match) {
      if (row[1]?.trim() || /^\d{1,4}[-/.]\d/.test(dateCell)) unreadableDateRows.push(header + index + 2);
      continue;
    }
    const date = `${match[3]}-${match[2]}-${match[1]}`;
    const parsedDate = new Date(date);
    if (!Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) throw new Error(`Statement row ${header + index + 2}: invalid date.`);
    if (type === 'open balance' || type === 'close balance') continue;
    if (type === 'commission') {
      const prior = table[header + index];
      const trade = records.at(-1);
      const amount = numeric(row[5]);
      if (!trade || trade.kind !== 'trade' || prior?.[0]?.trim() !== dateCell ||
          !['buy', 'sell'].includes(prior[1]?.trim().toLowerCase()) || !Number.isFinite(amount) || amount > 0) {
        throw new Error(`Statement row ${header + index + 2}: commission must follow a same-day trade and have a valid charge amount.`);
      }
      trade.feeOverride = Math.abs(amount);
      continue;
    }
    if (type === 'trading reward') {
      const amount = numeric(row[5]);
      if (!row[5]?.trim() || !Number.isFinite(amount) || amount < 0) throw new Error(`Invalid reward on ${date}.`);
      records.push({ kind: 'adjustment', date, amount, note: 'Trading reward', timezone: 'Asia/Qatar' });
      continue;
    }
    if (type === 'buy' || type === 'sell') {
      const unit = row[3]?.trim() ?? '';
      const ticker = resolveStock(unit);
      if (!ticker) throw new Error(`Unknown statement stock: ${unit}. No records were imported.`);
      const shares = numeric(row[2]), price = numeric(row[4]);
      if (!Number.isFinite(shares) || !Number.isFinite(price) || !(shares > 0) || !(price > 0)) throw new Error(`Invalid shares/price on statement row ${header + index + 2}.`);
      records.push({ kind: 'trade', date, ticker, action: type === 'buy' ? 'BUY' : 'SELL', shares, price, timezone: 'Asia/Qatar' });
    } else if (type === 'swift tr. from' || type === 'electronic transfer' || type === 'acc. transfer') {
      const details = [];
      for (const detail of table.slice(header + index + 2, header + index + 4)) {
        if (detail[0]?.trim()) break;
        details.push(detail);
      }
      const grossRow = details.find(detail => detail[1]?.trim().toLowerCase() === type);
      const feeRow = details.find(detail => detail !== grossRow && detail[1]?.trim().toLowerCase() === 'electronic transfer');
      const net = numeric(row[5]);
      const next = table[header + index + 2];
      const nextAmount = numeric(next?.[5]);
      // The itemized export lists gross movement and its charge as dated rows.
      const itemizedFee = itemizedCash && !details.length &&
        (type === 'swift tr. from' || type === 'acc. transfer') &&
        next?.[0]?.trim() === dateCell && next[1]?.trim().toLowerCase() === 'electronic transfer' && nextAmount < 0;
      if (itemizedFee) attachedFeeRows.add(index + 1);
      const gross = Math.abs(grossRow ? numeric(grossRow[5]) : net);
      const fee = itemizedFee ? -nextAmount : feeRow ? Math.abs(numeric(feeRow[5])) : grossRow ? Math.abs(net - numeric(grossRow[5])) : 0;
      const direction = (grossRow ? numeric(grossRow[5]) : net) < 0 ? 'WITHDRAWAL' : 'DEPOSIT';
      if (!row[5]?.trim() || !Number.isFinite(net) || !Number.isFinite(gross) || gross <= 0 || !Number.isFinite(fee) || fee > gross) {
        throw new Error(`Invalid transfer amounts on ${date}.`);
      }
      records.push({ id: crypto.randomUUID(), kind: 'transfer', date, type: direction, gross, fee, description: row[1], timezone: 'Asia/Qatar' });
    } else throw new Error(`Unsupported statement event: ${row[1]}. No records were imported.`);
  }
  if (!records.length) throw new Error('The statement contains no supported records.');
  // Reconcile quantities without moving separated same-price fills across sells.
  // Corrections keep stable IDs so transfer/lot links survive repeated imports.
  const trades = existing.filter((r): r is Transaction & { kind: 'trade' } => r.kind === 'trade' && !r.isPending);
  const tickerOf = (r: Transaction) => resolveStock(r.ticker) ?? r.ticker;
  const key = (r: Transaction) => JSON.stringify([r.date, tickerOf(r), r.action, r.price]);
  const groups = new Map<string, Array<Transaction & { kind: 'trade' }>>();
  for (const row of records) if (row.kind === 'trade') groups.set(key(row), [...(groups.get(key(row)) ?? []), row]);
  const total = (list: Transaction[]) => list.reduce((sum, r) => sum + r.shares, 0);
  const replacements = new Map<StatementRecord, StatementRecord[]>();
  const used = new Set<StatementRecord>();
  const priceCorrections: string[] = [];
  const conflicts = new Map<StatementRecord, StatementConflict>();
  const markConflict = (group: StatementTrade[], matches: StatementTrade[], message: string) => {
    if (!options.reviewTrades) throw new Error(message);
    for (const row of group) conflicts.set(row, { existing: matches, message });
  };
  const statementValues = new Map<StatementRecord, StatementRecord>();
  if (options.exactTradeRows) {
    for (const [groupKey, group] of groups) {
      const candidates = trades.filter(trade => key(trade) === groupKey);
      for (const row of group) {
        const match = candidates.find(trade => !used.has(trade) && trade.shares === row.shares);
        if (match) {
          used.add(match);
          replacements.set(row, [match]);
          statementValues.set(match, row);
        }
      }
    }
  }
  if (options.exactTradeRows) {
    const dayKey = (row: Transaction) => JSON.stringify([row.date, tickerOf(row), row.action]);
    const unmatched = records.filter((row): row is StatementTrade => row.kind === 'trade' && !replacements.has(row));
    for (const row of unmatched) {
      if (unmatched.filter(other => dayKey(other) === dayKey(row)).length !== 1) continue;
      const candidates = trades.filter(trade => !used.has(trade) && dayKey(trade) === dayKey(row));
      if (candidates.length !== 1) continue;
      const [match] = candidates;
      used.add(match);
      replacements.set(row, [match]);
      statementValues.set(match, row);
    }
  }
  for (const [k, group] of options.exactTradeRows ? [] : groups) {
    const first = group[0];
    let matches = trades.filter(r => key(r) === k && !used.has(r));
    if (!matches.length) {
      // Only a unique same-day, same-size candidate can be a price correction.
      const candidates = trades.filter(r => !used.has(r) && r.date === first.date && tickerOf(r) === first.ticker && r.action === first.action && !groups.has(key(r)));
      const shares = total(group);
      const ambiguousPrice = options.reviewTrades && [...groups.values()].some(other => other !== group &&
        other[0].date === first.date && other[0].ticker === first.ticker && other[0].action === first.action &&
        total(other) === shares && !trades.some(trade => key(trade) === key(other[0])));
      if (candidates.length === 1 && candidates[0].shares === shares && !ambiguousPrice) {
        matches = [{ ...candidates[0], price: first.price }];
        used.add(candidates[0]);
        priceCorrections.push(`${first.ticker} ${first.date}: ${candidates[0].price} → ${first.price} (${shares} shares)`);
      } else {
        if (candidates.length) {
          markConflict(group, candidates, `Existing ${first.ticker} trades on ${first.date} need manual price or quantity reconciliation.`);
          continue;
        }
        if (options.reviewTrades) {
          const pending = existing.filter((row): row is StatementTrade => row.kind === 'trade' && !!row.isPending && key(row) === k);
          if (pending.length) markConflict(group, pending, `A pending ${first.ticker} trade matches this date, side and price. Review its settlement with Modify.`);
        }
        continue;
      }
    }
      if (options.reviewTrades && group.length === 1 && matches.length === 1 && matches[0].id) {
      replacements.set(first, [{ ...matches[0], ticker: first.ticker, shares: first.shares }]);
      used.add(matches[0]);
      continue;
    }
    const available = [...matches];
    const exact = group.map(row => {
      const index = available.findIndex(r => r.shares === row.shares);
      return index < 0 ? undefined : available.splice(index, 1)[0];
    });
    if (Math.abs(total(matches) - total(group)) > 1e-7) {
      if (options.reviewTrades) {
        group.forEach((row, i) => {
          if (exact[i]) replacements.set(row, [exact[i]]);
        });
        matches.forEach(row => used.add(row));
        if (!available.length || exact.every(Boolean)) continue;
        markConflict(group.filter((_, i) => !exact[i]), available, `Overlapping fills for ${first.ticker} on ${first.date}: existing and statement quantities differ.`);
      } else {
        markConflict(group, matches, `Overlapping fills for ${first.ticker} on ${first.date}: existing and statement quantities differ.`);
      }
      continue;
    }
    if (exact.every(Boolean)) {
      group.forEach((row, i) => replacements.set(row, [exact[i]!]));
    } else {
      const from = records.indexOf(first), to = records.indexOf(group[group.length - 1]);
      if (records.slice(from, to + 1).some(r => r.kind === 'trade' && tickerOf(r) === first.ticker && key(r) !== k)) {
        markConflict(group, matches, `Combined ${first.ticker} fills cross other trades on ${first.date}. Split them with Modify to preserve cost basis.`);
        continue;
      }
      replacements.set(first, matches);
      group.slice(1).forEach(row => replacements.set(row, []));
    }
    matches.forEach(row => used.add(row));
  }
  const cashKey = (row: StatementRecord) => JSON.stringify([row.kind, row.date, row.kind === 'transfer' ? row.type : '']);
  const cashAmount = (row: StatementRecord) => row.kind === 'transfer' ? row.gross : row.kind === 'adjustment' ? row.amount : NaN;
  const cashRows = records.filter(row => row.kind !== 'trade');
  const cashExisting = existing.filter(row => row.kind === 'transfer' ||
    (row.kind === 'adjustment' && /trading reward/i.test(row.note ?? '')));
  const matchCash = (row: StatementRecord, match: StatementRecord) => {
    used.add(match);
    const replacement = { ...match };
    replacements.set(row, [replacement]);
    statementValues.set(replacement, row);
  };
  // Reserve exact matches before considering rounded values or same-day differences.
  for (const rounded of [false, true]) {
    for (const row of cashRows) {
      if (replacements.has(row)) continue;
      const amount = cashAmount(row);
      const match = cashExisting.find(candidate => {
        if (used.has(candidate) || cashKey(candidate) !== cashKey(row)) return false;
        const stored = cashAmount(candidate);
        return rounded ? Number.isInteger(amount) && Math.round(stored) === amount : stored === amount;
      });
      if (match) matchCash(row, match);
    }
  }
  for (const row of cashRows) {
    if (replacements.has(row)) continue;
    const candidates = cashExisting.filter(candidate => !used.has(candidate) && cashKey(candidate) === cashKey(row));
    if (!candidates.length) continue;
    const unmatched = cashRows.filter(other => !replacements.has(other) && cashKey(other) === cashKey(row));
    if (candidates.length === 1 && unmatched.length === 1) matchCash(row, candidates[0]);
    else {
      const message = `Multiple cash events on ${row.date} need manual reconciliation before importing this row.`;
      if (!options.reviewTrades) throw new Error(message);
      conflicts.set(row, { existing: candidates, message });
    }
  }
  const counters = new Map<string, number>();
  const pendingConflicts: Record<number, StatementConflict> = {};
  const incomingValues: Record<number, StatementRecord> = {};
  const reconciled = records.flatMap(row => replacements.get(row) ?? [row]).map((row, index) => {
    const original = statementValues.get(row);
    if (original) incomingValues[index] = original;
    const conflict = conflicts.get(row);
    if (conflict) pendingConflicts[index] = conflict;
    if (row.kind === 'trade') row = { ...row, ticker: tickerOf(row) };
    const accountingOrder = (counters.get(row.date) ?? 0) + 1;
    counters.set(row.date, accountingOrder);
    return { ...row, accountingOrder };
  });
  return { records: reconciled, incomingValues, unreadableDateRows, conflicts: pendingConflicts, warning: `Statement order is retained. ${priceCorrections.length} uniquely matched trade prices corrected. Cash amounts and commissions may be rounded. Existing cash values are retained when matched, and unmatched cash events use statement values.` };
}
export const parseTheGroupCsv = (text: string, existing?: StatementRecord[]) => parseTheGroupStatement(parseCSV(text), existing);
