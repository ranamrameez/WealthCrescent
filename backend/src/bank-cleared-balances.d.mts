export function queryBankClearedBalances(
  accounts: readonly { id: string; openingBalance: number }[],
  transactions: readonly { accountId: string; date: string; amount: number; isPending?: boolean }[],
  period: { today: string; fromDate: string; toDate: string },
): { start: number; actual: number };
