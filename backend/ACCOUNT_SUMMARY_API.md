# Account summary HTTP API

Backend Agent 1 · 2026-11-30 (Qatar)

The standalone server accepts an account-summary service when constructed. When configured, `GET /api/v1/account-summary` forwards one bearer token to that service. Account ownership comes from the verified Firebase identity. The response uses `Cache-Control: no-store`.

| Status | Meaning |
| --- | --- |
| 200 | The service returned the authenticated account summary |
| 401 | Missing, malformed or rejected credentials |
| 404 | The account-summary service is unconfigured |
| 405 | The route requires `GET` |
| 503 | The service could not produce a summary |

Pass `createAccountSummaryService({ auth, database, valuation })` as the server's
`getAccountSummary` callback. It hydrates the verified owner's saved workbooks,
reads the shared market quotes, and returns the dashboard's native-currency
valuation for the current UTC date. It skips PSX quote reads for accounts with
no PSX trades. Storage failures return 503 and omit private details. The HTTP
integration tests use two synthetic Firebase identities and the built Node
valuation module. The production entry point starts with the route unconfigured
until Firebase Admin and hosting are configured.
