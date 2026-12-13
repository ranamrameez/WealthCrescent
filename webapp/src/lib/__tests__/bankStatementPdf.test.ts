import { describe, expect, it } from 'vitest';
import { parseBankPdfStatement, pdfStatementLines } from '../bankStatementPdf';

describe('bank text PDF statement', () => {
  it('orders positioned text by row and column and preserves signed amounts', () => {
    const lines = pdfStatementLines([
      { text: 'Amount', x: 300, y: 100 },
      { text: 'Date', x: 15, y: 100 },
      { text: 'Description', x: 100, y: 99 },
      { text: '-1,250.05', x: 300, y: 80 },
      { text: 'Transfer', x: 100, y: 80 },
      { text: '1 Nov 2026', x: 15, y: 80 },
    ]);
    expect(parseBankPdfStatement([lines, ['Date Narration Amount', '2026-11-02 Deposit +20.00']])).toEqual([
      ['Date', 'Description', 'Amount'],
      ['2026-11-01', 'Transfer', '-1250.05'],
      ['2026-11-02', 'Deposit', '+20.00'],
    ]);
  });

  it('rejects statements without a supported text table', () => {
    expect(() => parseBankPdfStatement([[]])).toThrow(/No supported text/);
    expect(() => parseBankPdfStatement([['Date Description Amount Balance', '2026-11-01 Transfer 2.00 12.00']])).toThrow(/distinct amount/);
  });

  it('rejects ambiguous dates, malformed transactions and missing continuation headers', () => {
    expect(() => parseBankPdfStatement([['Date Description Amount', '01/11/2026 Transfer -10.00']])).toThrow(/month name/);
    expect(() => parseBankPdfStatement([['Date Description Amount', '2026-11-01 Transfer unclear']])).toThrow(/could not be read/);
    expect(() => parseBankPdfStatement([['Date Description Amount', '2026-11-01 Transfer -10.00'], ['2026-11-02 Deposit 20.00']])).toThrow(/missing/);
  });
});

it('uses positioned amount and balance fields, including when descriptions end in numbers', () => {
  const header = ['Date', 'Description', 'Amount', 'Balance'].map((text, i) => ({ text, x: i * 100, y: 100 }));
  const row = [
    { text: '2026-11-01', x: 0, y: 80 },
    { text: 'Transfer 867', x: 100, y: 80 },
    { text: '-123.45', x: 200, y: 80 },
    { text: '500.00', x: 300, y: 80 },
  ];
  expect(parseBankPdfStatement([pdfStatementLines([...header, ...row])])[1])
    .toEqual(['2026-11-01', 'Transfer 867', '-123.45']);
  expect(() => parseBankPdfStatement([pdfStatementLines([...header, ...row.filter(chunk => chunk.x !== 200)])]))
    .toThrow(/distinct amount/);
});


describe('UBL debit and credit PDF statements', () => {
  const ublHeader = 'DATE PARTICULARS INST. NO. DEBIT CREDIT BALANCE';

  it('uses positioned columns and joins wrapped particulars before producing signed amounts', () => {
    const positioned = pdfStatementLines([
      { text: 'DATE', x: 10, y: 100 },
      { text: 'PARTICULARS', x: 100, y: 100 },
      { text: 'INST. NO.', x: 200, y: 100 },
      { text: 'DEBIT', x: 280, y: 100 },
      { text: 'CREDIT', x: 360, y: 100 },
      { text: 'BALANCE', x: 440, y: 100 },
      { text: '08-Sep-2026', x: 10, y: 80 },
      { text: 'RAAST P2P FT FROM', x: 100, y: 80 },
      { text: 'MONAS', x: 160, y: 80 },
      { text: '0', x: 280, y: 80 },
      { text: '18,000', x: 360, y: 80 },
      { text: '18,029.57', x: 440, y: 80 },
      { text: 'JAZZCASH ACCT: PK48JCMA*********637 MSGID: 12345', x: 100, y: 65 },
    ]);
    expect(positioned[0]).toBe(ublHeader);
    expect(parseBankPdfStatement([positioned])).toEqual([
      ['Date', 'Description', 'Amount'],
      ['2026-09-08', 'RAAST P2P FT FROM MONAS JAZZCASH ACCT: PK48JCMA*********637 MSGID: 12345', '18000'],
    ]);
  });

  it('skips the opening balance and preserves debit/credit direction across repeated page headers', () => {
    expect(parseBankPdfStatement([
      [
        ublHeader,
        '06-Sep-2026\t** Opening Balance\t\t0\t0\t29.57',
        '08-Sep-2026\tRAAST P2P FT FROM MONAS\t\t0\t18,000\t18,029.57',
        '\tJAZZCASH ACCT: PK48JCMA*********637\t\t\t\t',
        '08-Sep-2026\tCASH WITHDRAWAL - ATM\t\t60,000\t0\t34,029.57',
      ],
      [
        ublHeader,
        '11-Sep-2026\tRAAST P2P FT FROM RANA\t\t0\t18,900\t35,000.57',
      ],
    ])).toEqual([
      ['Date', 'Description', 'Amount'],
      ['2026-09-08', 'RAAST P2P FT FROM MONAS JAZZCASH ACCT: PK48JCMA*********637', '18000'],
      ['2026-09-08', 'CASH WITHDRAWAL - ATM', '-60000'],
      ['2026-09-11', 'RAAST P2P FT FROM RANA', '18900'],
    ]);
  });


  it('accepts blank zero debit/credit cells and skips a blank opening-balance row', () => {
    expect(parseBankPdfStatement([[
      ublHeader,
      '06-Sep-2026\tOpening Balance\t\t-\t-\t29.57',
      '08-Sep-2026\tCash withdrawal\t\t60,000\t\t34,029.57',
      '09-Sep-2026\tCash deposit\t\t\t18,000\t52,029.57',
    ]])).toEqual([
      ['Date', 'Description', 'Amount'],
      ['2026-09-08', 'Cash withdrawal', '-60000'],
      ['2026-09-09', 'Cash deposit', '18000'],
    ]);
  });

  it('rejects malformed dated rows instead of silently dropping transactions', () => {
    expect(() => parseBankPdfStatement([[
      ublHeader,
      '08-Sep-2026\tIncomplete row',
    ]])).toThrow(/six statement columns/);
    expect(() => parseBankPdfStatement([[
      ublHeader,
      '08/09/2026\tUnsupported date\t\t0\t10\t20',
    ]])).toThrow(/YYYY-MM-DD or a month name/);
  });

  it('rejects ambiguous debit/credit rows rather than guessing their sign', () => {
    expect(() => parseBankPdfStatement([[
      ublHeader,
      '08-Sep-2026\tAmbiguous row\t\t100\t100\t200',
    ]])).toThrow(/exactly one non-zero debit or credit/);
  });
});
