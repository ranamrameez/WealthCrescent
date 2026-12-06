/**
 * Conservative one-to-one matching for imported bank rows.
 *
 * Date and signed amount alone are not a transaction identity: unrelated
 * purchases, manual entries and the two sides of linked transfers can share
 * both values. Without a durable bank-provided transaction identifier, only
 * an exact normalized narration/description match is considered safe.
 * Unmatched rows are left for the import review to add rather than risking
 * replacement or deletion of a different financial record.
 */
export function matchBankStatementRowsOneToOne<
  TExisting extends { date: string; amount: number; description?: string },
  TStatement extends { index: number; date: string; amount: number; description?: string },
>(
  statementRows: readonly TStatement[],
  existingRows: readonly TExisting[],
): Map<number, TExisting> {
  const normalizeDescription = (value?: string) =>
    (value ?? '').normalize('NFKC').trim().replace(/\\s+/g, ' ').toLocaleLowerCase();

  const keyOf = (row: { date: string; amount: number; description?: string }) => {
    const description = normalizeDescription(row.description);
    if (!description) return '';
    return `${row.date}|${row.amount.toFixed(8)}|${description}`;
  };

  const available = new Map<string, TExisting[]>();
  for (const row of existingRows) {
    const key = keyOf(row);
    if (!key) continue;
    const queue = available.get(key) ?? [];
    queue.push(row);
    available.set(key, queue);
  }

  const matches = new Map<number, TExisting>();
  for (const row of statementRows) {
    const key = keyOf(row);
    if (!key) continue;
    const candidates = available.get(key);
    const match = candidates?.shift();
    if (match) matches.set(row.index, match);
  }
  return matches;
}
