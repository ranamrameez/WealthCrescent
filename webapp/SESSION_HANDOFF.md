## 2026-12-13 — Data Management Center (PR #200)

Continue on branch `work/data-management-center`, draft PR [#200](https://github.com/ranamrameez/WealthCrescent/pull/200). Current code head before this handoff update: `837086e6e73de773b4b45c9b685c16e02bfcf749`. Main base: `9c6e17d83a92f90a733abab48817dd46edfd5e77`; branch is based on current main after PR #199 documentation merge.

Implemented:
- Bank statement review preview has its own bounded scroll container; Import Unique Only / Import All Rows / Cancel sit in a stable footer, not over the preview.
- Bank import maps either one signed Amount column or separate Debit and Credit columns. Debit is negative, Credit positive. Blank/dash cells count as zero; both non-zero Debit and Credit on one row are rejected. Amount parsing handles comma/dot decimal and grouping formats, currency markers, parentheses and leading/trailing minus. ISO and existing display-date formats are accepted.
- Import is explicitly confirmed. Before and after confirmation it revalidates signed-in UID, target account existence and current one-to-one duplicate matches; it remains additive and never overwrites existing rows.
- ImportStatementSection is reusable from Organize → Data Management and supports browse plus drag/drop through the existing file reader.
- Organize navigation now exposes Data Management with Import, Export and Clear routes. The workspace provides Bank transactions import/export and full-account JSON backup import/export.
- Clear currently exposes account-wide reset only: it requires typing DELETE ALL DATA, downloads a full cloud backup first, rechecks UID and asks for final confirmation. Bank-account-only clear is deliberately disabled pending durable account-scoped before-image and atomic linked-transfer unlink/preserve support.

Supported existing statement formats are CSV, TSV, TXT, XLSX/XLSM, HTML and selectable-text PDF; JSON is accepted by the shared reader. Scanned PDF OCR, legacy binary XLS and arbitrary multi-sheet workbook selection are not claimed. Use synthetic fixtures only; no real Firebase data was modified.

Validation status:
- Production build, both TypeScript projects, standalone Node valuation and authenticated account-summary service passed on the code head preceding the final DOM matcher test-only change.
- Full suite on that earlier head: 1,624 passed / 1 failed because the new test file did not import jest-dom matchers (Invalid Chai property `toBeVisible`). Fixed by adding `@testing-library/jest-dom/vitest` in commit `837086e6e73de773b4b45c9b685c16e02bfcf749`. Exact-head Actions must be rechecked.
- Documentation links passed on earlier code heads; recheck exact current head.
- No browser branch preview was available. After merge/deploy, inspect the live Data Management modal and Bank import review read-only; do not submit a real account import/reset for acceptance.

Next:
1. Wait for exact-head Actions on `837086e6e73de773b4b45c9b685c16e02bfcf749`; fix any failures and rerun.
2. Update PR #200 description and mark ready only after exact-head tests/build/docs links pass.
3. Merge via squash only if mergeable and exact head unchanged.
4. Verify GitHub Pages deployment, then use the connected browser read-only to inspect Organize → Data Management, Bank mapping, footer position and responsive layout.
5. Keep per-module Clear disabled until its recovery/transfer unlink transaction is implemented and tested. Preserve broker/profile isolation and PR #197/#198 history.

