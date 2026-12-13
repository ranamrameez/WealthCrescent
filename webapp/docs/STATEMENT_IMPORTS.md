# Statement imports and repeat transfers

The selected account, cash currency, loan, or property owns the import. Open its import action, choose a file, review the suggested column mappings, change any selection, and confirm through the module's existing import screen. Recognized headers are suggestions. If some or all fields are blank, choose the source columns manually using the sample values shown in the dropdowns. Bank, Cash, Personal Loans, Rentals and Credit Cards can also recover a single selectable-text PDF table with unfamiliar headings when the headings repeat across pages. Always review the resulting rows before confirming.

| Import | Coverage |
| --- | --- |
| Bank accounts, Cash, Personal Loans, Rentals, Credit Cards | CSV, TSV, delimited TXT, one populated XLSX or XLSM worksheet, one flat HTML table, JSON arrays of transaction objects, and supported text PDF tables, including UBL-style Debit/Credit statements |
| QSE, PSX, EMI, Funds | Same file extensions through module-specific statement layouts and review flows. AHL also reads exported nested HTML, and EMI retains worksheet selection. |
| Scanned PDFs and arbitrary document layouts | Pending OCR and layout review |
| Multiple tables or worksheets with data, legacy XLS, ODS, and additional modules | Pending table selection, readers, and module adapters |

Bank account duplicate detection is deliberately conservative: it matches one-to-one by posting date, signed amount and exact normalized narration/description. Date + signed amount alone is not a safe transaction identity, and a manual label such as “Groceries” is not assumed to be the same transaction as “AL MEERA HYPERMARKET”. Rows without a safe match remain available to import rather than risking replacement of an unrelated record. **Import Unique Only** adds unmatched rows; **Import All Rows** adds every valid reviewed row. The statement importer never overwrites existing transactions.

Files are read in the browser. The shared Bank/Cash/Personal Loans/Rentals PDF intake supports UBL-style tables with Date, Particulars, Inst. No., Debit, Credit and Balance columns: wrapped particulars are joined, debit amounts become negative, credit amounts become positive, and the opening-balance row and running-balance column are not imported as transactions. Credit-card imports require an explicit transaction type per row. Use a source with column headers. For manually mapped imports, Excel serial dates are decoded from the selected date column using the workbook’s date system. Broker-specific formats use their own date handling. Broker reconciliation continues through its own review flow, including QSE protection for more precise recorded amounts.

In Transfers, choose an active bank account. If its history has a repeated eligible bank-to-bank route, the form offers a repeat-transfer button. The suggestion ranks by use count and breaks ties by last transaction date. Choosing it fills the counterpart, direction, available category, and FX source label from the route's latest transaction. Accounts, categories, and source remain editable. Enter current amounts before saving. For example, a previously saved QIB-to-UBL route can suggest Doha Exchange if that was the prior FX source. Suggestions are computed from existing transfers in the browser.

General action suggestions for modules and ordinary recurring categories such as Grocery, configurable automatic opening, and native Android parity are follow-up work.

## 2026-11-29 — Broker statement authority and reconciliation review

The Group and AHL execution reviews support confirmed complete ranges in [PR #129](https://github.com/ranamrameez/WealthCrescent/pull/129). Use **Review complete range** with the dates from a complete, unfiltered broker export. Partial imports remain selective. If The Group export contains event rows with unreadable dates or undated trade or reward rows without a recognized detail-row pattern, the review lists their source row numbers and disables complete-range reconciliation. A corrected export is required to review removals. Selective import stays available for recognized rows.

- Import every supported broker row and preserve the broker-reported figures. Flag unrecognized rows in the preview so an incomplete parse cannot remove local records.
- Use the confirmed inclusive statement period and selected broker account. Keep trades before the start and after the end. Within complete coverage, keep every broker-backed trade, add missing broker rows, replace conflicting app values with broker values and show app-only manual rows as proposed removals. Show the original and proposed values and let the user confirm or cancel the reconciliation. Keep is available for uncovered rows only.
- Apply the date basis of each source. A cash settlement statement cannot establish complete execution coverage, especially for PSX trades pending settlement at the boundary. Match executions one to one within the trade date and preserve repeated fills. Reimporting the same file must produce no duplicates.
- Preserve the documented QSE exact-precision protection when whole-riyal rewards represent the same underlying event. Retain the raw statement value alongside the precise amount. Surface substantive differences in review.
- The complete-range flow stores a timestamped browser-local workbook backup before applying changes. App-wide audit history and a managed restore view are separate follow-up requirements. Keep broker exports and account data outside the repository.

Acceptance cases include the November 1–29, 2026 inclusive window, QIBK consecutive-day fills, same-day TREET duplicate-looking fills, a late-settling PSX execution, a rounded QSE reward and a partial or filtered statement.

## 2026-11-29 — Checkbox and action button distinction

[PR #126](https://github.com/ranamrameez/WealthCrescent/pull/126) shipped the shared ToggleChip indicator and checkbox semantics. Individually implemented controls still require app-wide verification. Use shared controls with visible checkbox indicators for selections and button styling for actions. Verify unchecked, checked, mixed, focused and disabled states where applicable. Verify keyboard interaction and readable contrast on desktop and mobile, including import dialogs and bulk-selection controls.

Native checkbox inputs also use the active theme accent and a visible keyboard focus outline.

The shared checkbox styles were checked in Chromium at 390 px and 1,280 px across
all nine themes in light and dark mode, including keyboard selection, focus,
disabled appearance, and the native mixed state.

## 2026-11-30 — The Group export layout changes

Open **Import QSE statement** on the dashboard or **Import The Group statement** from the Cash ledger or Trade list. Choose or drop a file. Review the header row, source date format, and columns for every file, including recognized layouts. Date, Type and Amount are required. Include Count, Unit and Price for trades. Review the mapped results, then choose the records to import. You can return to the mapping from the review. Mappings that differ from the recognized layout support selective import. Use a recognized complete export to review removals. Itemized trade commissions and same-day cash transfer charges appear in the review. Opening and closing balance rows are informational. Supported event names and QSE reward precision rules apply to both flows.

## 2026-12-06 — Account-scoped clear and reimport

Every entity detail page that owns an import must expose entity-scoped maintenance actions. For a Bank Account, provide **Clear This Account**, **Clear All and Import**, and **Import Unique Only**. Clear This Account removes only the selected account's ledger transactions. Clear All and Import clears only that account and then imports every valid reviewed row from the selected statement. Import Unique Only retains existing rows and adds only transactions that can be safely identified as new.

When clearing an account, remove the selected account's side of each inter-entity transfer and remove the corresponding link record, but retain the counterpart record in its own module/account as an unlinked standalone record. Never cascade-delete counterpart records or clear another account/module. Preserve manual descriptions and categories on records not explicitly replaced. Date + signed amount alone is not a safe duplicate key: manual records and legitimate linked-transfer legs can share those values. Destructive clear/replacement requires explicit confirmation and a durable, recoverable before-image; abort if the backup cannot be recorded. Keep private statements and transaction values out of the repository.


Account-scoped **Clear This Account**, **Clear All and Import**, and **Import Unique Only** are not yet implemented across import-owning modules. Destructive clearing is gated on a dedicated durable account-scoped before-image and an atomic linked-transfer unlink/preserve transaction. The cloud-only persistence and full cloud backup introduced in PR #198 do not by themselves implement that account-scoped destructive workflow. Linked-transfer cleanup must remove only the selected account's side and link record while retaining the counterpart as an unlinked standalone record. Do not use a date-and-amount-only matching or clearing workaround.


## 2026-12-13 — Bank import review and Data Management

PR #200 addresses the Bank statement review footer: the preview now scrolls independently while the import/cancel actions remain in a stable footer. The mapper accepts either one signed Amount column or separate Debit and Credit columns. Debit values import negative, Credit values positive; blank/dash values are zero. Rows with both non-zero Debit and Credit are rejected rather than guessed. Common thousands/decimal separators, currency markers, parenthesized negatives and trailing minus values are normalized. ISO dates are accepted alongside the existing date formats.

Bank statement import now asks for explicit confirmation, checks the signed-in owner and destination account again after confirmation, and re-evaluates duplicate matches immediately before adding rows. Existing transactions are not overwritten.

The reusable Bank importer is available under **Organize → Data Management → Import** and accepts browse or drag/drop for the shared reader's supported formats: CSV, TSV, TXT, XLSX/XLSM, HTML, JSON and selectable-text PDF. Scanned PDFs require OCR and are not supported by this reader; legacy binary XLS is not supported.

**Organize → Data Management → Export** supports Bank transaction CSV and full cloud account JSON backup. Full-account restore is reviewed and confirmed. **Clear** currently offers only a full account reset: a cloud backup is downloaded first, then the user must type DELETE ALL DATA and approve a final confirmation. Module-specific Clear stays disabled until durable account-scoped before-images and atomic linked-transfer unlink/preserve behavior are available. This is deliberate; do not substitute broad deletion or date-and-amount matching.


## 2026-12-13 — Month-name dates with spaces

The Bank CSV/Excel/text statement mapper also accepts common spaced month-name dates such as `01 Nov 2026` and `Nov 01 2026`. The month-first form is normalized to day-first before using the existing strict parser. ISO dates and all previously supported formats remain accepted. See [PR #201](https://github.com/ranamrameez/WealthCrescent/pull/201).
