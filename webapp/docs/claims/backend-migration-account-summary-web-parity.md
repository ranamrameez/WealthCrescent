# Account summary web parity

Web Agent 2 · 2026-11-29 (Qatar)

Extract the existing dashboard workbook-to-valuation mapping into a portable module and add synthetic, deterministic web account-summary fixtures covering multiple native currencies and an empty account. Document Firebase inputs, market overlays and the intended backend reuse boundary. Preserve current web behavior and coordinate the authenticated endpoint separately.

## Dashboard input contract

Read workbook nodes under `users/{verifiedUid}`. The account summary adapter takes:

| Input | RTDB child | Valuation data |
| --- | --- | --- |
| QSE | `workbook` | Broker ledgers, settings, trades, transfers, adjustments, dividends and prices |
| PSX | `psx` | Broker ledgers, settings, trades, transfers, adjustments, dividends and prices |
| Cash | `cash` | Entries and settings |
| Bank | `bank` | Accounts and transactions, including legacy card accounts |
| Credit Cards | `creditCards` | Cards and transactions |
| Personal Loans | `personalLoans` | Loans and repayments |
| EMI/Loans | `emiLoans` | Loans and repayments |
| Funds | `funds` | Holdings, trades, transfers, prices and cash inclusion settings |

Use the existing workbook schema defaults and legacy normalization before calling `buildNetWorthInputs`. The web service invokes this mapper after reading its hydrated stores. Quote inputs follow the existing QSE and PSX feed adapters. QSE reads `QSE/tickers/{ticker}/allPrices`. PSX uses the existing prices endpoint, with screener fallback. The mapper applies the existing exchange overlay behavior and retains the active broker's in-memory data in place of its stored profile snapshot.

Pass the resulting inputs and an explicit UTC date to `CalculationEngine.valuation.calculateNetWorth`. Its result contains native-currency rows and the same default exposure currency as the dashboard. Cross-currency display conversions and historical reporting have their own web paths.

The Node fixtures pin the empty-account result and a mixed PKR/QAR account with pending and future cash entries, plus a QSE position valued at the live quote. Backend authentication, a server-side workbook reader with equivalent normalization, an API response contract and two-account isolation verification remain part of the endpoint slice.
