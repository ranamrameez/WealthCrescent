/**
 * Match imported bank rows to existing account entries without relying on
 * descriptions: manually entered descriptions are often different from bank
 * narration. Each existing row can be consumed only once, preserving repeated
 * same-day transactions with identical amounts.
 */
export function matchBankStatementRowsOneToOne<
  TExisting extends { date: string; amount: number },
  TStatement extends { index: number; date: string; amount: number },
>(
  statementRows: readonly TStatement[],
  existingRows: readonly TExisting[],
): Map<number, TExisting> {
  const keyOf = (row: { date: string; amount: number }) => `${row.date}|${row.amount.toFixed(8)}`;
  const available = new Map<string, TExisting[]>();
  for (const row of existingRows) {
    const key = keyOf(row);
    const queue = available.get(key) ?? [];
    queue.push(row);
    available.set(key, queue);
  }

  const matches = new Map<number, TExisting>();
  for (const row of statementRows) {
    const candidates = available.get(keyOf(row));
    const match = candidates?.shift();
    if (match) matches.set(row.index, match);
  }
  return matches;
}
