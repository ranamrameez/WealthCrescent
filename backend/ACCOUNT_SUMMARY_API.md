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

The HTTP tests use synthetic accounts and verify that errors omit private details. Production wiring requires shared workbook normalization and valuation with the quote inputs from #148 and #149. The production entry point starts with the route unconfigured.
