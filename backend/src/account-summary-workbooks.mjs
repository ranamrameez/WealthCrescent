const workbookPaths = {
  qse: 'workbook',
  psx: 'psx',
  cash: 'cash',
  bank: 'bank',
  creditCards: 'creditCards',
  personalLoans: 'personalLoans',
  emiLoans: 'emiLoans',
  funds: 'funds',
};

export class AccountSummaryAuthenticationError extends Error {
  constructor() {
    super('Account summary requires an authenticated user');
    this.name = 'AccountSummaryAuthenticationError';
  }
}

/**
 * Read the saved valuation inputs using Firebase Admin Auth and Database.
 * Absent workbooks are null so the caller can apply the existing schema defaults.
 * Storage errors propagate to prevent reporting failures as empty balances.
 */
export function createAccountSummaryWorkbookReader({ auth, database }) {
  return async function readAccountSummaryWorkbooks(idToken) {
    if (typeof idToken !== 'string' || idToken.trim() === '') {
      throw new AccountSummaryAuthenticationError();
    }

    const { uid } = await auth.verifyIdToken(idToken, true);
    // RTDB paths split on slashes and reject special characters in keys.
    if (typeof uid !== 'string' || uid.length === 0 || /[.#$\[\]/\x00-\x1f\x7f]/u.test(uid)) {
      throw new AccountSummaryAuthenticationError();
    }

    const workbooks = await Promise.all(
      Object.entries(workbookPaths).map(async ([name, key]) => {
        const snapshot = await database.ref(`users/${uid}/${key}`).get();
        return [name, snapshot.val()];
      }),
    );
    return Object.fromEntries(workbooks);
  };
}
