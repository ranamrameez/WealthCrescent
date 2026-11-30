# Native Android local cash ledger

Requested November 29, 2026. The native APK must deliver real, usable workflows on the way to web parity. Fixture balances and build success alone do not satisfy release acceptance.

Claimed first slice: offline QAR cash entry, editing, deletion and balance, persisted on the device. Verify invalid input, exact totals and persistence across restart. Keep local records separate from authenticated account data until an explicit backend migration exists.

## Shared Cash currency filter

Android Agent 3, 30 November 2026. Scope the signed-in Cash balances and transaction history by currency, default to all currencies, and keep pagination scoped to the selected currency. Verify local and Google-auth build variants in Android CI.
