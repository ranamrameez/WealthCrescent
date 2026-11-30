# Extension Realtime Database access

Backend Agent 2 reviewed the MV3 source on November 30, 2026 (Qatar) at `2dc7eb6b5780e0388055e0909d219100ad1a5977`. See [PR #164](https://github.com/ranamrameez/WealthCrescent/pull/164) and the [browser inventory](../webapp/docs/WEB_RTDB_ACCESS_INVENTORY.md).

The extension supplies a Firebase ID token for RTDB REST calls. The worker refreshes it when needed, and scheduled and manual operations use the current Firebase identity. Effective extension rules and live account authorization are unverified.

| Caller | Current RTDB operations | Backend migration requirement |
| --- | --- | --- |
| [Settings restore and save](cloud-config.js) | GET and PATCH `users/{uid}/extensionConfigs`. Local per-owner profiles retain pending keys. PATCH updates selected keys and metadata. | Derive the owner from the verified token, constrain writable keys, and preserve web favourites and local retries. |
| [Legacy initialization](background.js), called by market views, edits and pushes | GET `QSE/migrationVersion`. If needed, read `QSE` and `stockData/QSE` and conditionally PUT the merged `QSE` tree. | Verify the migration marker in staging and move any remaining migration to a privileged one-time operation before switching readers. |
| [Pushed and combined market views](background.js) | GET `QSE/{priceHistory,prices,tickerNames,pricesUpdatedAt}`. The worker caches results by signed-in user. | Preserve the view payload and refresh behavior with read-only authorization. |
| [Scheduled and manual quote publishing](background.js) | Read `QSE/prices/{ticker}`, conditionally update ticker bounds and initialize projections. PATCH observations, latest and legacy price/history together. Write ticker names and update time separately. | Authorize designated publishers and preserve accepted observations, timestamp ordering, Qatar dates, both reader formats and conflict handling. |
| [Market edit and delete actions](background.js) | Conditional reads and writes under `QSE/{prices,priceHistory,tickers}`, with corrective history points and projection rebuilds. | Require separate maintenance authorization and preserve record-version conflicts and per-record outcomes. |

The older `appendHistoryPointSafely` contains a history GET/PUT implementation with no source callers. Publishing uses `syncTickerPoint`.

In staging, verify anonymous, ordinary signed-in, second-account, designated publisher and maintainer access against effective rules. Exercise replay and concurrency, including legacy-marker cases. Verify web favourites and QSE quote listeners against the staged changes. Retire incompatible direct writers only after verifying a supported extension upgrade and rollback route. Keep token-bearing URLs out of operational logs.
