See [Statement imports and repeat transfers](STATEMENT_IMPORTS.md) for supported formats, module coverage, and follow-up work.

## UBL bank PDF import — PR #197

Claim `bank-pdf-import-ubl` extends the existing selectable-text PDF parser for UBL statements with Date, Particulars, Inst. No., Debit, Credit and Balance columns. It preserves the account-scoped Bank import/review flow, joins wrapped particulars, signs debits negative and credits positive, and excludes the opening/running balance from transactions. The Bank importer uses conservative one-to-one matching by posting date, signed amount and exact normalized narration/description. Date + signed amount alone is not a safe identity; differently labelled manual entries remain unmatched rather than being silently replaced. Focused parser and matching regressions are included. Account-scoped clear/reimport actions remain a separate acceptance item: durable recoverable before-images and transfer unlink/preserve behavior are prerequisites, and the current browser-local Bank store does not yet satisfy the backup requirement. The supplied statement is private test evidence only and must not be committed.

# Web frontend delivery register

Use the [common claim and merge workflow](MULTI_AGENT_WORKFLOW.md). The [follow-up groups](MULTI_AGENT_WORKFLOW.md#follow-up-groups) and [priority audits](MULTI_AGENT_WORKFLOW.md#priority-work-and-app-wide-audits) retain the web task IDs and acceptance criteria.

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

