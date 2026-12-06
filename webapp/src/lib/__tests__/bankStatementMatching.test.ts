import { describe, expect, it } from 'vitest';
import { matchBankStatementRowsOneToOne } from '../bankStatementMatching';

describe('bank statement matching', () => {
  it('matches by date and signed amount even when descriptions differ', () => {
    const existing = [{ id: 'manual-1', date: '2026-12-01', amount: -25, description: 'Groceries' }];
    const statement = [{ index: 0, date: '2026-12-01', amount: -25, description: 'AL MEERA HYPERMARKET' }];
    const matches = matchBankStatementRowsOneToOne(statement, existing);
    expect(matches.get(0)?.id).toBe('manual-1');
  });

  it('consumes existing rows one-to-one and preserves repeated same-day same-amount transactions', () => {
    const existing = [
      { id: 'manual-1', date: '2026-12-01', amount: -25, description: 'Lunch' },
      { id: 'manual-2', date: '2026-12-01', amount: -25, description: 'Coffee' },
    ];
    const statement = [
      { index: 0, date: '2026-12-01', amount: -25, description: 'MERCHANT A' },
      { index: 1, date: '2026-12-01', amount: -25, description: 'MERCHANT B' },
      { index: 2, date: '2026-12-01', amount: -25, description: 'MERCHANT C' },
    ];
    const matches = matchBankStatementRowsOneToOne(statement, existing);
    expect([...matches.keys()]).toEqual([0, 1]);
    expect([...matches.values()].map(row => row.id)).toEqual(['manual-1', 'manual-2']);
  });

  it('does not match different dates or opposite transaction directions', () => {
    const existing = [{ id: 'manual-1', date: '2026-12-01', amount: -25 }];
    const statement = [
      { index: 0, date: '2026-12-02', amount: -25 },
      { index: 1, date: '2026-12-01', amount: 25 },
    ];
    expect(matchBankStatementRowsOneToOne(statement, existing).size).toBe(0);
  });
});
