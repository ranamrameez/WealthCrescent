> **Superseded 2026-12-07 — P0 cloud-only persistence:** The local-only Cash ledger described below is being retired. WealthCrescent must not keep user financial records in Android SharedPreferences or other app-owned device storage. The target is authenticated UID-scoped cloud Cash; offline financial workflows are read-only. Existing local entries must remain recoverable through an explicit export and owner-reviewed migration before the app clears the legacy preference file. Do not add features to or expand the local ledger. See [cloud-only persistence claim](../../docs/claims/cloud-only-persistence.md) and [cross-platform delivery register](../DELIVERY_REGISTER.md).

# Native Android local cash ledger

Requested November 29, 2026. The native APK must deliver real, usable workflows on the way to web parity. Fixture balances and build success alone do not satisfy release acceptance.

Claimed first slice: offline QAR cash entry, editing, deletion and balance, persisted on the device. Verify invalid input, exact totals and persistence across restart. Keep local records separate from authenticated account data until an explicit backend migration exists.

## Shared Cash currency filter

[PR #160](https://github.com/ranamrameez/WealthCrescent/pull/160) added a shared Cash currency selector for balances and history. Android CI passed on the PR head. Authenticated device verification is pending.

## Shared Cash history period

[PR #166](https://github.com/ranamrameez/WealthCrescent/pull/166) delivered inclusive Cash history dates with lifetime balance labels. Date tests and Android CI passed.

## Shared Cash CSV export

[PR #172](https://github.com/ranamrameez/WealthCrescent/pull/172) exports all matching shared Cash rows using the Android file picker. [Android CI passed](https://github.com/ranamrameez/WealthCrescent/actions/runs/46504957473). Authenticated picker verification is pending.

## Shared Cash movement filters

[PR #184](https://github.com/ranamrameez/WealthCrescent/pull/184) merged direction and status filters for history and CSV export. [Android CI passed](https://github.com/ranamrameez/WealthCrescent/actions/runs/46505398465). Changing either filter resets pagination. Balances remain lifetime totals for the selected currency.

## Signed-in Cash verification

Use the [Google sign-in test build](GOOGLE_SIGN_IN.md#prepare-a-test-build) and an approved test account with synthetic Cash entries in two currencies. Include cleared and pending deposits and withdrawals on both date boundaries and more than 20 matching rows.

1. Check all-currency and single-currency history against web Cash. Apply an inclusive date range, then select Money out and Pending. Confirm only matching rows appear and the lifetime balance stays fixed for the selected currency.
2. Export through the Android document picker. Compare the CSV with the full matching history, including rows beyond the first page. Cancel a second export and confirm the history remains usable.
3. Reset the filters and confirm the full history returns. Sign in with a second approved account and verify the first account's Cash history and export selection are cleared.

Live verification remains pending a configured auth APK, a device with Google Play services, and approved test accounts.

## Retirement implementation (2026-12-07)

The native preview no longer permits creating, editing or deleting Cash entries in the device ledger. Existing SharedPreferences entries are shown read-only in the Accounts tab. The user must save a JSON recovery file through Android's document picker; only after a successful export can they explicitly confirm clearing the old device copy. The overview no longer presents the device ledger as an account balance. The signed-in account experience remains cloud-backed. The legacy preference file is not cleared automatically.

**Recovery limitation:** The JSON file is a device-recovery archive only; it is not accepted by the cloud backup restore flow and does not automatically migrate entries into a Firebase account. Review the file and re-enter only the records that belong to the intended account after sign-in. A validated owner-reviewed migration workflow is still outstanding.


### Sign-out behavior

Native Google sign-out checks the legacy Cash preference before signing out. If entries remain, the user must export the recovery JSON and explicitly clear the device copy in Accounts first. If the ledger is empty, sign-out deletes the legacy preference file as a final cleanup step. This prevents a previous device-only ledger from appearing after another account signs in.

