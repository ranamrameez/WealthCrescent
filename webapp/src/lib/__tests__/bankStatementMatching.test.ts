import { describe, expect, it } from 'vitest';
import { matchBankStatementRowsOneToOne } from '../bankStatementMatching';

describe('bank statement matching', () => {
  it('does not match a manual label to a different bank narration by date and amount alone', () => {
    const existing = [{ id: 'manual-1', date: '2026-12-01', amount: -25, description: 'Groceries' }];
    const statement = [{ index: 0, date: '2026-12-01', amount: -25, description: 'AL MEERA HYPERMARKET' }];
    expect(matchBankStatementRowsOneToOne(statement, existing).size).toBe(0);
  });

  it('matches exact normalized narration and consumes existing rows one-to-one', () => {
    const existing = [
      { id: 'bank-1', date: '2026-12-01', amount: -25, description: '  AL MEERA   HYPERMARKET ' },
      { id: 'bank-2', date: '2026-12-01', amount: -25, description: 'AL MEERA HYPERMARKET' },
    ];
    const statement = [
      { index: 0, date: '2026-12-01', amount: -25, description: 'al meera hypermarket' },
      { index: 1, date: '2026-12-01', amount: -25, description: 'AL MEERA HYPERMARKET' },
      { index: 2, date: '2026-12-01', amount: -25, description: 'OTHER MERCHANT' },
    ];
    const matches = matchBankStatementRowsOneToOne(statement, existing);
    expect([...matches.keys()]).toEqual([0, 1]);
    expect([...matches.values()].map(row => row.id)).toEqual(['bank-1', 'bank-2']);
  });

  it('does not match different dates, opposite directions or missing descriptions', () => {
    const existing = [{ id: 'bank-1', date: '2026-12-01', amount: -25, description: 'MERCHANT' }];
    const statement = [
      { index: 0, date: '2026-12-02', amount: -25, description: 'MERCHANT' },
      { index: 1, date: '2026-12-01', amount: 25, description: 'MERCHANT' },
      { index: 2, date: '2026-12-01', amount: -25 },
    ];
    expect(matchBankStatementRowsOneToOne(statement, existing).size).toBe(0);
  });
});
