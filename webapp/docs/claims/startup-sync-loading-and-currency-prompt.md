# Startup cloud-loading and currency preference prompt

**Status:** In progress  
**Requested:** 2026-12-13  
**Branch:** `fix/startup-sync-loading-and-currency-prompt`  
**Scope:** Web startup loading presentation and account-scoped currency onboarding timing.

## Requirements

1. Keep the normal WealthCrescent shell visible during auth/cloud startup.
2. Do not expose financial data until every active-UID workbook has a confirmed cloud snapshot or explicit empty snapshot.
3. Show concise startup sync feedback as a toast; do not replace the app with a module-status console/page.
4. Do not show currency onboarding until the active signed-in account profile has loaded.
5. Do not ask again when the account already has a saved currency selection or onboarding completion marker.
6. Keep signed-out browsing available without asking the visitor to save an account-owned currency preference.

## Implementation

- Startup shell + existing opaque `LoadingSurface` skeleton; original cloud-readiness gate remains unchanged.
- Quick-add FAB is hidden during auth/cloud startup; shell navigation stays available without exposing create actions.
- One toast for startup wait/failure; failed reads still hide financial data and expose recovery export.
- `useSyncCurrencyPreference` returns readiness for the current UID; currency onboarding waits for it.
- A non-empty saved currency selection counts as configured.
- Suggested Links auto-popup waits for its cloud preference read; cached popup state cannot trigger a dialog before confirmation.

## Acceptance

- [x] Focused hook/component/loading tests pass.
- [x] Full webapp test suite passes.
- [x] Both TypeScript projects and production build pass.
- [x] Documentation link checks pass.
- [x] Exact PR head CI passes.
- [ ] Read-only browser verifies normal shell + skeleton while loading, then normal dashboard after cloud readiness.
- [ ] Read-only browser verifies returning account does not see the currency prompt flash.
- [ ] Read-only browser verifies stale cached Suggested Links popup state cannot override the cloud preference.
- [x] No live financial writes, imports, resets, or account data experiments; browser inspection was read-only.

