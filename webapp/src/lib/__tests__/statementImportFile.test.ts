import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from 'vitest';
import { mappedStatementDate, parseStatementAmount, readStatementImportFile, statementColumnLabel, suggestStatementColumn } from '../statementImportFile';

describe('shared statement intake', () => {
  it('preserves quoted delimiters and maps reordered headers by name', async () => {
    const [headers, ...rows] = await readStatementImportFile(new File([
      'Payment Amount;Memo;Transaction_Date\n12.35;"food; shop";2026-11-26',
    ], 'statement.txt'));
    expect(rows).toEqual([['12.35', 'food; shop', '2026-11-26']]);
    expect(suggestStatementColumn(headers, 'date')).toBe('Transaction_Date');
    expect(suggestStatementColumn(headers, 'amount')).toBe('Payment Amount');
  });

  it('requires an explicit choice when date or amount headers are ambiguous', async () => {
    const [headers] = await readStatementImportFile(new File([
      'Date,Posting Date,Amount,Amount\n2026-11-26,2026-11-27,12.35,99',
    ], 'statement.csv'));
    expect(new Set(headers).size).toBe(4);
    expect(suggestStatementColumn(headers, 'date')).toBe('');
    expect(suggestStatementColumn(headers, 'amount')).toBe('');
  });

  it('suggests separate debit and credit columns and parses common amount formats', () => {
    expect(suggestStatementColumn(['Posting Date', 'Details', 'Debit Amount', 'Credit Amount'], 'debit')).toBe('Debit Amount');
    expect(suggestStatementColumn(['Posting Date', 'Details', 'Debit Amount', 'Credit Amount'], 'credit')).toBe('Credit Amount');
    expect(parseStatementAmount('1,234.56')).toBe(1234.56);
    expect(parseStatementAmount('1.234,56')).toBe(1234.56);
    expect(parseStatementAmount('(QAR 1,234.56)')).toBe(-1234.56);
    expect(parseStatementAmount('1.234,56-')).toBe(-1234.56);
    expect(parseStatementAmount('—')).toBe(0);
  });

  it('keeps JSON object keys aligned', async () => {
    expect(await readStatementImportFile(new File([
      '[{"date":"2026-11-26","amount":12.35},{"amount":-2,"category":"Grocery"}]',
    ], 'statement.json'))).toEqual([
      ['date', 'amount', 'category'], ['2026-11-26', '12.35', ''], ['', '-2', 'Grocery'],
    ]);
  });
});

it('keeps every source column available when no field matches', async () => {
  const [headers, ...rows] = await readStatementImportFile(new File([
    'Booked,Narrative,Movement\n2026-11-26,Grocery,-12.35',
  ], 'statement.csv'));
  for (const field of ['date', 'description', 'amount'] as const) {
    expect(suggestStatementColumn(headers, field)).toBe('');
  }
  expect(headers.map((column, index) => statementColumnLabel(column, index, rows))).toEqual([
    'Booked — 2026-11-26', 'Narrative — Grocery', 'Movement — -12.35',
  ]);
});

it('decodes a serial date only from the chosen workbook column', async () => {
  const bytes = zipSync({
    'xl/worksheets/sheet1.xml': strToU8('<worksheet><sheetData>' +
      '<row><c r="A1" t="inlineStr"><is><t>Booked</t></is></c><c r="B1" t="inlineStr"><is><t>Date</t></is></c></row>' +
      '<row><c r="A2"><v>2</v></c><c r="B2"><v>60</v></c></row></sheetData></worksheet>'),
  });
  const [headers, row] = await readStatementImportFile(new File([Uint8Array.from(bytes)], 'manual.xlsx'));
  expect(suggestStatementColumn(headers, 'date')).toBe('Date');
  expect(mappedStatementDate(row, headers.indexOf('Date'))).toBe('');
  expect(mappedStatementDate(row, headers.indexOf('Booked'))).toBe('1900-01-02');
  expect(row).toEqual(['2', '60']);
});

it.each(['csv', 'txt'])('keeps semicolon columns when a %s row omits its trailing memo', async extension => {
  const [headers, ...rows] = await readStatementImportFile(new File([
    'Booked;Movement;Narrative\n2026-11-26;12,35\n2026-11-27;5,00;Food',
  ], `statement.${extension}`));
  expect(headers).toEqual(['Booked', 'Movement', 'Narrative']);
  expect(rows).toEqual([['2026-11-26', '12,35'], ['2026-11-27', '5,00', 'Food']]);
});

it.each([';', '|'])('preserves a broker preamble before a %s-delimited table', async delimiter => {
  const header = ['Booked', 'Event', 'Value'];
  const event = ['26/11/2026', 'Trading Reward', '12.35'];
  const file = new File([
    ['Statement export', 'November 2026', header.join(delimiter), event.join(delimiter)].join('\n'),
  ], 'broker.csv');
  expect(await readStatementImportFile(file, { preserveHeaders: true })).toEqual([
    ['Statement export'], ['November 2026'], header, event,
  ]);
});
