# Account summary Bank workbook normalization

Backend Agent 3 · 2026-11-30 (Qatar)

Extract the Bank workbook hydration and legacy transaction normalization used by the web sync into a server-safe module. Preserve Bank account settings, signed amounts, legacy category resolution and serial backfill. Use fixtures for empty and sparse RTDB data and verify native-currency valuation parity. This supports the account-summary HTTP route in #155 and is independent of Cash normalization.

`normalizeBankWorkbook` accepts the raw Bank snapshot or an absent node. It fills omitted RTDB collections, drops the sync timestamp, and uses the same transaction normalization as local load, cloud hydration, and transaction edits. The account-summary assembly can use the normalized workbook with `buildNetWorthInputs`.
