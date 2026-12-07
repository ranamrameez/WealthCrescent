# Cloud-only application data persistence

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

## Safety constraints

- Do not mass-delete device data before a verified full backup and explicit migration decision.
- Do not change Firebase deployed rules or production data as part of client-only changes without a separately verified authorization plan.
- Preserve current financial calculations, stable IDs, broker/account isolation, import/restore semantics and all recent main changes.
- Keep the unrelated open UBL PDF import PR #197 untouched.
- Use small commits on this branch and keep web, Android, delivery registers, user manual and session handoff synchronized.
- Never push directly to main; validate exact PR heads before merge.
