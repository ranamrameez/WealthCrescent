import { createAccountSummaryWorkbookReader } from './account-summary-workbooks.mjs';

/** Connect server-side Firebase adapters to the bundled dashboard valuation. */
export function createAccountSummaryService({ auth, database, valuation, clock = () => new Date() }) {
  const readWorkbooks = createAccountSummaryWorkbookReader({ auth, database });
  return async function getAccountSummary(idToken) {
    const workbooks = valuation.hydrateAccountSummaryWorkbooks(await readWorkbooks(idToken));
    const date = clock().toISOString().slice(0, 10);
    const psxHasTrades = workbooks.psx.transactions.length > 0
      || workbooks.psx.brokerProfiles?.some(profile => profile.data?.transactions.length);
    const [qse, psx] = await Promise.all([
      valuation.readQseQuotePoints(database, workbooks.qse),
      psxHasTrades ? valuation.readPsxQuotePoints(database) : {},
    ]);
    return valuation.calculateAccountSummaryValuation(workbooks, { qse, psx }, date);
  };
}
