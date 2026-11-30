// @vitest-environment node
import { expect, it } from 'vitest';
import type { EMIRepayment } from '../../types/emiWorkbook';
import { hydrateEmiWorkbook } from './emiWorkbookHydration';

it('provides an empty EMI workbook for an absent snapshot and handles older snapshots without repayments', () => {
  expect(hydrateEmiWorkbook(null)).toEqual({
    settings: { defaultCurrency: 'USD' },
    entries: [],
    repayments: [],
  });
  expect(hydrateEmiWorkbook({
    _updated: '2026-11-30T09:00:00Z',
    settings: { defaultCurrency: 'QAR' },
  })).toEqual({
    settings: { defaultCurrency: 'QAR' },
    entries: [],
    repayments: [],
  });
});

it('assigns IDs only to legacy EMI repayments and preserves exact payment data', () => {
  const legacy = {
    loanId: 'loan-1',
    month: 2,
    amount: 95.27,
    date: '2026-11-20',
    paymentOnly: true,
    source: 'manual',
  } satisfies Omit<EMIRepayment, 'id'>;
  const saved = { ...legacy, id: 'saved-id', month: 3, amount: 92.11 };
  const snapshot = { repayments: [legacy as EMIRepayment, saved] };
  const { repayments } = hydrateEmiWorkbook(snapshot);

  expect(repayments[0]).toEqual({ ...legacy, id: expect.any(String) });
  expect(repayments[0].id).toBeTruthy();
  expect(repayments[1]).toEqual(saved);
  expect(legacy).not.toHaveProperty('id');
});
