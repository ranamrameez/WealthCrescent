# Native Android local cash ledger

Requested November 29, 2026. The native APK must deliver real, usable workflows on the way to web parity. Fixture balances and build success alone do not satisfy release acceptance.

Claimed first slice: offline QAR cash entry, editing, deletion and balance, persisted on the device. Verify invalid input, exact totals and persistence across restart. Keep local records separate from authenticated account data until an explicit backend migration exists.

## Shared Cash currency filter

[PR #160](https://github.com/ranamrameez/WealthCrescent/pull/160) added a shared Cash currency selector for balances and history. Android CI passed on the PR head. Authenticated device verification is pending.

## Shared Cash history period

Android Agent 3, 30 November 2026. Add inclusive date bounds to signed-in Cash history. Combine them with currency scope and retain lifetime balances by currency.
