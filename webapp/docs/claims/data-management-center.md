# Data Management Center — claim

Agent/session: ChatGPT · 2026-12-13
Status: implementation in progress on PR #200; exact-head validation and deployment remain outstanding.

## User request
- Fix the Bank statement import review footer: Import Unique Only currently floats over the preview and does not reliably execute.
- Support separate Debit and Credit columns as well as a single signed Amount column.
- Provide a reusable Data Management area under the existing Organize navigation with Import, Export and Clear submenus. Each action opens a module chooser and the relevant reviewed operation.
- Accept common user files, including drag-and-drop, CSV, Excel, text and PDF. Reuse existing readers and module-specific parsers; do not pretend unsupported layouts are importable.
- Require explicit confirmation for every apply/export/reset/clear operation, with stronger typed confirmation and recovery requirements for destructive clearing.

## Planned delivery slices
1. **Bank import correctness and amount mapping**: repair the dialog layout and event path; map single Amount or Debit + Credit; normalize debit negative / credit positive; reject ambiguous/inconsistent rows; retain conservative one-to-one duplicate matching and additive-only imports. Do not overwrite existing transactions.
2. **Data Management navigation and shared shell**: add Organize > Data Management with Import / Export / Clear routes; module selection; consistent popup/page anatomy; shared file picker and drop target; format capability display.
3. **Module adapters**: connect only module operations whose current application-service and validation contracts are verified. Reuse existing full cloud backup for whole-account recovery, never confuse it with a module export. Preserve broker/profile and entity/account ownership.
4. **Destructive maintenance**: implement only where a durable before-image, atomic scoped write, rollback/retry handling, and linked-counterpart preservation are available. Do not offer a Clear operation that cannot prove scope and recovery. Global reset remains a distinct, explicitly typed action.

## Safety and architecture
- Current supported client is web only. Firebase RTDB is live financial data; use synthetic fixtures only and never mutate real cloud data for acceptance.
- UI is presentation-only; route all data access, validation and writes through existing application services/commands and deterministic CalculationEngine contracts.
- Preserve UID isolation, module/entity scope, currencies, broker profiles, inter-entity transfer links, statement provenance and user-authored descriptions/categories.
- No destructive experiments, no broad clear shortcuts, no inferred date+amount duplicate identity.
- Do not introduce new parsing dependencies until checking package.json/lockfile and the current readers.
- File acceptance is based on actual readers: PDF (selectable text only; scanned OCR remains unsupported), XLSX/XLSM supported single populated sheet, CSV/TSV/TXT, HTML and JSON where existing reader contracts permit. Legacy XLS/ODS/multi-sheet selection remain unsupported until implemented and tested.
- Every apply operation must revalidate current signed-in UID, selected module/entity and reviewed source fingerprint immediately before write. Clear requires before-image and rollback proof.

## Acceptance
- Regression test proves the import action stays visible below/after a scrollable preview at desktop and narrow viewport sizes and completes with synthetic data.
- Mapping tests cover signed Amount, Debit-only, Credit-only, separate Debit/Credit, zero/dash cells, both debit and credit populated, blank amount, locale-formatted amounts, and correct signs.
- Import does not mutate any existing row; unique-only and import-all semantics remain explicit.
- Drag/drop and browse flows share the same validated file reader and show the same errors.
- Navigation, route refresh/back, module selection and all confirmations are tested.
- Per-module operations are enabled only when a tested adapter exists; unsupported modules are clearly disabled with explanation, not silently routed to a different importer.
- Destructive actions require explicit scoped preview, full before-image, typed confirmation and rollback tests, including linked transfer counterpart preservation.
- Full web tests, both TypeScript projects, production build, docs links and exact-head CI pass; read-only fixture browser verification records actual rendered evidence.

## Files likely affected
BankPage import section, shared statement import mapping utilities/tests, Sidebar/App routes, new Data Management page and service adapters, appData backup service only if reusable contracts require it, relevant docs and user manual.

## Out of scope
- OCR for scanned PDFs, arbitrary document extraction, legacy XLS/ODS or multi-sheet workbook selection unless a separately verified implementation is added.
- Native Android parity (not a supported client).
- Any changes to broker-profile isolation or unrelated financial calculations.


## Current implementation checkpoint — 2026-12-13
- Bank importer footer/mapping and confirmed additive import are implemented.
- Data Management modal routes and initial Bank/full-account adapters are implemented.
- Full reset is protected by a full cloud backup, typed phrase and final confirmation.
- Per-module Clear remains disabled pending a recoverable scoped before-image and atomic linked-transfer unlink/preserve operation.
- Latest code commit: `706b33320220c30ffeb80d00457f82b8e3f4c66e`. Exact code-head Actions #49080163536 passed 221 test files / 1,625 tests, both TypeScript projects, production build, standalone Node valuation and authenticated account-summary service. Documentation links #49080163511 passed. Only documentation checkpoint updates follow this code head.
