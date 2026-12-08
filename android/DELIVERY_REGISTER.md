# Native Android delivery register

## User, client and release-safety boundary — 2026-12-07

- **User scope:** I am the sole user of WealthCrescent unless I explicitly state otherwise. Do not assume a public launch, external customers or multiple real-world users. Still preserve strict Firebase UID/account isolation because my own accounts and devices must never contaminate one another.
- **Live data:** Firebase contains live, important financial data. Treat every cloud read, write, migration, import, restore, reset, account switch and sign-out as a high-impact financial-data operation. Never use real financial records as test fixtures.
- **Release gate:** WealthCrescent is a financial app. I cannot launch it while known bugs, unverified data-integrity paths or required acceptance checks remain. Do not recommend or perform a launch/rollout until the relevant workflows are fully verified, regression tests and exact-head CI pass, and there is no unresolved risk to anyone's data. If a behavior is uncertain, fail closed and keep it out of release.
- **Current client reality:** I currently use WealthCrescent on the **web only**. The mobile/native app is not currently a usable, validated counterpart; treat it as an incomplete preview/illusion, not a production-ready app or evidence of cross-platform parity. Do not claim mobile readiness until real device workflows and data safety are independently verified and I explicitly approve that status.
- **Change discipline:** Prefer synthetic fixtures and read-only browser/device checks. Preserve live Firebase records, existing account/broker boundaries and recent changes. Never perform destructive or live-data experiments without explicit authorization and a verified recovery path.

## P0 — cloud-only persistence (shared claim, PR #198)

**Current release boundary:** the user currently uses the web app only. Native Android is an incomplete development preview, not a supported financial client. This register tracks future native work; a successful CI build is not evidence of mobile readiness. Preview publishing is manual-only and requires explicit approval.

Cross-platform claim: [cloud-only-persistence](../docs/claims/cloud-only-persistence.md) · [Draft PR #198](https://github.com/ranamrameez/WealthCrescent/pull/198).

Retire the app-owned persistent offline Cash ledger in SharedPreferences and prevent device-local financial records in preview or signed-in builds. Signed-in Cash and Bank must use authenticated UID-scoped cloud repositories; offline financial state is read-only. Clear in-memory account state and listeners on auth transitions. Do not delete existing device records until a verified export and explicit owner-reviewed migration is complete. Firebase SDK-managed auth persistence is separate from app financial storage.

Initial Android slice is implemented in PR #198: offline Cash entry/editing is retired; existing SharedPreferences entries are read-only and exportable; native sign-out blocks until legacy entries have been exported and explicitly cleared, then deletes the preference file as a final cleanup check. Android CI is being verified. Full device acceptance and removal of any remaining app-owned native persistence are outstanding.

Replace the legacy wrapper with a full-featured Kotlin and Jetpack Compose client. Use the [claim and merge workflow](../webapp/docs/MULTI_AGENT_WORKFLOW.md). Each row is independently claimable. Split feature waves into one named module or workflow per PR.

## November 29 delivery priority

Prioritize functional native workflows with real account data. Start with existing-account sign-in, real balances, and Cash and Bank transaction reads and edits. Use the web app as the behavior and calculation reference, then bring over the remaining workflows module by module. Use Firebase Auth and the same owner-scoped Realtime Database paths, schemas, and rules as the web app during migration. Keep this access behind native repositories so individual workflows can switch to the shared API as it becomes available. Design references and concrete workflow patterns are in the [Android fintech design study](../docs/FINTECH_DESIGN_STUDY.md). Apply the shared ambient canvas treatment to new native screens through the preview shell.

| ID | Work | Acceptance and dependency |
| --- | --- | --- |
| android-release-safety | Investigate the reported Android warning and define the native release baseline. | Capture exact warning text, Android version, distribution source, signer and build/version. Inspect release manifest, dependencies and Play Console findings. Remove WebView, JavaScript bridge, notification listener and any SMS access from the native release artifact. Verify a clean install and signed internal-track testing with Play Protect enabled. No release until applicable findings are resolved. The reported cause is unverified. |
| android-native-foundation | Set up a Compose navigation shell, native app states, platform-appropriate theme, accessibility and Android CI. | Build and run fixture screens on emulator. Verify navigation, back behavior, configuration changes and keyboard/touch access. Build only the native app and verify that the documented download serves its APK. |
| android-native-auth | Implement native Google sign-in using Credential Manager with existing Firebase identity. | Use test accounts to verify existing account continuity, sign-in, cancellation, reload, account switch and logout. Configure OAuth clients for test/release signing and verify account mismatch paths. Can proceed independently of web redirect recovery. |
| android-native-data | Implement authenticated Firebase repositories for real account and ledger workflows, then adopt the shared API one workflow at a time. | Derive access from the signed-in identity, preserve existing sync guards, and verify web/Android round trips, retries, offline recovery, sign-out cleanup, and two-account isolation. Coordinate API adoption with the [backend register](../functions/DELIVERY_REGISTER.md). |
| android-native-ledgers | Deliver dashboard, cash and banking, then cards, transfers and suggested links/categories as separate slices. | Verify read/add/edit flows, period and account filtering, and totals against shared web/backend fixtures. Use user-selected files and manual transaction entry where helpful. |
| android-native-planning | Deliver subscriptions, recurring plans, budgets, loans, installments and rentals in named slices. | Check parity of actual/pending/planned behavior, currency/date semantics and calculation outputs with the shared fixtures. |
| android-native-investing | Deliver broker ledgers, funds, statement preview/import and trading tools in named slices. | Preserve broker, currency and fee boundaries. Use file picker and reviewed imports. Verify parity by workflow. |
| android-native-release | Verify full workflow coverage and release readiness. | Maintain a web/Android capability matrix. Check data migration and upgrade, Android accessibility, current target API, final permissions/dependencies, Play signing, Data safety, privacy and any applicable financial feature declarations. Run internal testing and review Play Console and device results before rollout. |

Use the [shared design reference guidance](../docs/PAGE_TEMPLATE_GUIDE.md). Map each screen to a prototype or current web reference, and use native Compose navigation, system controls and accessibility conventions. For references see [Android Credential Manager](https://developer.android.com/identity/sign-in/credential-manager), [Android app architecture](https://developer.android.com/topic/architecture), and [Play Protect](https://support.google.com/googleplay/answer/2812853).

The WebView wrapper is retired. The native app uses user-selected imports and manual entry. Verify clean native installation and preserve server-backed account records before production rollout.

## Functional release acceptance

The native app must support real user data and verified workflows across all ledger, planning, and investing modules before it is described as feature complete. Verify persistent writes, offline recovery, account isolation, import review, and calculation parity using shared fixtures. The [local cash ledger](native-app/LOCAL_CASH.md) is the first functional slice. For authenticated accounts, migrate each workflow from Firebase to the dedicated API after parity and rollout verification. Use sample data for development and verification of the real workflows.

## Active slice

- 2026-11-29, Android Agent 1, `android-native-foundation`: retain independent tab scroll positions on navigation and recreation, and give each navigation item one accessible label. Scope is the native preview shell. Verify the Android PR build and packaged manifest, then check navigation, back behavior and rotation on a device or emulator.

- 2026-11-29, Android Agent 1, `android-retire-wrapper-download`: retire the legacy wrapper and publish a directly downloadable native preview APK linked from the docs. Verify the native build and packaged manifest in PR CI, then verify the direct link after merge.

## Native Google sign-in

[PR #135](https://github.com/ranamrameez/WealthCrescent/pull/135) adds an opt-in test build with an Accounts sign-in and sign-out flow. Follow the [test setup and acceptance checks](native-app/GOOGLE_SIGN_IN.md) for Firebase UID continuity, cancellation, restart, and account switching. Live acceptance requires the test APK signing certificate to be registered and an approved test account.

## November 30 implementation directive

Port the working React workflows to native Kotlin and Compose. Use the web forms, validation, workbook schema, calculations, and Firebase sync behavior as the reference. Prioritize complete, usable reads and writes over preview work. Continue against the existing Firebase contract while the compatible backend is extracted.

- Android Agent 1, `android-native-ledgers-cloud-cash-write`: port signed-in Cash add and edit, keeping workbook conflict detection and record metadata. Verify Android CI and document the live two-client checks.

- 2026-11-30, Android Agent 1, `android-native-ledgers-shared-cash-balances`: port cleared and pending totals by currency and give the signed-in user access to older Cash entries. Verify numeric parity and Android CI.

## December 1 — Native release and web continuity

Port every supported React workflow to native Kotlin and Compose against its existing forms, validation, accounting and data contracts. Treat the public offline build as development coverage. Prioritize a configured, installable signed-in build and verify Cash and Bank round trips with the web app, then deliver the remaining ledger, planning, investing, import and reporting workflows with parity checks. The existing web data path remains available until the corresponding hosted API is ready and client migration is verified.
