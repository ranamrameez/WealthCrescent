# Cloud-only application data persistence

## User, client and release-safety boundary — 2026-12-07

- **User scope:** I am the sole user of WealthCrescent unless I explicitly state otherwise. Do not assume a public launch, external customers or multiple real-world users. Still preserve strict Firebase UID/account isolation because my own accounts and devices must never contaminate one another.
- **Live data:** Firebase contains live, important financial data. Treat every cloud read, write, migration, import, restore, reset, account switch and sign-out as a high-impact financial-data operation. Never use real financial records as test fixtures.
- **Release gate:** WealthCrescent is a financial app. I cannot launch it while known bugs, unverified data-integrity paths or required acceptance checks remain. Do not recommend or perform a launch/rollout until the relevant workflows are fully verified, regression tests and exact-head CI pass, and there is no unresolved risk to anyone's data. If a behavior is uncertain, fail closed and keep it out of release.
- **Current client reality:** I currently use WealthCrescent on the **web only**. The mobile/native app is not currently a usable, validated counterpart; treat it as an incomplete preview/illusion, not a production-ready app or evidence of cross-platform parity. Do not claim mobile readiness until real device workflows and data safety are independently verified and I explicitly approve that status.
- **Change discipline:** Prefer synthetic fixtures and read-only browser/device checks. Preserve live Firebase records, existing account/broker boundaries and recent changes. Never perform destructive or live-data experiments without explicit authorization and a verified recovery path.

Requested: 2026-12-07. Priority: P0 — data integrity and account isolation.

## User requirement

Remove application-owned persistent local storage as a source of financial or account data across web and native Android. Device-local data must not be able to pollute, overwrite, or reappear in another account, including when the same email identity is deleted and recreated with a different Firebase UID.

## Target contract

- Firebase Realtime Database paths scoped to the authenticated Firebase UID are the authoritative persistent source for account-owned financial records and account settings.
- Web and Android keep only transient in-memory working state. No app-owned financial workbook, transaction, trade, plan, category, account preference, or financial history is persisted in browser localStorage/sessionStorage/IndexedDB or native SharedPreferences/files/SQLite.
- Firebase SDK-managed authentication/session persistence is not app-owned financial persistence and remains governed by the Firebase SDK and the sign-in requirements. Do not manually store credentials or UID-derived data in app storage.
- A signed-out or offline client cannot create or persist financial records. Offline state is explicitly read-only; no hidden local write queue.
- On every authenticated identity transition, clear all in-memory account state before loading the new UID's cloud snapshot. A missing cloud workbook must initialize an empty workbook, never retain or upload a prior device/account workbook.
- App preferences that affect account behavior move to UID-scoped cloud settings. Ephemeral UI state may remain in memory only.
- Local-only Android cash mode is retired or converted to a non-persistent demo fixture; it must not store user financial records.
- Existing device-local data is never silently discarded or uploaded. First create and verify a full cloud backup/export, then provide an explicit, owner-confirmed migration/review path. Delete legacy application-owned storage only after the migrated cloud snapshot is verified against counts, stable IDs, totals and checksums. Keep a recovery export until acceptance is complete.

## Delivery plan

1. **Containment:** stop stale local workbooks from surviving auth changes or an empty cloud snapshot; prevent any local-to-cloud auto-upload; make cloud absence and network failure fail closed.
2. **Inventory:** enumerate every web storage key and persistence middleware, native Android SharedPreferences/files, and all financial sync/write entry points. Classify Firebase SDK-managed auth persistence separately.
3. **Web migration:** remove application-owned local workbook persistence and hydration; load from the active UID's cloud snapshot into memory; migrate account preferences to cloud; remove legacy key readers/writers after safe recovery.
4. **Android migration:** retire persistent offline cash and any other app-owned device persistence; use owner-scoped cloud repositories only for authenticated financial data; provide explicit offline/read-only states.
5. **Cleanup:** remove app-owned legacy storage keys/files after verified migration and backup; add startup cleanup for obsolete keys that cannot contain the only copy of unverified user data.
6. **Verification:** test same-browser account A → sign-out → account B, same email with a recreated UID, empty cloud, slow/failed network, reload, import/export/restore/reset, two-device edits, and Android account switching. Verify no stale data is rendered or uploaded. Run web full suite, both TypeScript projects, production build, Android unit tests and CI on exact PR heads.

## Sign-out cleanup contract — 2026-12-07

- Web sign-out is an explicit device-data purge: after Firebase Auth sign-out succeeds, reset all in-memory workbook stores, remove all registered WealthCrescent keys and dynamic app-owned key prefixes from localStorage/sessionStorage, while preserving unrelated same-origin keys because GitHub Pages project sites share an origin, and delete the legacy IndexedDB database `wealthcrescent-finance`. If any browser store cannot be cleared, report the cleanup failure rather than claiming success. The Account page must explain that Firebase cloud records remain intact and that device-only recovery data should be exported first.
- Native Android sign-out is blocked while legacy device-only Cash entries remain. The owner must save the recovery JSON and explicitly clear the legacy SharedPreferences file in Accounts first; sign-out then deletes the preference file again as a final cleanup check. Do not silently discard the only copy of device-only financial data.
- The web application now has no normal app-owned localStorage/sessionStorage writers or hydration paths. The explicit device recovery export is the only legacy browser-storage reader; it is read-only and captures registered plus known dynamic legacy keys. Native Android legacy recovery and Chrome-extension storage remain separate follow-up work and do not make the current web client production-ready by themselves.

## Safety constraints

- Do not mass-delete device data before a verified full backup and explicit migration decision.
- Do not change Firebase deployed rules or production data as part of client-only changes without a separately verified authorization plan.
- Preserve current financial calculations, stable IDs, broker/account isolation, import/restore semantics and all recent main changes.
- Keep the unrelated open UBL PDF import PR #197 untouched.
- Use small commits on this branch and keep web, Android, delivery registers, user manual and session handoff synchronized.
- Never push directly to main; validate exact PR heads before merge.

## Initial source inventory at baseline — 2026-12-07 (historical; superseded by the current status below)

Inspected the current `main` tree at `431665f184575e2092a6ea52942dbdd7450082ce`, the web persistence/auth/sync sources, Firebase profile preferences, and native Android Cash/auth sources.

### Confirmed findings

- Web code search returns 83 `localStorage` references (including docs/tests/skills). Eleven production store/factory files call `scheduleLocalStorageWrite`; workbook stores hydrate from localStorage at module initialization. Other app-owned keys cover appearance, enabled currencies, onboarding, last-used currency/source, FX rates, favourites, dismissal state, sidebar state and other UI/review preferences.
- An IndexedDB repository exists at `webapp/src/lib/persistence/indexedDbRepository.ts`; it persists records in the browser database `wealthcrescent-finance`. The migration plan also describes IndexedDB as the target local durable store. This claim supersedes that direction: IndexedDB must not become another persistent copy of user financial/account data.
- `useAuthState.ts` skips reset on the first auth callback and only resets when a previously known non-null UID changes. `App.tsx` renders the app shell without gating page content on `authResolved`, so a locally hydrated workbook can be visible before auth/cloud ownership is resolved.
- `useWorkbookCloudSync.ts` handles a null cloud snapshot by updating status and returning without clearing the in-memory workbook. Its store subscription treats a defined null baseline as eligible to queue a local edit; after a user edits stale data, that draft can be sent to the newly signed-in UID. This is a confirmed fail-open edge and the first containment target.
- Firebase profile sync already exists for appearance and enabled-currency/onboarding preferences, but those Zustand stores still hydrate and persist locally. The profile read currently falls back to local values when cloud fields are absent, which is not acceptable under cloud-only ownership.
- The native offline build persists its QAR Cash ledger in Android `SharedPreferences` under `local_cash_ledger`. The signed-in Android Cash and Bank flows use UID-scoped RTDB paths separately. The native Accounts UI explicitly describes offline Cash as device-owned; this feature must be retired or made a non-persistent demo fixture.
- Firebase SDK-managed authentication persistence is separate from the app-owned financial stores. It must be treated as an explicit compatibility exception unless the user chooses to require sign-in on every launch.


### Additional storage and recovery findings

- The local workbook export service currently serializes Zustand stores, which are hydrated from legacy localStorage. Before removing hydration, the recovery export must be changed to read legacy keys in a clearly labelled, non-cloud backup format; otherwise a migration would silently lose access to device-only records.
- QSE/PSX statement import and transfer-review workflows use the persisted workbook snapshot as a cross-tab stale-write guard (`expectedPersistedSnapshot`). Removing localStorage must replace this with a cloud revision/fingerprint transaction guard, not simply delete the check.
- `firebase/client.ts` explicitly logs that it will continue "saving locally only" if Firebase initialization fails. This fallback must be removed and financial writes must fail closed.
- `useMarketFavourites` stores a local pending flag and retries it to cloud on the next auth snapshot. That hidden local replay must be replaced with cloud-only save/error behavior.
- Other local keys include statement coverage/review snapshots, PSX API response cache, the legacy Trading Tool state, suggested-link review preferences, module selection, terms acceptance, and sidebar expansion preferences.
- `firebase/auth.ts` uses app-owned localStorage/sessionStorage for email-link and Google redirect helper state. These are not financial records, but the strict app-owned browser-storage cleanup must either remove them or document a narrowly scoped auth-flow exception. Firebase SDK-managed auth persistence remains separate.
- The App Data page has separate full-cloud and local-workbook exports. The local export currently reads in-memory stores, so its implementation must be updated before workbook hydration is removed. The export progress label was also misleading during cloud export; the PR now has a separate operation state and supporting progress message.


### Chrome extension storage inventory

- The extension also has persistent local state: an IndexedDB database named `scrape-audit` for audit records and several `chrome.storage.local` keys for extension settings, chart favourites/status, last-push metadata, audit timestamps and Firebase refresh-token persistence.
- The extension's scraped market prices are written to the shared cloud `QSE` node; personal extension configuration is owner-scoped in cloud. Local audit/status caches must not become financial/account truth and should be removed or moved to cloud as part of the full storage cleanup.
- Credential persistence is a distinct compatibility decision: removing the extension's refresh token means repeated sign-in when the MV3 service worker restarts; removing Firebase SDK auth persistence likewise changes web/mobile sign-in behavior. Treat these as credential/session exceptions unless the user explicitly wants device sign-in persistence removed too.

### Immediate containment requirements

1. Gate account data screens until auth identity is resolved and the active UID's cloud snapshots have been loaded or a clear cloud error is shown.
2. Clear account-owned in-memory state on the first resolved auth identity as well as every later UID transition, without flushing stale queued writes.
3. When a cloud path is confirmed empty, set the in-memory workbook to its empty schema with persistence disabled. Never leave the prior hydrated workbook in place.
4. Do not queue or send a local mutation while the cloud baseline is null/unknown. Explicit, reviewed migration is the only permitted local-to-cloud path during transition.
5. Keep local legacy data available to the explicit local-workbook export/recovery path until a verified backup and owner-reviewed migration are complete. Do not silently wipe it during containment.

### Current status

Inventory is partial and source-only. No application source has been changed, no local build/tests have been run, and no real user/device data has been touched. Continue the cross-platform inventory, then implement the containment slice with focused regression tests before removing app-owned persistence by module.
