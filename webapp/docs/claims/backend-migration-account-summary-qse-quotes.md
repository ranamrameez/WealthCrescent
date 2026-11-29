# Account summary QSE quote inputs

Web Agent 2 · 2026-11-29 (Qatar)

Share the dashboard's QSE quote selection and normalization between the web Firebase listener and the future server reader. Preserve query bounds, ticker filtering and exchange-local dates. Verify synthetic quote fixtures and exact-head CI.

The web listener and server-side reader can share `selectQseLivePriceTickers`, `normalizeQseLivePrices` and `QSE_LIVE_PRICE_LIMIT` from `src/lib/stockData/qsePrices.ts`. The existing listener selects tickers from the active QSE workbook, watchlist, trade plans and saved price history. For each selected ticker, read `QSE/tickers/{ticker}/allPrices`, order by `time` and cap the result with `limitToLast(QSE_LIVE_PRICE_LIMIT)`. Normalize the result before calling `buildNetWorthInputs` from [the account summary slice](backend-migration-account-summary-web-parity.md). The existing live overlay still decides whether a shared quote supersedes a saved quote.
