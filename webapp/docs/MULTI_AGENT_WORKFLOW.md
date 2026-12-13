# Parallel delivery after PR #51

[PR #51](https://github.com/ranamrameez/WealthCrescent/pull/51) merged into `main` as `6dda934`. Start every follow-up from current `main` and use a separate branch and PR for each independently releasable slice. The [delivery status](CURRENT_DELIVERY_STATUS.md) supplies detailed acceptance criteria. The register below defines ownership boundaries.

## Platform registers

- [Web frontend](DELIVERY_REGISTER.md)
- [Backend](../../functions/DELIVERY_REGISTER.md)
- [Native Android](../../android/DELIVERY_REGISTER.md)

Use the same claim ID across platform work and cross-link dependencies in PRs. Android native sign-in and web sign-in recovery can ship independently.

## Claim, deliver, and merge

1. Read this register, the current handoff, the affected module docs, and open PRs. Pick one ready group or one named task in it. Claim only work you can own through merge. If a group needs several PRs, list the planned slices and their order in the first PR.
2. Before editing shared product files, publish the claim in a draft PR against `main` using a small scope-note commit. Use the group ID in the PR title and list your agent/session, date, tasks, affected areas, verification, and any genuine dependency. Check open claims and remote branches before starting. Use the branch name `work/<group-id>` for a whole group or `work/<group-id>-<task>` for a named slice. If a branch or PR already claims overlapping scope, coordinate with its owner or pick a distinct task. Check with WC-TR coordination before taking over the existing search/category migration claim.
3. Implement the complete claimed behavior in small commits. Run relevant regressions, the webapp suite, both TypeScript checks and production build for product changes. Exercise changed browser workflows on desktop/mobile with fixtures and use emulator checks for RTDB persistence, as applicable. Keep unverified activation paths disabled.
4. Mark the PR ready, verify GitHub Actions on the exact head, resolve review feedback and conflicts, and merge it into `main` as soon as its own acceptance and repository checks pass. Recheck CI after head changes. No other group's PR is a prerequisite unless the behavior genuinely depends on it. Merge ready slices as they pass and link the next PR from the claim if the group spans multiple slices.
5. Stay with claimed work through development, CI, corrections, merge and merge verification. A pushed commit, open PR or pending check is an intermediate step. If genuinely blocked after trying available recovery, record the precise blocker, evidence, remaining work and whether you retain ownership in the PR. Finish and merge any independent slice, then claim the next ready, unowned task without waiting for another prompt. Release unfinished claims explicitly so another agent can resume.

## Continuation checklist

| State | Required next action in the same turn |
| --- | --- |
| Resuming with an actionable claim | Resume the claimed task before selecting a new one. |
| Implementation complete or PR open | Run outstanding checks, wait for CI, address failures, conflicts or review feedback, then merge once accepted. |
| A slice has merged | Verify it on `main`, record the merge and check evidence, and start the next slice in the claim. |
| Final slice has merged | Record the claim as complete, refresh the register and open PRs, then claim and start the next ready unowned task within scope. |
| External blocker survives recovery | Document the evidence, remaining action and ownership in the claim PR. Finish any independent slice and start the next ready task. End the turn only when no in-scope work can advance or the user asks you to stop. |

## Follow-up groups

| Group ID | Pick up together | Scope and merge acceptance |
| --- | --- | --- |
| `organize-search` | Shared search/category query service, global search and finder verification | Preserve ownership, native amounts, source/date filters and broker links. Verify Categories, Suggested links, Scan now and search on desktop and narrow mobile. The pre-merge search/category migration was claimed by WC-TR coordination. Confirm whether that claim is active; mobile checks need a working browser or fixture preview. |
| `movement-reporting` | Money in/out and Upcoming adapters, provenance, source and allocation drilldowns | Deliver by adapter or report slice. Verify actual/pending/planned classification, deduplication, source and FX boundaries, and totals against detail rows. Use current native contracts. |
| `budget-acceptance` | Budget calculation and Planning UI acceptance | Verify currency/scope isolation, allocation conservation, refunds, reservations, rollover, CSV and mobile workflows. Own budget-specific fixes. |
| `installment-recovery` | Lender interest policies, allocation/archive recovery, ledger reporting and export parity | Verify existing contracts and irregular receipts with fixtures. Keep coordinated funding-ledger writes in the separate reversal group. |
| `funding-reversals` | Coordinated reversal of linked installment receipts and Cash, Bank or card counterparts | Verify linked-record protection, atomicity, retries and reporting. If an atomic write contract is missing, land that prerequisite as its own tested slice or document the specific dependency on `payment-persistence`. |
| `payment-persistence` | Atomic Cash and Bank pending creation, settlement and void, RTDB rules/emulator and backup integration | Verify owner isolation, concurrent writes, retries and conflicts, backup/restore/reset, and pending reporting. Deliver emulator and explicit settlement UI slices independently as ready. Keep scheduling inactive. |
| `payment-scheduling` | Opt-in eligibility and pending-only scheduler activation | Eligibility and inactive scaffolding can merge independently when tested. Activation depends on verified `payment-persistence` and end-to-end fixture acceptance, including recurrence boundaries and cancellation. Never move real money. |
| `module-services` | Remaining legacy UI-to-service migration | Claim one module and named workflow at a time, including Planning, Cash, Banking, card, Rental, loan, Subscriptions, Funds or exchange slices. Preserve compatibility and native semantics. Keep changes owned by the specialist groups above out of a generic migration PR. |
| `ux-acceptance` | Page templates, shared controls, charts, themes, densities and keyboard/mobile checks | Claim one module or one shared control at a time. Include responsive transfer groups and fullscreen controls as applicable. Use fixture data, record browser evidence and merge each fixes PR independently. |
| `trading-acceptance` | AHL broker-export and desktop/mobile verification for merged trading tools | Verify reviewed order and cash imports, Trade Journal and PSX Profiler with authorized local fixtures. Keep private statements and values out of PRs. Merge focused fixes independently. |
| `data-management-center` | Bank import footer/mapping repair and reusable Organize > Data Management Import/Export/Clear center | Start with Bank signed Amount and separate Debit/Credit mapping. Reuse existing readers and module services. Expose only verified adapters; clear/reset must have durable scoped before-images, atomic writes and linked-transfer preservation. Full suite/build/docs links and fixture browser acceptance required. See [claim](claims/data-management-center.md). |

## P0 cross-platform claim

- `cloud-only-persistence`: [Draft PR #198](https://github.com/ranamrameez/WealthCrescent/pull/198). The current supported release target is web-only: authenticated UID-scoped Firebase data is authoritative; browser workbooks are memory-only; no app-owned browser persistence writer/hydration path remains; reviewed QSE/PSX imports use RTDB transaction guards; legacy browser data is read-only recovery. Android remains an incomplete preview and extension storage remains separate follow-up work, neither is represented as production-ready. See [claim scope and current status](../../docs/claims/cloud-only-persistence.md). Keep PR #197 unrelated and untouched.

## Active follow-ups

- **In progress — startup cloud-loading and currency preference prompt:** [claim](claims/startup-sync-loading-and-currency-prompt.md), branch `fix/startup-sync-loading-and-currency-prompt`. Preserve the UID-scoped cloud-readiness gate; replace the plain startup status page with the normal shell and skeleton/toast, and wait for the account profile before showing currency onboarding. Hide quick-add actions until cloud readiness is confirmed. Exact-head tests/build/CI and read-only branch-preview browser acceptance are pending. The Suggested Links auto-popup also waits for its cloud preference read so stale cached `popup=true` cannot reopen a dialog.

- **Completed — `bank-pdf-import-ubl`:** PR [#197](https://github.com/ranamrameez/WealthCrescent/pull/197) merged into `main` as `13ae0d0a01642a9386c3249cde397131cff6eadf`. UBL multi-column PDF parsing, conservative one-to-one matching, additive import choices and regression/documentation updates are complete. The supplied private account statement was not committed.
- Check open PRs for current claims. The dashboard movement slices below are merged.

### Completed dashboard movement slices

| Slice | Merge and verification |
| --- | --- |
| Cleared monthly analytics | [PR #57](https://github.com/ranamrameez/WealthCrescent/pull/57) |
| Monthly plan populations | [PR #73](https://github.com/ranamrameez/WealthCrescent/pull/73) and [Actions 605](https://github.com/ranamrameez/WealthCrescent/actions/runs/45084843761) |
| Cleared currency period drilldown | [PR #77](https://github.com/ranamrameez/WealthCrescent/pull/77) and [Actions 612](https://github.com/ranamrameez/WealthCrescent/actions/runs/45085140393) |
| Upcoming native currency breakdown | [PR #80](https://github.com/ranamrameez/WealthCrescent/pull/80) and [Actions 616](https://github.com/ranamrameez/WealthCrescent/actions/runs/45085223405) |
| Remaining-plan row identity | [PR #84](https://github.com/ranamrameez/WealthCrescent/pull/84) and [Actions 622](https://github.com/ranamrameez/WealthCrescent/actions/runs/45085451206) |
| Money in/out currency summary details | [PR #86](https://github.com/ranamrameez/WealthCrescent/pull/86) and [Actions 634](https://github.com/ranamrameez/WealthCrescent/actions/runs/45085583814) |
| Dashboard currency drilldown keyboard controls | [PR #87](https://github.com/ranamrameez/WealthCrescent/pull/87) and [Actions 639](https://github.com/ranamrameez/WealthCrescent/actions/runs/45085826183) |

Interactive dashboard acceptance remains open. The local Chromium runtime failed before page load because it could not create its process socket. A fixture preview in a working browser is needed for desktop and mobile checks.

## Priority work and app-wide audits

Claim these IDs using the same PR workflow above. Each audit can close independently once its coverage, evidence and actionable findings are published. Open a separate implementation PR for each substantial fix. For each finding, record severity, affected route or workflow, fixture or read-only evidence, expected behavior, owner, and linked fix. Track coverage as passed, failed, blocked or pending with the tested commit, environment and date. Use synthetic fixtures or authorized read-only samples. Keep credentials, tokens and private financial records out of logs, screenshots and PRs.

| Priority / ID | Scope | Acceptance |
| --- | --- | --- |
| P0 / `auth-google-recovery` | Reproduce the reported Google sign-in regression on production web and Android's supported sign-in path. Compare the last working release and check authorized domains, OAuth redirect URI, storage restrictions, callback/result handling and session persistence. | Record the verified cause and affected environments. Restore sign-in, return to the intended app route, and verify reload, logout, account switching, cancellation and visible errors on desktop/mobile. Check Android external browser handoff and session return separately. Use staging or an approved test account. Record any console-side change with its owner and rollback. |
| P0 / `audit-data-access` | Inventory every browser and Android path that touches Firebase RTDB, including legacy reads, writes, listeners, imports, exports, backup/reset, preferences and public market feeds. Verify which rules are deployed and check auth, owner isolation, Functions privileges, dependencies, secret handling, Android bridge and any extension surface. | Record anonymous, owner and other-account outcomes with fixtures in staging/emulator. Escalate confirmed exposure immediately and prioritize containment. Identify each path's current callers and migration owner. |
| P1 / `backend-foundation` | Extend the existing Firebase Functions backend with authenticated commands and queries for private data. Derive ownership from the verified Firebase identity, validate inputs, and keep Firebase Admin credentials and database operations server-side. | Verify owner access, denied anonymous/cross-account requests, and invalid input in emulator/staging. Set up safe logs, least privilege, appropriate request limits, and retry/conflict handling. Merge the foundation separately once verified. |
| P1 / `backend-migration` | Move one complete flow at a time to the backend. Cover private ledger reads and writes, subscriptions/listeners, imports, backup/restore/reset, preferences and any remaining direct clients. Inventory market data separately and serve it through a suitable limited endpoint if direct database access is being retired. | For each flow, verify old data, balance/currency parity, offline behavior, multi-device convergence, Android compatibility, and interruption/retry recovery. Stage cutover with a tested rollback. Once all required clients are migrated, deny direct client database access in rules and confirm from deployed web and Android builds that normal flows use the backend and direct reads/writes fail. Keep Google sign-in recovery independently releasable. |
| P1 / `audit-calculations` | Reconcile balances, counts and totals across ledgers, dashboard, planning, reports and exports. Cover money in/out, linked records, fees, transfers, opening balances, FX, installments, budgets, FIFO/advisory lots and broker isolation. | Use independently calculated fixtures and matched source records. Check date boundaries, actual/pending/planned distinctions, rounding, refunds, reversals, missing values and duplicate imports. Reconcile totals to drilldowns under identical filters. |
| P1 / `audit-data-protection` | Review data collection and access, account switches, browser storage, notification drafts, backup/export, restore/reset, deletion and recovery, analytics/logging and retention. | Test with two fixture accounts and storage failure scenarios. Confirm isolation, minimal data collection, safe exports, explicit destructive confirmations and recovery without data loss. Track gaps independently of backend delivery. |
| P2 / `audit-ui-ux` | Walk primary workflows on desktop, narrow mobile and Android WebView. Include navigation, keyboard/focus, accessible names, contrast, themes/density, charts/tables, and loading, empty, error and slow-network states. | Record representative coverage by route and viewport. Assign fixes by shared control or module and verify keyboard and touch behavior. |
| P2 / `audit-page-parity` | Compare list/detail, dashboard/module/report and web/Android workflows. Check filter persistence, shared controls, add/edit/transfer, batch, import/export, fullscreen and chart-to-table parity where applicable. | Maintain a page-by-capability matrix with legitimate exceptions, gaps, responsible workstream and verification. Coordinate with `ux-acceptance` and `audit-calculations` to avoid duplicate claims. |
| P2 / `audit-reliability-performance` | Review startup, route changes, large ledgers and imports, offline/reconnect, sync conflicts, browser compatibility, background jobs, dependency/runtime maintenance and deployment health. | Record baseline measurements and failure/recovery evidence. Verify deployments and rollback with fixtures and check that operational alerts exclude private values. |

Architecture evidence is in [firebase.json](../../firebase.json), [Functions](../../functions/package.json), and the [Android handoff](../../android/README.md). Use the [Firebase redirect guidance](https://firebase.google.com/docs/auth/web/redirect-best-practices) to select a recovery path after reproduction. Database protection is enforced by deployed rules and backend authorization. Public Firebase Auth configuration may remain in the client.

### Coordination checkpoint — 2026-11-22

- Merged: cleared monthly movement analytics ([#57](https://github.com/ranamrameez/WealthCrescent/pull/57)), installment ledger and monthly chart exports ([#58](https://github.com/ranamrameez/WealthCrescent/pull/58), [#62](https://github.com/ranamrameez/WealthCrescent/pull/62)), AHL order review and real export verification ([#60](https://github.com/ranamrameez/WealthCrescent/pull/60), [#61](https://github.com/ranamrameez/WealthCrescent/pull/61)).
- Open at this checkpoint: PSX Profiler desktop/mobile verification ([#59](https://github.com/ranamrameez/WealthCrescent/pull/59)). Check current PR status before taking overlapping work.
- The priority work above is ready for claims except backend steps with the explicit prerequisites listed in their acceptance criteria. The reported sign-in failure still needs reproduction and diagnosis.

## Historical PR #51 task register


| Task | Status | Owner and branch | Scope or evidence |
| --- | --- | --- | --- |
| Link existing payments from transfer edit and batch editor | Done | WC-TR coordination, PR #51 | Existing record IDs and metadata survive linking; Bank/Cash peers can be reused. Batch rows open coordinated edits and retain other drafts. Shared card entry, wrapping field groups and distinct fullscreen icons included. |
| Make transfer form groups responsive | Done | WC-TR PSX session, work/responsive-transfer-form | `be77c4d2` wraps field groups in their existing order. Desktop and mobile interactive acceptance remain open. |
| Preserve the QSE statement reconciliation in the delivery branch | Done | WC-TR coordination, PR #51 | Integrate `main` at `32c289aa`, which contains merged PR #53. |
| Integrate latest main with PR #55 | Done | WC-TR coordination, PR #51 | `a3aeae02` retains Al Habib imports, Trade Journal, PSX Profiler and Organize. Resolved three conflicts preserving both sides. Actions 565 passed 195 files / 1,484 tests, broker regressions and production build. GitHub reports mergeable. |
| Integrate the PSX cash reconciliation from main | Done | WC-TR coordination, PR #51 | Merged main at `23085a33` and kept both release notes. |
| Protect linked independent installment receipts from generic edits and deletions | Done | WC-TR coordination, PR #51 | Shared transfer actions, bank account changes and loan deletion. Cash, Bank and card fixtures passed with the full suite. |
| Coordinate reversal with the funding ledger | Ready | | Depends on linked-receipt protection and atomic payment persistence. |
| Reset pending-payment execution history with app data | Done | WC-TR coordination, PR #51 | The atomic full reset clears execution history together with all 18 workbook paths. Focused reset, payment and maintenance tests passed. |
| Include payment execution history in full backups | Done | WC-TR coordination, PR #51 | Single-snapshot cloud export, separate local export and reviewed account-root restore preserve history with every module. Scoped sync maintenance retains unrelated drafts and failed-restore edits. Fifty focused service/sync/UI tests and production build passed. Actions 567 passed 197 files / 1,504 tests and both build checks on `57031242`. |
| Wait for cold-loaded receipt archive UI in tests | Done | WC-TR coordination, PR #51 | Waits up to five seconds for the actual lazy dialog with a bounded test deadline; all scope, focus and native-restore assertions remain. Seven focused files / 53 tests passed. |
| Move App Data local-export reads into a service | Done | WC-TR coordination, PR #51 | App Data now reads and writes through services. Local export retains unsynced values in an isolated snapshot; module factories, labels and local coverage are checked against the same registry. Twenty focused tests and production build passed. |
| Move shared search and category record reads behind a service | In progress | WC-TR coordination, PR #51, 2026-11-19 UTC | Auth/owner-gated native search snapshots and source subscriptions, pure transfer navigation, and a thin query hook. Preserve global search/category filters, original amounts and broker links. |
| Integrate and verify atomic multi-workbook payment persistence | Ready | | Verify the owner-only RTDB rules and emulator behavior. Integrate pending records with reporting, deliberate settlement, backup and reset before activation. |
| Count pending Cash and Bank occurrences once in movement reports | Done | WC-TR coordination, PR #51 | Focused movement regressions cover explicit linkage, recurring dates, bank-account scope and removal. |
| Hide already-pending Cash and Bank occurrences from Upcoming | Done | WC-TR coordination, PR #51 | Service test verifies that adding and removing a linked pending record refreshes Upcoming while keeping later recurring occurrences. |
| Add atomic pending Cash and Bank occurrence persistence | Done | WC-TR coordination, PR #51 | Draft service and transaction fixtures cover occurrence identity, replay, concurrent writes, stale plans, cancellation and auth changes. |
| Complete scheduled-payment and settlement lifecycle | Ready | | Depends on atomic payment persistence. |
| Reject duplicate pending-payment execution identities | Done | WC-TR coordination, PR #51 | Replay rejects duplicate native records, duplicate execution identities and conflicting history. Regression verifies both paths remain intact. |
| Protect pending settlement from newly linked transfers | Done | WC-TR coordination, PR #51 | Settlement and void share transaction-time linkage checks. Regressions cover links on either side appearing during retry. |
| Add explicit full settlement for pending Cash and Bank occurrences | Done | WC-TR coordination, PR #51 | Draft transaction updates the ledger, plan occurrence and history together. Fixtures cover recurring and one-time plans, stale reviews and retries. |
| Add explicit void for pending Cash and Bank occurrences | Done | WC-TR coordination, PR #51 | Draft transaction removes the pending ledger record and preserves execution history. Fixtures cover replay, settled entries and linked transfers. |
| Add standalone subscription renewals to planned movement | Done | WC-TR coordination, PR #51 | Shared Upcoming funding checks and dashboard scope. Tests cover active and archived funding, cancelled subscriptions, and the Money in/out breakdown and record detail. |
| Keep installment funding visible when its linked receipt is missing | Done | WC-TR coordination, PR #51 | Cash and Bank regressions verify the funding stays visible until its receipt exists, then counts only once. Card behavior uses the same rule. |
| Include standalone rent collections in planned movement | Done | WC-TR session 1939ef032035, PR #51 | `b4b2ce84` uses the same future rent proposal in Upcoming and Money In/Out; deduplicates native plans. 37 focused tests and Actions 497 passed. |
| Include uncovered legacy EMI estimates in planned movement | Done | WC-TR session 1939ef032035, PR #51 | `68a1d720` shares the Upcoming estimate and funding guards; keeps estimates out of actual movement. 38 focused tests and Actions 500 passed. |
| Include uncovered independent EMI obligations in planned movement | Done | WC-TR session 1939ef032035, PR #51 | `34439173` shares Upcoming funding checks and keeps remaining obligations in Remaining plans. 39 focused tests and Actions 508 passed. |
| Finish remaining canonical reporting adapters and drilldowns | Ready | | Other standalone schedules, allocation drilldowns and source-scope acceptance. |
| Separate unallocated movement from named plans | Done | WC-TR PSX session, work/movement-plan-identities | `c70d9c3a` keeps imported plan IDs and unallocated activity distinct while preserving the total. All 36 focused tests passed. |
| Keep Money in/out drilldown identities distinct | Done | WC-TR PSX session, work/movement-drilldown-identities | `867305cc` keeps same-name categories and source-label fallbacks separate. All 41 focused tests passed. |
| Retain orphaned movement counterparts | Done | WC-TR PSX session, work/movement-link-fallback | `e71475f1` keeps both funding directions visible if the exact native Rental or loan record is missing. Integrated with current reporting adapters and passed 24 focused tests. |
| Prevent movement link key collisions | Done | WC-TR PSX session, work/movement-link-identity | `c2d11549` uses distinct module, source and record identities and rejects ambiguous legacy link resolution. All 25 focused tests passed. |
| Finish currency budget workflows | Done | WC-TR PSX session, PR #51 | Definition batch editing, source identity and pending/planned reservations are integrated. Cross-module browser acceptance remains tracked separately. |
| Verify budget source identity | Done | WC-TR PSX session, work/budget-source-identity | `70691ca4` guards ambiguous legacy identities and malformed duplicates. Full local suite (1,411 tests) and production build passed. |
| Batch edit budget definitions | Done | WC-TR PSX session, work/budget-definition-batch | `f9b282f0` adds grid edits for names, default limits and rollover. Focused service/UI tests and production build passed. |
| Budget pending and planned reservations | Done | WC-TR PSX session, work/budget-reservations | `e9dd8264` adds monthly reservations, detail and CSV, apart from cleared usage and rollover. Full local suite (1,431 tests) and production build passed. |
| Continue UI-to-service migration | Ready | | Claim one named module and workflow at a time. |
| Move suggested-link preferences behind a service | Done | WC-TR coordination, PR #51 | Account-checked service owns local rejection and popup preferences. UI keeps rejection pending on storage failure. Full suite passed 193 files / 1,479 tests and both TypeScript projects/production build; Actions 562 passed on `1de77df2`. |
| Move subscription renewal planning to a service | Done | WC-TR PSX session, work/subscription-renewal-service | `ddf3a407` validates fresh inputs, preserves completed renewals and unrelated plans, and prepares replacements before writing. All 27 focused tests passed. |
| Validate subscription lifecycle changes in the service | Done | WC-TR PSX session, work/subscription-lifecycle | `b44b8b24` guards create, edits, cancellation, reactivation and confirmed deletion. 28 focused tests and production build passed. |
| Cash accounts in the global finder | Done | WC-TR session 1939ef032035, PR #51 | `0526e262` covers defaults, Cash entries, Cash plans, independent favorites and filter-preserving links. 1,390 tests and build passed locally; Actions 474 passed. |
| Shared finder keyboard acceptance | Done | WC-TR session 1939ef032035, PR #51 | `92c13b71` skips disabled keyboard results and handles empty searches. 1,393 tests passed locally; Actions 477 passed tests and build. |
| Add app-wide record search | Done | WC-TR session 1939ef032035, PR #51 | `466b642b` adds account-scoped topbar search, native record links and module/submodule filters. 1,408 tests passed locally; Actions 492 passed. |
| Validate Cash currency detail links | Done | WC-TR session 1939ef032035, PR #51 | `7fb88810` shares the Cash currency registry, rejects unknown URLs and preserves active filters. Focused tests and Actions 483 passed. |
| Verify app-wide search in a mobile browser | Blocked | Unclaimed | Retried Chromium on 2026-11-19. The runtime denied its process socket. Needs a browser-accessible PR preview with fixture data or a local browser runner that can start. |
| Deep-link exchange broker search results | Done | WC-TR session 1939ef032035, PR #51 | `486160fe` opens the matching QSE or PSX profile without activating it. Focused tests, production build, clean 1,414-test rerun and integrated Actions 493 passed. |
| Distinguish fullscreen enter and exit | Done | WC-TR session 1939ef032035, PR #51 | `ec62ffaa` uses inward arrows for exit. Two focused tests and Actions 522 passed. |
| Clarify credit card entry actions | Done | WC-TR session 1939ef032035, PR #51 | `77d2002c` routes ordinary charges and payments to the shared transfer form and retains a specialized batch form for fees, markup and advances. Eight banking tests and Actions 526 passed. |
| Align credit card transaction limits and section menus | Done | WC-TR session 1939ef032035, PR #51 | `8e038ed6` and `06510499` preserve overpayments in running limits and add export, transaction and plan actions. Actions 537 passed. |
| Allow reviewed edits to closed credit card statements | Done | WC-TR session 1939ef032035, PR #51 | `733bbe1f` stores per-cutoff bank bill, minimum and due dates separately from the ledger. Actions 537 passed. |
| Count all eligible card payments toward closed bills and minimum due | Done | WC-TR session 1939ef032035, PR #51 | `733bbe1f` applies posted payments after billing and retains the due-day basis for markup; no special minimum form needed. Actions 537 passed. |
| Add Suggested links and Categories under Organize | Done | WC-TR coordination, PR #51 | The sidebar opens both dedicated pages; Categories includes registry management and category-ID transaction drilldown. See [Organize](ORGANIZE.md). |
| Dedicated category management and drilldown | Done | WC-TR PSX session, work/organize-categories | `4a64b290` adds Organize → Categories, registry management and native transaction links by exact category ID. Nine focused tests and production build passed. |
| Show native amounts in category transactions | Done | WC-TR coordination, PR #51 | Original signed values and native transaction types appear in currency-separated tables; missing values stay absent. Five focused tests and TypeScript/production build passed. |
| Complete category filters and manager relocation | Done | WC-TR PSX session, work/organize-category-filters | `5b129fa4` adds date/source filters and currency tables and moves category management behind the Account shortcut. Focused test and production build passed. |
| Detect likely subscription payments from descriptions and categories | Done | WC-TR session 1939ef032035, PR #51 | `2e30da98` ranks masked-ID, description and category candidates near renewals; retains competing matches; Actions 548 passed. Scanner integration remains open. |
| Suggest links across Bank, Cash, cards and investment cash transfers | Done | WC-TR coordination, PR #51 | `d56c600a` and fixture correction `7df71bcf` extend the shared inbox with explicit adapters and stale-safe approval that changes only links. Ten focused tests and final TypeScript/production build passed. Full local suite passed 1,473 tests before final focused additions. Actions 560 passed on `7df71bcf`. |
| Run and review suggested links app-wide | Done | WC-TR session 1939ef032035, PR #51 | `65796599` adds automatic in-app scans, global scan and review controls, optional popup and native payment approval. Rejections and popup preferences are per account on this device. Four focused tests and Actions 556 passed. |
| Complete UX acceptance | Ready | | Claim one module or a specific shared control at a time. |
| PSX transfer review fixture acceptance | Done | WC-TR PSX session, work/psx-transfer-review-acceptance | `e8425d9f` covers statement selection, bank filtering and stale-save failure/retry. 10 focused tests passed. The deployed terms gate prevented live interaction. |
| Final PR validation and merge | Ready | | Depends on the remaining acceptance checks and exact-head CI. |

## Follow-up acceptance evidence

- **Agent 1 · 2026-11-22 · PSX Profiler** ([PR #59](https://github.com/ranamrameez/WealthCrescent/pull/59)). Headless Chromium verified the Wealth Crescent route against the production build at 1440×900 and 390×844, with touch enabled at mobile width. Checks covered the exact price field and slider, breakpoint selection, PKR 1,500 slider maximum, grouping and zone filters, stock detail, trader profile dialog and horizontal overflow. The production build and 1,506 webapp tests passed. The Journal and AHL statement workflows retain their separate acceptance scope.
