See [Statement imports and repeat transfers](STATEMENT_IMPORTS.md) for supported formats, module coverage, and follow-up work.

## UBL bank PDF import — PR #197 (merged 2026-12-13)

Claim `bank-pdf-import-ubl` is complete: PR #197 merged into `main` as `13ae0d0a01642a9386c3249cde397131cff6eadf` after Actions #1040 passed 221 test files / 1,621 tests, both TypeScript projects and production build; docs links #242 passed and Pages deployment #296 succeeded. It extends the existing selectable-text PDF parser for UBL statements with Date, Particulars, Inst. No., Debit, Credit and Balance columns. It preserves the account-scoped Bank import/review flow, joins wrapped particulars, signs debits negative and credits positive, and excludes the opening/running balance from transactions. The Bank importer uses conservative one-to-one matching by posting date, signed amount and exact normalized narration/description. Date + signed amount alone is not a safe identity; differently labelled manual entries remain unmatched rather than being silently replaced. Focused parser and matching regressions are included. Account-scoped clear/reimport actions remain a separate acceptance item: durable recoverable before-images and transfer unlink/preserve behavior are prerequisites, and the existing Bank import flow does not yet expose a dedicated account-scoped before-image plus atomic linked-transfer unlink/preserve transaction. PR #198's cloud-only persistence and cloud backup do not by themselves implement that destructive account-scoped operation. The supplied statement is private test evidence only and must not be committed.


# Web frontend delivery register

## User, client and release-safety boundary — 2026-12-07

- **User scope:** I am the sole user of WealthCrescent unless I explicitly state otherwise. Do not assume a public launch, external customers or multiple real-world users. Still preserve strict Firebase UID/account isolation because my own accounts and devices must never contaminate one another.
- **Live data:** Firebase contains live, important financial data. Treat every cloud read, write, migration, import, restore, reset, account switch and sign-out as a high-impact financial-data operation. Never use real financial records as test fixtures.
- **Release gate:** WealthCrescent is a financial app. I cannot launch it while known bugs, unverified data-integrity paths or required acceptance checks remain. Do not recommend or perform a launch/rollout until the relevant workflows are fully verified, regression tests and exact-head CI pass, and there is no unresolved risk to anyone's data. If a behavior is uncertain, fail closed and keep it out of release.
- **Current client reality:** I currently use WealthCrescent on the **web only**. The mobile/native app is not currently a usable, validated counterpart; treat it as an incomplete preview/illusion, not a production-ready app or evidence of cross-platform parity. Do not claim mobile readiness until real device workflows and data safety are independently verified and I explicitly approve that status.
- **Change discipline:** Prefer synthetic fixtures and read-only browser/device checks. Preserve live Firebase records, existing account/broker boundaries and recent changes. Never perform destructive or live-data experiments without explicit authorization and a verified recovery path.

## P0 — cloud-only web persistence (PR #198)

Claim: [cloud-only-persistence](../../docs/claims/cloud-only-persistence.md) · [Draft PR #198](https://github.com/ranamrameez/WealthCrescent/pull/198).

The current supported release target is the web app only. Normal web application code now uses authenticated UID-scoped Firebase RTDB as the persistent source for financial workbooks and account settings; workbook stores are memory-only. Missing cloud paths initialize empty, identity changes reset account-owned memory before rendering, and cloud read failures fail closed. QSE/PSX reviewed imports use RTDB transaction/fingerprint guards, not local persisted snapshots. A static regression test blocks new app-owned browser persistence writers/hydration.

The explicit device recovery export remains read-only and captures legacy browser snapshots/preferences, including known dynamic keys. Web sign-out removes only WealthCrescent-owned browser keys/prefixes and the legacy `wealthcrescent-finance` database after Firebase Auth sign-out, while preserving unrelated same-origin storage on GitHub Pages. Firebase SDK-managed auth persistence is handled by Firebase.

Native Android is an incomplete development preview, not a supported financial client; extension storage is also outside this web release. Android preview publication is manual-only. Merge only after exact-head full tests, both TypeScript projects, production build, docs-link checks, required Android CI and a read-only web smoke test all pass. No Firebase production rules or live data were changed.

## November 29 delivery priority

Prioritize web fixes alongside native Android. Address sign-in recovery and broker statement reconciliation in independently testable slices. Roll out the shared ambient canvas across the web app and verify all themes in both modes. Use the existing web workflows and calculation results as the reference for [backend extraction](../../functions/DELIVERY_REGISTER.md#start-extraction-from-the-working-web-app). Start with the account summary, then Cash and Bank reads and commands. Keep web Firebase access available while each shared API workflow is validated with both clients.

| Work | Claim IDs and ownership |
| --- | --- |
| Access | `auth-google-recovery` owns web sign-in. Native Google sign-in is tracked separately under [Android](../../android/DELIVERY_REGISTER.md). |
| UX and parity | `organize-search`, `ux-acceptance`, `audit-ui-ux`, `audit-page-parity` and `trading-acceptance` cover named screens or controls. Use the [shared design references](../../docs/PAGE_TEMPLATE_GUIDE.md). |
| Financial workflows | `movement-reporting`, `budget-acceptance`, `installment-recovery`, `funding-reversals`, `audit-calculations` and `module-services` cover named functional slices. |
| Data integration and reliability | `backend-migration` web slices consume the shared API. Coordinate cutover with the [backend register](../../functions/DELIVERY_REGISTER.md). Claim web reliability work under `audit-reliability-performance`. |
| QSE statement import data integrity | [`qse-import-data-integrity`](qse-import-data-integrity.md) has verified snapshots and partial recovery evidence. Reward protection is merged. Broader implementation still requires explicit approval. |

Publish the PR under the listed claim ID so the central workflow and platform registers point to the same work.

## Google sign-in diagnostics

Web Agent 1, 2026-11-29 (Qatar). This slice checks the deployed web authentication setup, records evidence and identifies what an approved test session must verify.

- **Verified on 2026-11-29.** The production GitHub Pages app and the configured Firebase `/__/auth/handler` and `/__/auth/iframe` endpoints returned HTTP 200. The GitHub Pages origin returned HTTP 404 for `/__/auth/handler`. The client calls `signInWithRedirect` with `qse-app.firebaseapp.com` as its auth domain, so its helper iframe is cross-origin. The existing redirect and friendly-error fixtures passed (10 tests).
- **Likely failure mode.** [Firebase documents](https://firebase.google.com/docs/auth/web/redirect-best-practices) that its redirect helper needs a supported setup when a browser blocks third-party storage. Endpoint reachability establishes the deployed topology. An approved test account or staging tenant is required to confirm the user-reported return failure, and Firebase/Google console access is required to inspect authorized domains and redirect URIs.
- **Recovery acceptance.** In staging, validate a same-origin Firebase Hosting setup before proposing a production cutover. Confirm the hosting origin and its `/__/auth/handler` are authorized. Test a signed-out deep link, successful Google return, reload, logout, account switch, cancellation and visible errors on desktop and mobile with cross-site storage blocked. Keep the production GitHub Pages configuration until that trial passes. Track this verification separately from the merged redirect-start cleanup in [#88](https://github.com/ranamrameez/WealthCrescent/pull/88).

## Ambient canvas verification

Web Agent 1, 2026-11-29 (Qatar). Verify the shared canvas in every selectable theme and mode on desktop and mobile, including forced colors. Record browser evidence and correct any canvas defect found within this scope.

- **Verified 2026-11-29 on `eb82ffe`.** Headless Chromium 158 ran the signed-out app with saved appearance preferences and external requests blocked. All 72 route/theme/mode/viewport checks passed on the app landing route and Settings across nine themes, light and dark mode, and 1440 × 900 and 390 × 844 viewports. Both radial layers resolved without repetition and the mode tint resolved to 8% in light mode and 12% in dark mode. All 36 forced-colors checks removed the gradients on Settings.
- All 42 theme and appearance preference tests passed. This audit exercised Chromium computed styles and did not cover other browser engines or signed-in pages.

## Cash balance read extraction

Web Agent 1, 2026-11-29 (Qatar). Extract the Cash overview's cleared and pending balance read into a portable application query. Use the existing calculation engine and prove native-currency parity with synthetic data. This slice prepares the Cash read contract independently of the dashboard account-summary work in #142. API exposure and client cutover follow backend implementation.

## Account-scoped clear and reimport — PR #197 acceptance update

User-confirmed on 2026-12-06: each entity/sub-module detail page that owns statement import must provide **Clear This Account**, **Clear All and Import**, and **Import Unique Only**. Bank account clearing is scoped to the selected account. For every linked transfer side removed from that account, delete only the link record and preserve the other side as a standalone unlinked record in its own module/account. Do not cascade-delete counterparts or touch unrelated accounts. Do not deduplicate by date + signed amount alone. Preserve unaffected manual descriptions/categories. Require explicit confirmation and a durable recoverable before-image before destructive changes; abort when backup creation fails. Add regression tests for counterpart preservation, account isolation, rollback/recovery, and safe unique matching. This acceptance update supersedes the earlier date+amount matching and replace-duplicates assumption.


## Data Management Center — PR #200 (active)

The user reported that Import Unique Only floated over the Bank preview and did not reliably execute, and requested single signed Amount plus separate Debit/Credit mapping and a reusable Organize → Data Management Import/Export/Clear workspace.

Current implementation on `work/data-management-center`:
- Stable Bank review footer separated from the independently scrollable preview.
- Single signed Amount or separate Debit/Credit columns; normalized signs and common locale amount formats.
- Confirmed additive import with signed-in owner/account revalidation and current duplicate recheck.
- Reusable Bank importer with browse and drag/drop, using existing readers (CSV/TSV/TXT, XLSX/XLSM, HTML, JSON and selectable-text PDF).
- Data Management Import/Export/Clear modal routes under Organize. Implemented Bank transaction import/export and full account backup/restore. Full reset first downloads full backup, requires typed phrase and a final confirmation.
- Per-module Clear is intentionally disabled until durable before-image, atomic scoped mutation, rollback and linked-transfer counterpart preservation are implemented. Scanned-PDF OCR and legacy binary XLS are unsupported.

Exact code head `706b33320220c30ffeb80d00457f82b8e3f4c66e` passed Actions #49080163536: 221 test files / 1,625 tests, both TypeScript projects, production build, standalone Node valuation and authenticated account-summary service. Documentation links #49080163511 passed. Documentation checkpoint updates follow the tested code tree. Read-only browser review of the deployed UI remains after merge; no live account data was changed.


## Bank import spaced month-name dates — PR #201

Follow-up to the merged Data Management Center. Some common bank CSV exports use dates with spaces, for example `01 Nov 2026` or `Nov 01 2026`. The Bank importer normalizes both layouts into the existing strict date parser, preserving ISO and previously supported date formats. Synthetic UI regression proves `01 Nov 2026` imports as `2026-11-01`.

Exact code head `266f9ca0523dfd7356ac4f2a8d8c0ac7f8f53639`: Actions #49080844574 passed 221 test files / 1,626 tests, both TypeScript projects, production build, standalone Node valuation and authenticated account-summary service. PR #201 merge/deployment remains pending.
