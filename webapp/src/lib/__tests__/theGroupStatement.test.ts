import { describe, expect, it } from 'vitest';
import { strToU8, zipSync } from 'fflate';
import { parseTheGroupStatement, readStatementXlsx } from '../theGroupStatement';
const header = ['Date', 'Type', 'Count', 'Unit', 'Price', 'Amount', 'Due Balance', 'Balance'];
describe('The Group Cash statement', () => {
  it('reads XLSX values and blank shared strings without inventing content', () => {
    const bytes = zipSync({
      'xl/sharedStrings.xml': strToU8('<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><si><t>Date</t></si></sst>'),
      'xl/worksheets/sheet1.xml': strToU8('<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v></v></c><c r="F1"><v>-10</v></c></row></sheetData></worksheet>'),
    });
    const rows = readStatementXlsx(bytes);
    expect(rows[0][0]).toBe('Date'); expect(rows[0][1]).toBe(''); expect(rows[0][5]).toBe('-10');
  });
  it('uses price/quantity and transfer breakdowns and rounded rewards, skipping commission detail rows', () => {
    const result = parseTheGroupStatement([header,
      ['15/10/2026', 'Buy', '2', 'Qatar Fuel', '12.24', '-25'],
      ['', 'Buy', '2', 'Qatar Fuel', '12.24', '-25'], ['', 'Commission', '', '', '', '-1'],
      ['15/10/2026', 'SWIFT TR. FROM', '', '', '', '6000'],
      ['', 'SWIFT TR. FROM', '', '', '', '6010'], ['', 'Electronic Transfer', '', '', '', '-10'],
      ['15/10/2026', 'Trading Reward', '', '', '', '1'],
    ]);
    expect(result.unreadableDateRows).toEqual([]);
    expect(result.records).toHaveLength(3);
    expect(result.records[0]).toMatchObject({ ticker: 'QFLS', shares: 2, price: 12.24, action: 'BUY' });
    expect(result.records[1]).toMatchObject({ gross: 6010, fee: 10 });
    expect(result.records[2]).toMatchObject({ kind: 'adjustment', amount: 1 });
  });
  it('preserves combined fills and stable IDs on repeated import', () => {
    const existing = [{ kind: 'trade' as const, id: 'buy', date: '2026-10-14', ticker: 'QFLS', action: 'BUY' as const, shares: 2, price: 11.8 }];
    const result = parseTheGroupStatement([header, ['14/10/2026', 'Buy', '1', 'Qatar Fuel', '11.8'], ['14/10/2026', 'Buy', '1', 'Qatar Fuel', '11.8']], existing);
    expect(result.records).toEqual([{ ...existing[0], accountingOrder: 1 }]);
  });
  it('rejects ambiguous overlaps, invalid dates, unknown stocks ', () => {
    const existing = [{ kind: 'trade' as const, id: 'buy', date: '2026-10-14', ticker: 'QFLS', action: 'BUY' as const, shares: 2, price: 11.8 }];
    expect(() => parseTheGroupStatement([header, ['14/10/2026', 'Buy', '3', 'Qatar Fuel', '11.8']], existing)).toThrow(/quantities differ/);
    expect(() => parseTheGroupStatement([header, ['31/02/2026', 'Buy', '3', 'Qatar Fuel', '11.8']])).toThrow(/invalid date/);
    expect(() => parseTheGroupStatement([header, ['14/10/2026', 'Buy', '3', 'Unknown', '11.8']])).toThrow(/Unknown statement stock/);
    expect(parseTheGroupStatement([header, ['15/10/2026', 'Buy', '2', 'Qatar Fuel', '11.8']], existing).records[0]).toMatchObject({ date: '2026-10-15', shares: 2 });
  });
});

it('keeps separated equal-price buys in statement order and retains fee overrides', () => {
  const statement = [header,
    ['01/11/2026', 'Buy', '10', 'QIB', '20'],
    ['01/11/2026', 'Sell', '10', 'QIB', '21'],
    ['01/11/2026', 'Buy', '10', 'QIB', '20'],
  ];
  const initial = parseTheGroupStatement(statement).records;
  expect(initial.map(r => r.kind === 'trade' ? r.action : '')).toEqual(['BUY', 'SELL', 'BUY']);
  const existing = initial.map((r, i) => ({ ...r, id: String(i), ...(r.kind === 'trade' ? { feeOverride: 0.1 } : {}) }));
  expect(parseTheGroupStatement(statement, existing).records).toEqual(existing);
  expect(() => parseTheGroupStatement(statement, [{ kind: 'trade', id: 'combined', date: '2026-11-01', ticker: 'QIBK', action: 'BUY', shares: 20, price: 20 }])).toThrow(/cross other trades/);
});
it('corrects a unique price without adding a duplicate trade and preserves exact rewards', () => {
  const statement = [header, ['01/11/2026', 'Sell', '601', 'Rayyan B', '1.835'], ['01/11/2026', 'Trading Reward', '', '', '', '0']];
  const existing = [
    { kind: 'trade' as const, id: 'sale', date: '2026-11-01', ticker: 'MARK', action: 'SELL' as const, shares: 601, price: 1.836, feeOverride: 3 },
    { kind: 'adjustment' as const, id: 'reward', date: '2026-11-01', amount: 0.34, note: 'Trading reward' },
  ];
  const result = parseTheGroupStatement(statement, existing);
  expect(result.records).toHaveLength(2);
  expect(result.records[0]).toMatchObject({ id: 'sale', price: 1.835, feeOverride: 3 });
  expect(result.records[1]).toMatchObject({ id: 'reward', amount: 0.34 });
  expect(parseTheGroupStatement(statement, result.records).records).toEqual(result.records);
});
it('does not collapse two new same-day deposits', () => {
  const deposit = [['01/11/2026', 'SWIFT TR. FROM', '', '', '', '90'], ['', 'SWIFT TR. FROM', '', '', '', '100'], ['', 'Electronic Transfer', '', '', '', '-10']];
  expect(parseTheGroupStatement([header, ...deposit, ...deposit]).records).toHaveLength(2);
});
it('matches same-day deposits by amount and keeps their precise stored gross and fee', () => {
 const deposit = (gross: string) => [['01/11/2026', 'SWIFT TR. FROM', '', '', '', '90'], ['', 'SWIFT TR. FROM', '', '', '', gross], ['', 'Electronic Transfer', '', '', '', '-10']];
 const rows = [header,...deposit('100'),...deposit('200')];
 const existing = [{kind:'transfer' as const,id:'a',date:'2026-11-01',type:'DEPOSIT' as const,gross:100.12,fee:10.01},{kind:'transfer' as const,id:'b',date:'2026-11-01',type:'DEPOSIT' as const,gross:200.23,fee:10.02}];
 const parsed = parseTheGroupStatement(rows,existing).records;
 expect(parsed).toHaveLength(2);
 expect(parsed[0]).toMatchObject({id:'a',gross:100.12,fee:10.01});
 expect(parsed[1]).toMatchObject({id:'b',gross:200.23,fee:10.02});
 expect(parseTheGroupStatement(rows,parsed).records).toEqual(parsed);
});

it('resolves broker aliases, public ticker names and combined symbol/name labels', () => {
  const table = [header,
    ['17/11/2026', 'Buy', '5', ' GWC ', '1'],
    ['17/11/2026', 'Buy', '5', 'Qatar German Med.', '2'],
    ['17/11/2026', 'Buy', '5', 'Qatari German Co. for Medical Devices (QGMD)', '3'],
    ['17/11/2026', 'Buy', '5', 'GWCS - Gulf Warehousing', '4'],
    ['17/11/2026', 'Buy', '5', 'Example   Leasing, Co.', '5'],
  ];
  const result = parseTheGroupStatement(table, [], { tickerNames: { EXMP: 'Example Leasing Co' } });
  expect(result.records.map(record => record.kind === 'trade' && record.ticker)).toEqual(['GWCS', 'QGMD', 'QGMD', 'GWCS', 'EXMP']);
  expect(() => parseTheGroupStatement([header, ['17/11/2026', 'Buy', '5', 'Qatar German Med (GWCS)', '2']])).toThrow('Unknown statement stock');
});

it('distinguishes imported exact fills from additional identical fills in trade review', () => {
  const existing = [{ kind: 'trade' as const, id: 'old', date: '2026-10-14', ticker: 'GWCS', action: 'BUY' as const, shares: 2, price: 1.8 }];
  const fill = ['14/10/2026', 'Buy', '2', 'GWC', '1.8'];
  const result = parseTheGroupStatement([header, fill, fill], existing, { reviewTrades: true });
  expect(result.conflicts).toEqual({});
  expect(result.records).toMatchObject([{ id: 'old', ticker: 'GWCS' }, { ticker: 'GWCS' }]);
  expect(result.records[1].id).toBeUndefined();
});

it('exposes ambiguous prices beside independent additions during trade review', () => {
  const existing = [{ kind: 'trade' as const, id: 'old', date: '2026-10-14', ticker: 'GWCS', action: 'BUY' as const, shares: 2, price: 1.8 }];
  const result = parseTheGroupStatement([header,
    ['14/10/2026', 'Buy', '2', 'GWC', '1.9'],
    ['14/10/2026', 'Buy', '2', 'GWC', '2'],
    ['14/10/2026', 'Buy', '2', 'Qatar German Med', '4'],
    ['14/10/2026', 'SWIFT TR. FROM', '', '', '', '90'],
  ], existing, { reviewTrades: true });
  expect(Object.keys(result.conflicts)).toEqual(['0', '1']);
  expect(result.records).toHaveLength(4);
  expect(result.records[2]).toMatchObject({ ticker: 'QGMD' });
  expect(result.records[3]).toMatchObject({ kind: 'transfer', gross: 90, fee: 0 });
});

it('reserves exact cash matches before pairing same-day differences and exposes workbook values', () => {
  const result = parseTheGroupStatement([header,
    ['18/11/2026', 'Trading Reward', '', '', '', '1'],
    ['18/11/2026', 'Trading Reward', '', '', '', '1.2'],
    ['18/11/2026', 'Acc. Transfer', '', '', '', '-110'],
    ['', 'Acc. Transfer', '', '', '', '-100'],
    ['', 'Electronic Transfer', '', '', '', '-10'],
  ], [
    { kind: 'adjustment', id: 'exact', date: '2026-11-18', amount: 1.2, note: 'Trading reward' },
    { kind: 'adjustment', id: 'manual', date: '2026-11-18', amount: 0.3, note: 'Trading reward' },
    { kind: 'transfer', id: 'cash', date: '2026-11-18', type: 'WITHDRAWAL', gross: 100.2, fee: 9.9 },
  ], { reviewTrades: true });
  expect(result.conflicts).toEqual({});
  expect(result.records).toMatchObject([
    { id: 'manual', amount: 0.3 },
    { id: 'exact', amount: 1.2 },
    { id: 'cash', gross: 100.2, fee: 9.9 },
  ]);
  expect(result.incomingValues).toMatchObject({
    0: { amount: 1 },
    2: { type: 'WITHDRAWAL', gross: 100, fee: 10 },
  });
});

it('imports an identical next-day fill when the previous date has its own match', () => {
  const existing = [{ kind: 'trade' as const, id: 'previous', date: '2026-11-11', ticker: 'QIBK', action: 'BUY' as const, shares: 20, price: 21.75 }];
  const result = parseTheGroupStatement([header,
    ['12/11/2026', 'Buy', '20', 'QIB', '21.75'],
    ['11/11/2026', 'Buy', '20', 'QIB', '21.75'],
  ], existing, { reviewTrades: true });
  expect(result.conflicts).toEqual({});
  expect(result.records.find(row => row.date === '2026-11-11')?.id).toBe('previous');
  expect(result.records.find(row => row.date === '2026-11-12')).toMatchObject({ shares: 20, price: 21.75 });
  expect(result.records.find(row => row.date === '2026-11-12')?.id).not.toBe('previous');
});

it('reads opening and closing balances, itemized commissions and dated transfer charges', () => {
  const { records } = parseTheGroupStatement([
    ['Date', 'Type', 'Count', 'Unit', 'Price', 'Amount', 'Due Balance', 'Balance'],
    ['17/11/2026', 'Open Balance', '', '', '', '', '', '0'],
    ['17/11/2026', 'SWIFT TR. FROM', '', '', '', '100'],
    ['17/11/2026', 'Electronic Transfer', '', '', '', '-2'],
    ['17/11/2026', 'Buy', '4', 'GWC', '8', '-32'],
    ['17/11/2026', 'Commission', '', '', '', '-1.25'],
    ['17/11/2026', 'Close Balance', '', '', '', '', '', '64.75'],
  ]);
  expect(records).toMatchObject([
    { kind: 'transfer', gross: 100, fee: 2, type: 'DEPOSIT' },
    { kind: 'trade', ticker: 'GWCS', shares: 4, feeOverride: 1.25 },
  ]);
});

it('flags undated trade and reward events while allowing repeated trade details', () => {
  const result = parseTheGroupStatement([header,
    ['17/11/2026', 'Buy', '4', 'GWC', '8', '-32'],
    ['', 'Buy', '4', 'GWC', '8', '-32'],
    ['', 'Commission', '', '', '', '-1'],
    ['', 'Buy', '8', 'GWC', '8', '-64'],
    ['', 'Trading Reward', '', '', '', '1'],
  ]);
  expect(result.records).toHaveLength(1);
  expect(result.unreadableDateRows).toEqual([5, 6]);
});
