# Web Realtime Database access inventory

Web Agent 3 reviewed the browser source on 2026-11-29 (Qatar) at `eb82ffe8f96a70f2449e6b6a11fb081fdb33848e`. [PR #138](https://github.com/ranamrameez/WealthCrescent/pull/138) covers source inventory for [audit-data-access](MULTI_AGENT_WORKFLOW.md#priority-work-and-app-wide-audits).

| RTDB paths | Browser callers and operations | Migration workstream |
| --- | --- | --- |
| `users/{uid}/{workbookKey}` | The signed-in app's Firebase sync hooks use [useWorkbookCloudSync](../src/lib/firebase/useWorkbookCloudSync.ts) for listeners and guarded whole-workbook transactions. Regular ledger edits and store-backed statement imports sync through this path. Keys include `workbook` (QSE), `psx`, `cash`, `bank`, `creditCards`, `emiLoans`, `personalLoans`, `rentals`, `subscriptions`, `funds`, `interEntityTransfers`, `netWorthSnapshots`, `categories`, `categoryGroups`, `plannedBank`, `plannedCash`, `plannedCreditCard`, and `plannedRentals`. | Backend ledger reads, commands, subscriptions and import parity |
| `users/{uid}` | [Pending Cash and Bank service](../src/services/finance/pendingPaymentService.ts) uses an account-level transaction to update related workbooks atomically. [App Data](../src/features/appData/pages/AppDataPage.tsx) reads the account for full cloud backup and reviewed restore, restores through a transaction, and resets selected financial branches via a multi-location update. | Backend multi-workbook commands and backup/restore/reset |
| `users/{uid}/profile` | [Profile service](../src/lib/firebase/profile.ts) reads, watches and updates account profile, currency preferences, appearance and module choices. | Backend profile and preferences |
| `users/{uid}/extensionConfigs/{chartFavourites,psxChartFavourites}` | [Market favourites](../src/features/qse/hooks/useMarketFavourites.ts) uses an account listener, writes favourites to the settings parent, and retries pending local changes. The extension shares QSE chart favourites. | Backend preferences, coordinated with extension |
| `QSE/tickers/{ticker}/{allPrices,allTimeBounds}`, `QSE/{prices,tickerNames}` | [Market price views](../src/features/qse/hooks/useMarketPageData.ts) use listeners for historical data, bounds and current market cards. [QSE portfolio sync](../src/lib/firebase/useLiveQseSync.ts) also listens to historical prices. | Shared market-data reads and subscriptions |
| `QSE/{tickerNames,fundamentals}`, `stockData/QSE/{tickerNames,fundamentals}` | [QSE reference reader](../src/lib/stockData/reader.ts) reads the current leaves, falls back to legacy leaves, and merges bundled defaults. The same file exports a QSE seed writer with no production caller found in the web source. | Shared market-data reads and privileged seed tooling |
| `PSX/reference`, `PSX/api/{key}`, `PSX/requests/{key}` | [PSX reference](../src/features/psx/hooks/usePsxReference.ts) listens for reference data. [PSX API wrapper](../src/lib/stockData/psxApi.ts) reads cached datasets and creates fetch requests via a create-if-absent transaction. Portfolio price sync also uses this wrapper. | Shared market-data reads and backend request intake |

Application UID checks and sync guards govern normal caller behavior. RTDB authorization depends on the deployed database rules. The repository's [Firebase configuration](../../firebase.json) configures Functions without an RTDB rules file. The [PSX fragment](../../functions/psx.database.rules.fragment.json) specifies public reads and denies client writes on API, reference and sync status data. Request reads require authentication and request writes are create-only with a schema check. The fragment does not establish the effective rules for the PSX paths, the database root, QSE, or private account data.

[Scheduled Functions](../../functions/index.js) use server privileges. The [extension worker](../../chrome-extension/background.js) independently accesses QSE market feeds and account settings over RTDB REST. Both must be included in the cutover review before browser permissions change. Coordinate with the [backend register](../../functions/DELIVERY_REGISTER.md) and [QSE feed documentation](../../docs/qse-price-sources.md).

## Verification pending

| Check | Expected result | Status |
| --- | --- | --- |
| Obtain effective rules for the target database | Compare the deployed rules with the repository fragment, including grants on ancestor paths. | Blocked pending authenticated deployment rules or approved staging access. |
| Private paths with anonymous, owner and other-account fixture sessions | Intended owner reads and operations succeed. Anonymous and cross-account reads, listeners, writes and account-root transactions fail. Include import sync, pending payments, backup, restore, reset and preferences. | Pending emulator or authorized staging rules and fixture accounts. |
| Shared market data and request handling | Document permitted anonymous and signed-in reads. Verify ordinary accounts cannot modify published market prices or PSX cache/reference values. Check that request creation permits the intended data shape and denies updates. Verify the intended extension publisher separately. | Pending effective rules and fixture sessions. |
| Android, extension and Functions authorization | Verify distinct identities and permitted operations before cutting over any shared path. | Open in the parent audit and backend migration. |

The source inventory confirms which browser paths still need migration. It establishes no deployed authorization outcomes.
