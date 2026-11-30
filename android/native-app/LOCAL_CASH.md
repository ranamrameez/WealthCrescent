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

Android Agent 3, 30 November 2026. Port Money in and Money out history scopes and allow filtering by cleared or pending status. Combine filters with currency and dates and export the same scoped rows.
