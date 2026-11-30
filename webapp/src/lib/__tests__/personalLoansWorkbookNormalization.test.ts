// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { createEmptyPersonalLoansWorkbook } from '../../store/defaultPersonalLoansWorkbook';
import { netPositionByCurrency } from '../calc/personalLoansModule';
import { normalizePersonalLoansWorkbook } from '../personalLoansWorkbookNormalization';

describe('Personal Loans workbook hydration', () => {
  it('restores collections omitted by Realtime Database', () => {
    expect(normalizePersonalLoansWorkbook(null)).toEqual(createEmptyPersonalLoansWorkbook());
    expect(normalizePersonalLoansWorkbook({ _updated: '2026-11-30T00:00:00Z' })).toEqual(createEmptyPersonalLoansWorkbook());
  });

  it('preserves native valuation and backfills legacy repayments in chronological order', () => {
    const date = '2026-11-30';
    const legacy = { loanId: 'receivable', date, amount: 25 };
    const workbook = normalizePersonalLoansWorkbook({
      loans: [
        { id: 'receivable', person: 'Fixture A', direction: 'owed_to_me', currencyCode: 'QAR', principal: 100, date },
        { id: 'payable', person: 'Fixture B', direction: 'i_owe', currencyCode: 'PKR', principal: 200, date },
      ],
      repayments: [
        { ...legacy, time: '14:00', isPending: true },
        { ...legacy, time: '09:00' },
        { id: 'existing', seq: 5, loanId: 'payable', date, amount: 40 },
      ],
    });

    expect(workbook.repayments.map(repayment => repayment.seq)).toEqual([7, 6, 5]);
    expect(workbook.repayments[2].id).toBe('existing');
    expect(workbook.repayments[0].id).toBeTruthy();
    expect(workbook.repayments[1].id).toBeTruthy();
    expect(new Set(workbook.repayments.map(repayment => repayment.id)).size).toBe(3);
    expect(normalizePersonalLoansWorkbook(workbook)).toEqual(workbook);
    expect(netPositionByCurrency(workbook.loans, workbook.repayments)).toEqual({ QAR: 75, PKR: -160 });
  });
});
