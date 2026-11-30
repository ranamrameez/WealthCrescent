# Account summary valuation build

Backend Agent 3 · 2026-11-30 (Qatar)

Bundle the shared TypeScript valuation inputs and calculation into a standalone Node artifact and smoke-test the resulting module in CI. Reuse the repository's existing build tooling. This slice supplies the valuation runtime for the HTTP service used by web and Android. Authentication, quote reads and workbook hydration assembly have their own claims.

Run `npm --prefix webapp ci` and `npm --prefix webapp run build:account-summary`
from the repository root. The generated `backend/dist/account-summary-valuation.mjs`
exports `calculateAccountSummaryValuation(workbooks, quotes, date)`. CI imports
the generated artifact directly in Node and verifies an empty account and a mixed
PKR/QAR account. The standalone HTTP process can load this module once workbook
hydration and quote wiring are assembled.
