# Credit Card workbook normalization

Web Agent 2 · 2026-11-30 (Qatar)

Share Credit Card workbook hydration and normalization with the account-summary server. Preserve card transaction amounts, legacy sequence backfill, and web timestamp behavior. Verify synthetic fixtures and exact-head CI.

The web store and server can call `hydrateCreditCardWorkbook` from `webapp/src/store/defaultCreditCardWorkbook.ts`. Pass the owner-scoped `creditCards` workbook and use the resulting cards and transactions for valuation. The function supplies empty collections for absent data, preserves amounts and stored metadata, and applies the existing chronological backfill to missing transaction sequences. Legacy timestamps synthesized during a read are local metadata for that read. The server should keep the hydrated copy in memory.
