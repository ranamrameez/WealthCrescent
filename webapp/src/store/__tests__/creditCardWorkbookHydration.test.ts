// @vitest-environment node

import { afterEach, expect, it, vi } from 'vitest';
import { hydrateCreditCardWorkbook } from '../defaultCreditCardWorkbook';
import type { CreditCardTransaction } from '../../types/creditCard';

afterEach(() => vi.useRealTimers());

it('hydrates an absent or empty workbook without any browser state', () => {
  expect(hydrateCreditCardWorkbook(null)).toEqual({ cards: [], transactions: [] });
  expect(hydrateCreditCardWorkbook({})).toEqual({ cards: [], transactions: [] });
});

it('preserves stored amounts and metadata while filling missing chronology', () => {
  vi.useFakeTimers();
  const now = '2026-11-30T12:00:00.000Z';
  vi.setSystemTime(new Date(now));
  const saved: CreditCardTransaction = {
    id: 'saved', cardId: 'card-a', date: '2026-11-10', kind: 'charge', amount: 15.75,
    description: 'Synthetic charge', timestamp: '2026-11-10T15:00:00.000Z', seq: 17,
  };
  const later = { ...saved, id: 'later', date: '2026-11-09', seq: undefined, timestamp: undefined };
  const earlier = { ...later, id: 'earlier', cardId: 'card-b', date: '2026-11-08', amount: 24.6 };
  const transactions = [later, saved, earlier];
  const hydrated = hydrateCreditCardWorkbook({ transactions });
  expect(hydrated.transactions).toEqual([
    { ...later, timestamp: now, seq: 19 },
    saved,
    { ...earlier, timestamp: now, seq: 18 },
  ]);
  expect(hydrateCreditCardWorkbook(hydrated)).toEqual(hydrated);
  expect(transactions[0].seq).toBeUndefined();
});
