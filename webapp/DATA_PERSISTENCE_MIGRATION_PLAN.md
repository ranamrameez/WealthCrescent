# Data Persistence Migration Plan

## User, client and release-safety boundary — 2026-12-07

- **User scope:** I am the sole user of WealthCrescent unless I explicitly state otherwise. Do not assume a public launch, external customers or multiple real-world users. Still preserve strict Firebase UID/account isolation because my own accounts and devices must never contaminate one another.
- **Live data:** Firebase contains live, important financial data. Treat every cloud read, write, migration, import, restore, reset, account switch and sign-out as a high-impact financial-data operation. Never use real financial records as test fixtures.
- **Release gate:** WealthCrescent is a financial app. I cannot launch it while known bugs, unverified data-integrity paths or required acceptance checks remain. Do not recommend or perform a launch/rollout until the relevant workflows are fully verified, regression tests and exact-head CI pass, and there is no unresolved risk to anyone's data. If a behavior is uncertain, fail closed and keep it out of release.
- **Current client reality:** I currently use WealthCrescent on the **web only**. The mobile/native app is not currently a usable, validated counterpart; treat it as an incomplete preview/illusion, not a production-ready app or evidence of cross-platform parity. Do not claim mobile readiness until real device workflows and data safety are independently verified and I explicitly approve that status.
- **Change discipline:** Prefer synthetic fixtures and read-only browser/device checks. Preserve live Firebase records, existing account/broker boundaries and recent changes. Never perform destructive or live-data experiments without explicit authorization and a verified recovery path.

> **Superseding decision — 2026-12-07, P0 cloud-only persistence:** The earlier IndexedDB target and the allowance for app-owned localStorage recovery/cache are superseded by the user's explicit direction. WealthCrescent must not persist app-owned financial or account data on the device in browser storage or native Android storage. Firebase Realtime Database data under the authenticated UID is the persistent source of truth; clients hold only transient in-memory state. Offline financial workflows are read-only. Firebase SDK-managed authentication/session persistence is a separate platform requirement and is not an application financial-data store. Existing device-local data must be backed up and owner-reviewed before legacy keys/files are deleted. See [cloud-only persistence claim](../docs/claims/cloud-only-persistence.md).

## Decision

All user-owned state, including financial workbooks, account settings (appearance, font, density, number/date display, enabled currencies, onboarding state and layout preferences), and review preferences must be persisted to the account database and synchronized across devices. App-owned localStorage, sessionStorage, IndexedDB, Cache API, chrome.storage.local, SharedPreferences, local files and SQLite are not permitted for financial/account data or authoritative extension state. Only transient in-memory state is allowed. Firebase SDK-managed authentication/session persistence is a separate exception.

## Target architecture

```
React / Compose UI
  ↓
in-memory feature state and view models
  ↓
application services / repositories
  ↓
Firebase Realtime Database (users/{uid}/...)
```

- The authenticated Firebase UID is the owner boundary. Never derive ownership from email, display name, device ID or a cached UID.
- A client must resolve auth and load the active UID's cloud snapshot before rendering account-owned data or enabling writes.
- A missing cloud record means an empty workbook for that UID; it never means "upload whatever is on this device".
- Offline or signed-out clients are read-only for financial/account data. Do not queue writes locally for later replay.
- Account preferences are stored in the UID-scoped profile/settings path. Ephemeral presentation state stays in memory.
- Keep current RTDB workbook schemas and guarded transaction semantics during the transition. A later record-oriented cloud schema or backend API is a separate migration and must preserve existing IDs, broker/account boundaries and financial semantics.

## Repository contract

Keep persistence behind a shared application-service/repository boundary. Web and Android repositories must derive the owner from the current verified Firebase user, validate that the owner is unchanged before committing, and use the existing cloud transaction/conflict protections. UI components must not write directly to storage.

## Safe migration phases

### Phase 0 — inventory and containment (P0)
- enumerate every web storage key, persistence middleware, Chrome extension storage key/IndexedDB database, Android persistent store, Firebase path and write entry point
- classify Firebase SDK-managed auth persistence separately
- gate account data until auth and cloud ownership are resolved
- clear in-memory account state on the first resolved auth identity and every later UID transition
- prevent writes while the cloud baseline is missing, null, stale or unavailable
- add same-device two-account and recreated-UID regression tests

### Phase 1 — recover and verify existing device data
- export all local workbooks and legacy preferences through an explicit recovery workflow
- distinguish data already acknowledged in cloud from device-only or unsynced records
- verify counts, stable IDs, sequence/serial fields, checksums and financial totals
- present device-only records for explicit owner review; never silently upload them into a newly signed-in account
- retain a user-controlled recovery export until migration acceptance is complete

### Phase 2 — web cloud-only state
- remove local workbook hydration and all app-owned local workbook writes
- load account workbooks only from the active UID's RTDB paths into memory
- move account preferences to UID-scoped cloud profile/settings and remove local fallbacks
- keep import/restore/export operations cloud-scoped and explicit
- remove the IndexedDB repository and any unused browser-durable financial cache; do not replace localStorage with another browser persistence technology

### Phase 3 — native Android cloud-only state
- retire the persistent offline Cash ledger and device-owned SharedPreferences records
- use the authenticated UID-scoped cloud repositories for Cash and Bank
- disable financial mutations when offline; communicate that changes require a connection
- clear account-scoped in-memory data and listeners on sign-out/account switch
- verify account APK and preview APK both avoid persistent app-owned financial records

### Phase 4 — remove app-owned local storage
- remove all app-owned localStorage/sessionStorage/IndexedDB/chrome.storage.local and native SharedPreferences/files/SQLite persistence, including preferences, favourites, FX caches, import drafts, extension audit/status caches and dismissal markers
- delete legacy application-owned keys/files only after verified backup and explicit migration acceptance
- retain only Firebase SDK-managed authentication/session storage required by the platform
- add static checks/tests that fail if app-owned persistence APIs are reintroduced

### Phase 5 — cloud repository hardening
- keep every write owner-scoped, stale-safe and transactionally guarded
- continue backend migration through the separately claimed backend workstream; never change deployed RTDB rules without verified emulator/staging evidence
- move from whole-workbook writes to record-oriented cloud paths only through a separately tested schema migration

### Sign-out cleanup

- Web sign-out must clear all in-memory account workbooks/caches, all registered WealthCrescent-owned localStorage/sessionStorage keys and dynamic prefixes, and the legacy `wealthcrescent-finance` IndexedDB database while preserving unrelated same-origin keys after Firebase Auth successfully signs out. If cleanup is blocked or fails, tell the user that sign-out succeeded but device cleanup is incomplete.
- The Account page must confirm the device purge and explain that Firebase cloud records are not deleted; device-only recovery data must be exported first.
- Native Android sign-out must not leave the retired `local_cash_ledger` SharedPreferences file behind. If legacy entries exist, require recovery export and explicit clearing before sign-out; otherwise delete the empty/legacy preference file before completing sign-out.

## Safety rules

- Never silently overwrite cloud data because a local store appears empty.
- Never delete device-local financial data before a verified backup and explicit owner-reviewed migration.
- Never upload a device-local workbook automatically on sign-in, UID recreation or a null cloud snapshot.
- A cloud read failure is an error state, not an empty account and not permission to use stale device data.
- Preserve stable IDs, broker/account ownership, sequence/serial fields, timestamps, fee/currency semantics and all calculation behavior.
- Import, restore, reset and export must remain explicit, account-scoped and recoverable.
- Test two accounts on the same browser/device, including the same email with a newly created Firebase UID.

## Required verification

- Web: full Vitest suite, both TypeScript projects and production build.
- Android: unit tests, preview and signed-account builds, account switching and clean install.
- Cross-platform: two-account isolation, empty cloud, slow/failed network, reload, sign-out, recreated UID, restore/reset/import/export, two-device concurrent edits and no stale local replay.
- Inspect the exact PR head and complete diff; record the tested commit SHA and CI evidence before merge.
