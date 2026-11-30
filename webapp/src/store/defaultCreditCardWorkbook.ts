import { toInstantMs } from '../lib/datetime';
import { backfillSeq } from '../lib/seq';
import type { CreditCardTransaction, CreditCardWorkbook } from '../types/creditCard';

export function createEmptyCreditCardWorkbook(): CreditCardWorkbook {
  return { cards: [], transactions: [] };
}

export function withCreditCardTransactionTimestamp(tx: CreditCardTransaction): CreditCardTransaction {
  return { ...tx, timestamp: tx.timestamp ?? new Date().toISOString() };
}

export function hydrateCreditCardWorkbook(workbook?: Partial<CreditCardWorkbook> | null): CreditCardWorkbook {
  const wb = { ...createEmptyCreditCardWorkbook(), ...workbook };
  const transactions = wb.transactions.map(withCreditCardTransactionTimestamp);
  // Legacy backfill uses the workbook's highest saved sequence and sorts a
  // copy chronologically so the original transaction array order survives.
  const chronological = [...transactions].sort(
    (a, b) => toInstantMs(a.date, a.time, a.timezone) - toInstantMs(b.date, b.time, b.timezone),
  );
  return { ...wb, cards: wb.cards ?? [], transactions: backfillSeq(transactions, chronological) };
}
