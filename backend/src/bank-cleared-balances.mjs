/** Return cleared balances for accounts already scoped to one currency. */
export function queryBankClearedBalances(accounts, transactions, { today, fromDate, toDate }) {
  const closeDate = toDate && toDate < today ? toDate : today;
  const movements = new Map();

  for (const transaction of transactions) {
    if (transaction.isPending || transaction.date > today) continue;

    const totals = movements.get(transaction.accountId) ?? { start: 0, actual: 0 };
    if (fromDate && transaction.date < fromDate) totals.start += transaction.amount;
    if (transaction.date <= closeDate) totals.actual += transaction.amount;
    movements.set(transaction.accountId, totals);
  }

  const balances = { start: 0, actual: 0 };
  for (const account of accounts) {
    const totals = movements.get(account.id);
    balances.start += (totals?.start ?? 0) + account.openingBalance;
    balances.actual += (totals?.actual ?? 0) + account.openingBalance;
  }
  return balances;
}
