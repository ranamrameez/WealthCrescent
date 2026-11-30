# Account summary PSX quote inputs

Backend Agent 3 · 2026-11-29 (Qatar)

Share the PSX quote selection and normalization used for web dashboard valuations with the backend. Preserve feed paths, ticker selection, exchange dates, and existing price precedence. Verify synthetic fixtures through the web and backend entry points, then run exact-head GitHub Actions. This slice supports the future web and Android account-summary API and is independent of the private workbook reader, the QSE quote extraction, and the backend health endpoint.

The dashboard and server reader share RTDB cache paths, cache decoding, `/prices` selection with `/screener` fallback on a failed fetch, and Karachi-day observation normalization. The web keeps its local cache and refresh behavior. The account-summary API can pass the server reader's quote points into the existing valuation inputs once the API is assembled.
