# Account summary Personal Loans workbook normalization

Backend Agent 3 · 2026-11-30 (Qatar)

Share the web Personal Loans workbook hydration and repayment normalization with the account summary. Preserve existing repayment IDs, chronological sequence backfill, defaults, and native-currency valuation. Verify sparse snapshots and legacy repayment fixtures in Node. This does not cover EMI Loans or the HTTP route.

The portable helper accepts a raw or absent RTDB snapshot, removes sync metadata, restores omitted arrays, and keeps the existing sequence and missing-ID rules. Web persistence continues through the existing store. Generated IDs for legacy records are ephemeral in a read-only backend valuation, and the route will expose summary totals.
