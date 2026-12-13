## 2026-12-13 — Startup cloud-loading and repeated currency prompt (in progress)

User-reported UX: the startup screen exposed module-sync waiting text instead of the normal app shell, and the currency-preference prompt could appear again before the account's saved preference had loaded.

Source findings:
- `App.tsx` replaced the entire app shell with a plain status page while any UID-owned workbook snapshot was unresolved. The all-workbook cloud-readiness gate is a deliberate data-safety boundary and must remain; removing it could expose empty or stale financial state.
- `CurrencyOnboardingModal` evaluated the in-memory `seen=false` before `useSyncCurrencyPreference` finished reading the signed-in UID's profile. That allowed the prompt to flash on a returning account/device. A saved currency selection could also exist without the onboarding marker.

Changes on `fix/startup-sync-loading-and-currency-prompt`:
- Keep the normal sidebar/top bar mounted during auth and cloud startup; use the existing page skeleton as an opaque mask until all account-owned cloud snapshots are ready. The financial data gate is unchanged.
- Report startup waiting/failure through one concise toast rather than a module-status start page. A failed cloud read still hides financial data and retains the recovery export route.
- Hide the quick-add FAB while authentication or cloud data is unresolved, so no financial create action is available behind the startup skeleton. The normal shell navigation remains visible.
- Expose account-preference readiness from `useSyncCurrencyPreference`. Show currency onboarding only after the active signed-in account profile has loaded and the terms gate is accepted. A non-empty saved currency selection is treated as already configured, preventing a redundant prompt.
- Added regression coverage for delayed/failed profile reads, saved currency preferences, prompt visibility and startup skeleton behavior.
- The Suggested Links auto-popup now also waits for the signed-in account's cloud preference read. A stale cached `popup=true` cannot open a dialog before the current cloud value is confirmed; the preference control and review scan remain disabled until that read succeeds. Added a regression for cached-true/cloud-false.

Exact-head GitHub Actions validation passes: full webapp test suite; both TypeScript projects; production build; standalone Node valuation build; authenticated account-summary HTTP service check; and documentation-link validation. Read-only production browser acceptance after the Pages deployment remains outstanding. No live financial data was mutated; browser inspection was read-only.

The live production app was checked in a fresh signed-out browser session: the required “Before you continue” terms gate appeared over the normal Dashboard, not a module-sync console. The connected signed-in browser tab also showed the normal app shell and BLDN Analytics. Neither read is a branch-preview acceptance test; the signed-in tab was not reloaded.

---

# Current delivery status

## User, client and release-safety boundary — 2026-12-07

- **User scope:** I am the sole user of WealthCrescent unless I explicitly state otherwise. Do not assume a public launch, external customers or multiple real-world users. Still preserve strict Firebase UID/account isolation because my own accounts and devices must never contaminate one another.
- **Live data:** Firebase contains live, important financial data. Treat every cloud read, write, migration, import, restore, reset, account switch and sign-out as a high-impact financial-data operation. Never use real financial records as test fixtures.
- **Release gate:** WealthCrescent is a financial app. I cannot launch it while known bugs, unverified data-integrity paths or required acceptance checks remain. Do not recommend or perform a launch/rollout until the relevant workflows are fully verified, regression tests and exact-head CI pass, and there is no unresolved risk to anyone's data. If a behavior is uncertain, fail closed and keep it out of release.
- **Current client reality:** I currently use WealthCrescent on the **web only**. The mobile/native app is not currently a usable, validated counterpart; treat it as an incomplete preview/illusion, not a production-ready app or evidence of cross-platform parity. Do not claim mobile readiness until real device workflows and data safety are independently verified and I explicitly approve that status.
- **Change discipline:** Prefer synthetic fixtures and read-only browser/device checks. Preserve live Firebase records, existing account/broker boundaries and recent changes. Never perform destructive or live-data experiments without explicit authorization and a verified recovery path.

## P0 — cloud-only web persistence (PR #198)

[Draft PR #198](https://github.com/ranamrameez/WealthCrescent/pull/198) delivers the web-only cloud-persistence release slice. The supported live client is the web app; Android remains an incomplete development preview and is not part of this release.

**Verified in source on the current branch:** normal web application code no longer writes or hydrates account/financial data through app-owned localStorage, sessionStorage or IndexedDB. Workbook state is memory-only and loads from authenticated UID-scoped Firebase RTDB paths. Missing cloud paths initialize empty; auth resolution and UID transitions reset in-memory account state before pages are exposed; failed cloud reads remain fail-closed. Account preferences that must persist are cloud-backed. QSE/PSX reviewed statement imports use cloud revision/fingerprint transactions rather than local persisted snapshot guards.

**Recovery and sign-out:** explicit device recovery export reads legacy browser snapshots/preferences, including known dynamic legacy keys, but does not restore or upload them automatically. Web sign-out first signs out of Firebase, resets all account-owned in-memory stores/caches, removes only WealthCrescent-owned storage keys/prefixes, and deletes the legacy `wealthcrescent-finance` database. It preserves unrelated storage on the shared `ranamrameez.github.io` origin. Firebase SDK-managed auth persistence is handled by Firebase.

**Release boundaries:** the native Android client is an incomplete preview, not production-ready or a supported financial client. Native legacy Cash remains recovery-only; extension storage also remains separate follow-up work. Neither is represented as ready. Android preview publishing is now manual-only and must not run automatically on merge.

**Validation:** exact-head web tests/build/type-check, documentation-link checks and required Android build checks are being run. No Firebase production rules or live financial records were modified. Do not merge until the final exact head is green and a read-only web smoke test has been completed.

[Open the live web app](https://ranamrameez.github.io/WealthCrescent/) · [Publishing and version details](../../docs/APP_LINKS.md)

## Main baseline — 2026-11-22

[PR #51](https://github.com/ranamrameez/WealthCrescent/pull/51) merged as `6dda934`. [Actions 569](https://github.com/ranamrameez/WealthCrescent/actions/runs/44551173630) passed on its exact PR head. Browser and emulator acceptance remain open. Payment scheduling is inactive. Use the [delivery task register](MULTI_AGENT_WORKFLOW.md) for current scope, ownership and independent merge instructions. Earlier checkpoints below describe the pre-merge state.

## Latest verified continuation — 2026-11-19

The personal-finance workflow audit and matching limits are in [Organize](ORGANIZE.md). The shared global suggestion inbox supports subscriptions and Bank/Cash/card/investment transfer records, optional popup, manual scans, pending review and account-checked device preferences. Categories includes management/groups, date/source filters and currency-separated native amounts and transaction links. Custom 28-day subscription recurrence is covered. Main through PR #55 is integrated while preserving PR #53/#54. Source `a3aeae02` passed Actions 565: 195 files / 1,484 tests, broker regressions, both TypeScript projects and production build. PR #51 is mergeable and remains draft for the wider gates below. No browser visual acceptance or production merge is claimed.

Payment execution-history backup and reviewed atomic restore are implemented in `57031242` and passed Actions 567 (197 files / 1,504 tests and build). Device-local export remains separate; scoped maintenance preserves unrelated drafts. App Data read migration is verified locally, and shared search/category record-query migration is the next claim. Read the [shared register](MULTI_AGENT_WORKFLOW.md) for ownership and current task evidence. Historical checkpoints below retain their original scope.

Actions 448 passed on 4f367f8a, the published reviewed workbook-import checkpoint. Import apply now also verifies the preview was reviewed under the current account. Guarded archive restore is available from the installment ledger. The integration test covers account-scoped review, typed confirmation, focus restoration and archiving the displaced ledger. Desktop and mobile browser acceptance are pending because the local browser environment could not reach the fixture.

Latest evidence: independent source 730733fd passed Actions 447 (176 files / 1,334 tests and build). The reviewed workbook-import continuation passed 7 focused files / 27 tests and final TypeScript/production build. Read-only browser verified actual workbook totals and date diagnostics, then cancelled. Imports preserve archived originals and reject stale/link/budget/fine conflicts. Archive browser acceptance and the broader remaining backlog are still open.

2026-11-07 priority clarification: irregular EMI needs independent contract events, dated payments and many-to-many allocations; current month-keyed repayment editing is insufficient. See EMI_IRREGULAR_PAYMENTS.md for the reference report, migration plan and a spreadsheet-versus-backup conflict. Earlier reported remaining is backup-based, not reconciled to the newly supplied spreadsheet.

Current continuation implements the independent contract/payment path: optional persisted obligations and explicit allocation splits, actual-only fixed-total debt, partial/late/advance receipts, monthly/event reports, shared charts and accessible tables, linked Bank/Cash completion with one economic movement, open remainder plans and default bank routing. 10 focused files / 93 tests passed; both TypeScript projects and the final checkpoint production build passed. Resulting-head full CI remains required. Read-only browser opened/cancelled contract review; no real loan was adopted or receipt changed. Reviewed workbook migration, archive recovery and planned card-funded charge linkage are implemented. Unlinked independent receipts support dated partial/full reversals. Coordinated funding-ledger reversals, lender-specific interest policies, allocation recovery and remaining UI/export/period parity are open. Host Vite dev server was restarted on port 5173 for browser testing.

Updated 2026-11-07. This is the concise status index; SESSION_HANDOFF.md records exact checkpoint evidence, DELIVERY_CHECKLIST.md retains detailed scope/history, and CALCULATION_ENGINE_ARCHITECTURE.md remains the architecture contract. Historical notes do not override the current status here.

## Delivery and data safety
- Published EMI repair: cde1280cf917975afe9c9c69c87e6a8538c592dd; Actions 446 passed 173 files / 1,322 tests, broker regressions, both TypeScript projects and production build. Recorded-versus-estimated balances, save-time linked-plan refresh, booking/first-installment dates, advance/price basis, month intervals and schedule-only bigger installments are implemented. See EMI_INSTALLMENT_MODEL.md. Focused acceptance: 10 files / 139 tests passed; 6 service tests passed again after fixture type corrections. Final local rerun exhausted Windows/Node memory; exact-source CI supplied the final full validation. Existing inconsistent/future-dated private records are preserved for review. No actual loan/payment was changed in browser.
- Source provenance/lifecycle continuation: explicit EMI/subscription provenance survives manual fulfillment; cancelled source series retain fulfilled history and suppress unresolved occurrences. Six files / 50 tests and both TypeScript projects/production build passed before the EMI slice.
- Existing branch: fix/net-worth-dashboard-parity-and-accounting; draft PR 51 only. Nothing merged/deployed by this work.
- Published checkpoint: 7ac9cf8b054931a86191afc40c85fd4a269ec2be passed Actions 445. Previous 128d1391639ee46c6a7b807275b4332726d3a03b / Actions 444 passed 170 files / 1,297 tests and build. Earlier 321b18ac passed 167 files / 1,271 tests in Actions 441.
- Collection-aware movement/allocation identity and explicit link matching shipped in 7ac9cf8b and passed Actions 445. EMI source cde1280c passed all Actions 446 checks. The following documentation-only checkpoint does not change application source; retain draft status for the wider remaining scope.
- No private backup imported, no real user ledger created/settled/deleted, no private proof screenshots uploaded. The only committed sample images are the user's approved stock UI references in docs/ui-samples.

## Completed implementation
| Area | Behavior and evidence boundary |
| --- | --- |
| Calculation authority | CalculationEngine facade exposes deterministic domains; new dashboard, Banking, Planning, movement and manual fulfillment slices use services. This is not yet an all-app migration. |
| Funds correctness | Missing legacy cash-inclusion setting means holdings-only; explicit settings remain authoritative. No invented deposits. Native PKR holdings reconciled read-only against supplied backup. |
| Broker correctness | Every included broker valued independently using its own accounting settings/currency; active arrays beat stale snapshots; archived history retained. |
| Reporting | Exact calendar/custom dates; currency separation; current/historical net-worth valuation, missing FX/opening warnings; month widgets and local charts. Canonical actual movement adapters cover Cash, Bank, Rentals, cards, recorded personal-loan/EMI repayments, Funds and all QSE/PSX brokers. |
| Movement classification | Explicit rental/loan links count domain event once. Internal transfers/card repayments excluded from combined totals and viewable separately. Purchases/sales are investment movements; repayments financing; explicit fees/dividends separate. Unclassified account movement stays visible. No fabricated contract receipts, schedule settlements or principal/interest allocations. |
| Breakdowns | Actual/pending/planned populations; category/module/account-source/plan-group/movement-kind dimensions; matching chart/table and contributing-record detail. |
| Calendar plans | Exact 1/3/6/12 calendar-month windows and recurrence expansion; source-native cash/bank/rental/card/personal-loan plans. Only actual records become actuals. Standalone schedules and investment trade-plan sketches require remaining adapters/clear estimate labels. |
| Manual plan completion | Cash/Bank/cards and Rentals use authenticated services, deterministic occurrence/provenance checks, reviewed-source validation, local rollback and existing explicit Mark as done semantics. New native actuals preserve plan/group links. Existing unlinked history stays unallocated. This is not backend automation or atomic cloud execution. |
| Shared UI | Existing Comfortable/Compact/Console repaired; no new mode. Main/support/extra figure hierarchy, semantic icons/arrows, dashboard outer-section collapse only, dismissible Notice, mobile menu inside topbar, shared date/filter controls, sectioned/typeable shared dropdown and entity finder. Full app acceptance remains open. |
| Themes/charts | Nine theme profiles retained; shared Chart.js registration/renderers/style/interaction helpers, soft visuals and nearest-position hover/guideline behavior implemented. Complete app audit remains open. |
| Categories | General defaults plus preserved custom/legacy identities; authenticated category creation service. No automatic semantic remapping of historical records. |
| App Data | Visible Remove all app data section; typed phrase + confirmation, confirmed-user checks, acknowledged atomic reset of 18 financial paths and pending-payment execution history and local sync-queue invalidation. UI verified without deleting real data. Login/appearance/shared market data preserved. |

## Remaining work and acceptance criteria

- Transfer and personal-loan payment edit popups can attach a missed link while retaining the original record. Bank and Cash counterparts can be selected from existing unlinked records or created. Linked batch rows offer a coordinated edit action that refreshes the row while preserving other drafts. Credit cards use the shared form for charges, payments, fees, markup and cash advances. Transfer field groups wrap side by side at wider sizes. Fullscreen exit uses distinct inward corners. Desktop/mobile browser acceptance remains open.

Use the [delivery task register](MULTI_AGENT_WORKFLOW.md) to coordinate ownership across agents and sessions.

### 1. Complete reporting and calculation contracts
- Publish/verify the current unified dashboard actual-population slice; check the new exact head in CI.
- Carry explicit EMI/subscription provenance into future actual completion records so classification can use source identity. Preserve unknown historical records.
- Upcoming labels standalone renewal and legacy EMI estimates. Money in/out includes uncovered subscription renewals as planned estimates using the same funding checks. Active same-day funding plans offset the matching reviewed installment by obligation ID and currency. Partial funding leaves a visible remainder and conflicting plans leave the contract obligation visible. The canonical movement-report adapters for other standalone schedules remain open.
- Dated QSE and PSX trade estimates are shown by broker and strategy in Money in/out. Strategy dates remain as entered and fee overrides carry into executed trades. Saved scenarios remain separate from cleared and pending transactions.
- The cleared movement report compares the selected period with an immediately preceding equal-length period and provides both sets of records. A previous-calendar-month preset compares completed months in full and aligns month-to-date cutoffs where possible.
- Cash and Bank funding stays visible if the linked Rental or loan record is missing. When the exact linked record is present, it represents the movement once. Link resolution distinguishes module, source and record IDs, including IDs containing colons, and leaves ambiguous legacy links unresolved.
- Finish all allocation drilldowns and source inclusion/empty/negative/FX/opening acceptance cases.

### 2. Unified currency-owned budgets
Implemented core/service/Planning UI now includes optional definitions/allocations, monthly overrides, explicit refunds, partial/unallocated conservation, ambiguous scopes and three rollover policies. Monthly budget balances and allocation details export to CSV. Reviewed CSV import can add budget definitions in one batch. The shared batch editor updates monthly limit overrides for the displayed period. The definition batch editor updates names, default limits and rollover while preserving existing monthly overrides, scopes and allocations. The engine leaves ambiguous legacy identities unallocated. Monthly budget balances show pending and planned outflow reservations, their contributing records, and the amount available after reservations. Analytical, theme and mobile acceptance remains open. The original detailed requirements below remain the full acceptance checklist, not a claim they are all done.
- Add backward-compatible category/project allocation definitions with explicit currency, month/period, limit and rollover policy. Preserve FinancePlanGroup/native plan IDs.
- Keep legacy currency-agnostic BankSettings.budgets unassigned until explicitly scoped; never apply one target in multiple currencies.
- Compute actual/allocated/unallocated, remaining, refunds and rollover through CalculationEngine. One actual must not be counted twice globally when category/project dimensions overlap.
- Add service commands with auth/stale/finite-value/source checks; shared editor, monthly views and detail records. Test negative/refund/zero/currency/boundary cases.

### 3. Finish UI-to-service migration
- Cash, cards, Rentals, EMI, personal loans, Subscriptions, Funds and exchange UI still contain legacy store/calculator access. Migrate reads and commands by verified vertical slice; facade renaming alone is insufficient.
- Complete embedded Planning editors/batch actions, source regeneration/relink/delete paths, common entity/record/category/position/advice widgets and import/export commands.
- Preserve FIFO versus advisory lots, broker/currency isolation, fee treatment, unmatched SELL guards, active filters and Android/WebView/auth behavior.

### 4. Safe payment persistence and pending-only automation
- Explicit uploads and routine per-workbook sync use RTDB transactions. Competing changes stop sync and preserve the local workbook for export. Atomic multi-workbook payment persistence and conflict recovery remain open.
- Generic transfer edits and deletes protect independent installment receipts and their Cash, Bank or card funding records. Coordinated reversals remain open.
- The draft Cash and Bank persistence command uses deterministic occurrence IDs and one account-scoped transaction for the pending native record, plan link and execution history. Fixture tests cover replay, retry, stale or cancelled plans and auth changes. The command is isolated from UI and scheduling. Verify account-root rules and RTDB emulator behavior, then integrate settlement, backup before activation. Money in/out keeps matched Cash and Bank occurrences in Pending. Planned movement and Upcoming omit those occurrences while later recurrence dates remain visible.
- Add opt-in eligible outflow policies and backend scheduled execution. Skip fulfilled/cancelled/archived/deleted/inactive/excluded sources and income. Never move real money.
- Draft full settlement updates the native Cash or Bank entry, matching plan occurrence and execution history together. Draft void removes the pending entry and retains its execution history. UI integration, partial settlement and reconciliation are open. Pending stays pending until explicitly settled.
- Verify duplicates, interrupted retries, simultaneous clients, auth changes, month-end/leap boundaries and cancellation before enabling the scheduler.

### 5. App-wide UX acceptance
- App-wide keyword search is integrated in the shared topbar. Its results page searches account-scoped native records and supports module and submodule filters and native-view links. Narrow mobile browser acceptance remains open.
- Audit every module aggregate/detail page against PAGE_TEMPLATE_GUIDE: shared scoped controls, summaries/plans/history/analytics/ledger, modify/batch/import/export parity and currency-safe all-entity totals.
- Finish global finder Cash/exchange/broker/position coverage and shared-filter preservation. Check independent favorites, keyboard, disabled/no-result and popup placement.
- Audit every chart consumer for shared renderer use, full-plot hover/guideline, units/denominators/date labels, truthful scales/negative/zero/missing cases, table equivalents, mobile sizing and reduced motion.
- Review all nine themes in light/dark and the three existing densities, mobile topbar/sidebar overlap, focus/escape/backdrop, heading gaps, table/form readability and section-only collapse.

### 6. Final delivery gates
- Run focused regressions for each change, full suite, both TypeScript projects and production build; inspect the complete diff and preserve all user changes.
- Browser-check desktop/mobile with fixtures and representative existing records read-only; do not use real financial writes as UI tests.
- Use a scoped PR from current main. Verify CI on its exact head, complete its applicable acceptance and merge it independently of other groups. Record the evidence and verified merge in the claim PR and affected docs.


## 2026-12-13 — bank statement-import action follow-up (PR #198)

The account-level **Import transactions** action was losing its event when the Transactions card was collapsed: the file-input listener lived inside the card body, which is unmounted while closed. The compact account-scoped import component now stays mounted beside the collapsible page sections, preserving the direct user-gesture file picker and the existing statement review/import workflow. This is combined with the cloud-only web persistence change in PR #198; local browser snapshots are not automatically uploaded to Firebase. Exact-head CI is running. Do not merge until all required checks and read-only signed-out browser acceptance pass. UBL PDF parser support remains isolated in PR #197.


## 2026-12-13 — Data Management Center

PR #200 is in progress on `work/data-management-center`. It repairs the Bank statement import review footer, adds signed Amount and separate Debit/Credit mapping, confirmed additive imports, and initial Organize → Data Management Import/Export/Clear routes. Bank transaction import/export and full-account backup/restore are available in the branch. Account-wide reset is backup-first and requires typed plus final confirmation; per-module Clear remains disabled pending scoped recovery and linked-transfer preservation. Exact-head CI and read-only browser review remain outstanding.
