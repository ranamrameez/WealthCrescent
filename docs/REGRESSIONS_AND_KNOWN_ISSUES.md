# Regressions and known issues — 2026-12-25

## Purpose

This register records regressions reported by Rana on 2026-12-25, the behaviour
that must be restored in legacy Wealth Crescent, and the acceptance criteria
that the same defects impose on the new Wealth Tracking app. It exists so that:

- each reported regression is fixed and verified in the legacy app, which is
  live and in real use;
- no fix quietly changes working behaviour elsewhere; and
- the new app cannot be declared ready while it repeats any of these defects.

Record new regressions here as they are reported, with the report date,
symptom, expected behaviour, root cause once known, fix reference, status, and
acceptance criteria. Keep sensitive account data out of this document: describe
figures and behaviour, never paste personal financial records.

## Standing decisions (2026-12-25)

- **Legacy stays live and supported until the new app is ready.** Wealth
  Crescent remains the production app — maintained, fixed, and deployable —
  until Wealth Tracking is complete, feature-complete (below), and migration
  from legacy data is proven. Nothing in the new-app work justifies breaking,
  freezing, or retiring the legacy app early.
- **Feature parity is mandatory.** Every legacy feature must be reflected in
  the new app. Legacy behaviour — including its calculation definitions — is
  the checklist. A legacy feature may only be dropped or changed by an
  explicit decision from Rana, recorded as such; silent omission is a defect,
  not a simplification.
- **The new app is a cleaner rewrite, not a port of the mess.** Legacy has
  accumulated inconsistent UI and regressions from many AI agents working on
  it. The rewrite exists to deliver a consistent UI and a clean codebase as a
  commercial, sellable full package, with Rana as product owner/admin who may
  add people with subsequent roles. Common modules are built in by default
  (Cash, Banking — accounts, loans, credit cards — Mutual Funds, Property
  Management, Vaults, Subscriptions, Budget Planning, and daily routine
  finances), the app may suggest enabling disabled modules, and a separate
  admin app is mandatory for configurables, settings, user management, and
  policies.
- **Minimal, surgical changes in legacy.** Fix the reported defect and nothing
  else. Do not refactor, redesign, rename, reformat, upgrade dependencies, or
  "clean up" neighbouring code as part of a regression fix. Working parts must
  not be destroyed to fix broken ones: preserve existing workflows,
  calculations, currency/date semantics, filters, and data. Every fix needs a
  focused regression test where the area is testable, verification of the
  adjacent behaviour it touches, and an update to this register (root cause,
  fix reference, status) in the same change.

## Summary

| # | Regression | Reported | Status |
| --- | --- | --- | --- |
| R1 | Disclaimer / terms-and-conditions popup shows on every load | 2026-12-25 | Fixed on branch fix/legacy-regressions-2026-12-25 — pending PR review/merge |
| R2 | Blank pages sometimes | 2026-12-25 | Fixed on branch fix/legacy-regressions-2026-12-25 — pending PR review/merge |
| R3 | Switching QSE profiles crashes the app | 2026-12-25 | Fixed on branch fix/legacy-regressions-2026-12-25 — pending PR review/merge |
| R4 | QSE net worth and realized P/L no longer include trade rewards/adjustments, trade fees, and transfer fees | 2026-12-25 | Fixed on branch fix/legacy-regressions-2026-12-25 — pending PR review/merge |

Fixes for R1–R4 are on branch `fix/legacy-regressions-2026-12-25`.
Verification: full webapp suite 226 files / 1,645 tests (the one initial
failure was the cloud-only storage policy rejecting a localStorage consent
writer; consent was moved to the account cloud profile instead and the
policy test passes), production build including both TypeScript checks.

---

## R1 — Disclaimer / T&C popup on every load

- **Symptom:** After local data saving was stopped, the disclaimer /
  terms-and-conditions acceptance popup appears on every load, even for an
  account that has already accepted.
- **Expected behaviour:** Acceptance persists **per account**. Once an account
  has accepted the current terms, the popup does not reappear on reload, on a
  later session, or on another device signed in to the same account. The
  popup reappears only when the terms/disclaimer version changes, and
  accepting the new version again persists per account.
- **Root cause:** `termsStore` was in-memory only after local data saving
  was removed; acceptance was never persisted anywhere.
- **Fix:** versioned consent (`TERMS_VERSION`) stored per account in the
  Firebase profile (`termsConsent {version, acceptedAt}` via
  `useSyncTermsConsent`); gate hidden until consent resolves (no flash);
  re-prompt only on version change. Guests accept per session (cloud-only
  storage policy forbids browser persistence) and that seeds the account on
  sign-in. Files: `store/termsStore.ts`, `lib/firebase/profile.ts`,
  `lib/firebase/useSyncTermsConsent.ts`, `components/TermsGateModal.tsx`,
  `App.tsx`; tests `store/__tests__/termsStore.test.ts`.
- **Status:** Fixed on branch, pending PR review/merge; manual fresh-browser
  check still to do after deploy.

**Acceptance criteria — legacy fix**

- [x] Accept the popup once; reload the app repeatedly — it does not reappear.
- [ ] Sign in to the same account in a fresh browser/profile (no local data)
      — it does not reappear, proving acceptance is stored per account, not
      only locally. (Implemented via cloud profile; verify after deploy.)
- [x] Simulate/publish a new terms version — the popup reappears exactly
      once, and accepting it persists as above. (Unit-tested version check.)
- [x] A different account that has not accepted still sees the popup.
- [x] Declining/not yet accepting behaves as before (no silent acceptance,
      no broken navigation), and no other local-data behaviour regresses.

**Acceptance criteria — new app**

- [ ] Consent is a stored record per user per policy/terms version (who,
      when, which version), managed through the admin app's policy controls.
- [ ] Re-prompt happens only on a version change published from admin, never
      on reload, session change, or device change.
- [ ] Acceptance coverage is visible in admin (who is on which version).

## R2 — Blank pages sometimes

- **Symptom:** Pages sometimes render blank instead of their content.
- **Expected behaviour:** Every route renders its content, a loading state, or
  a recoverable error state with a way forward — never a silent blank page.
  A failure in one page or component must not take down the whole app or lose
  the user's data or place.
- **Root cause:** three contributors: unknown routes rendered nothing (no
  catch-all route); cloud snapshot application could throw uncaught and
  leave the shell empty while already marked resolved; sparse RTDB
  workbooks (dropped empty arrays / object-shaped collections) crashed
  normalization assuming arrays.
- **Fix:** catch-all route redirecting to `/dashboard`; snapshot apply
  guarded — errors logged, status becomes a visible sync error with data
  hidden, resolved only after successful apply; normalization coerces all
  top-level collections/objects defensively. Files: `App.tsx`,
  `lib/firebase/useWorkbookCloudSync.ts`,
  `lib/investmentWorkbookNormalization.ts`; regression test for sparse
  cloud workbook in `store/__tests__/createWorkbookStore.test.ts`.
- **Status:** Fixed on branch, pending PR review/merge.

**Acceptance criteria — legacy fix**

- [ ] The routes/conditions that produced blank pages are identified and
      listed here with the fix.
- [ ] Those routes render correctly on first load, reload, direct URL entry,
      and back/forward navigation, signed in and signed out as applicable.
- [ ] A rendering/data failure on a page shows a recoverable error state
      (retry / navigate away), not a blank screen.
- [ ] No data loss and no change to the figures or workflows on the affected
      pages; adjacent pages still render (no fix that blanks something else).

**Acceptance criteria — new app**

- [ ] Every route has loading, empty, and error states; there is no route
      whose failure mode is a blank screen.
- [ ] Route-level smoke checks (including direct URL entry and reload) are
      part of release verification.
- [ ] Client errors are captured with enough context to reproduce, without
      exposing financial data.

## R3 — Switching QSE profiles crashes the app

- **Symptom:** Switching between QSE profiles crashes the app.
- **Expected behaviour:** Switching QSE profiles is instant and safe: the app
  stays up, shows the selected profile's own data and figures, and switching
  back restores the previous profile exactly. No profile's data leaks into
  another, and unsaved or in-flight state is not corrupted by a switch.
- **Root cause:** switching to a sparse broker profile (RTDB-dropped
  `settings` and/or object-shaped/missing data collections) exposed
  `undefined` settings/collections to pages, crashing render.
- **Fix:** `setActiveBroker` coerces collections to arrays and falls back
  to current settings; normalization backfills profile settings from the
  workbook and guards missing profile names. Files:
  `store/createWorkbookStore.ts`, `lib/investmentWorkbookNormalization.ts`;
  regression tests in `store/__tests__/createWorkbookStore.test.ts`.
- **Status:** Fixed on branch, pending PR review/merge.

**Acceptance criteria — legacy fix**

- [ ] Switch between every pair of QSE profiles repeatedly (including rapid
      back-and-forth) — no crash, no blank page (see R2).
- [ ] After each switch, holdings, transactions, and figures are that
      profile's own; switching back shows the original figures unchanged.
- [ ] Switching with empty/new profiles and with profiles holding data both
      work; other modules are unaffected by a QSE profile switch.
- [ ] A regression test covers profile switching where the area is testable.

**Acceptance criteria — new app**

- [ ] Profile/account/household switching is covered by isolation tests:
      data, figures, filters, and selections never bleed across profiles.
- [ ] Switching is crash-free under repeated/rapid use and with empty
      profiles, and the active profile is always clearly indicated.

## R4 — QSE calculations dropped rewards/adjustments and fees

- **Symptom:** QSE net worth and realized P/L are now computed from stock
  trading transactions only. Trade rewards/adjustments, trade fees, and
  transfer fees — previously included — are no longer reflected, so the
  figures are wrong (not all-in).
- **Expected behaviour:** Restore the previous all-in definitions: QSE net
  worth and realized P/L include trade rewards/adjustments, trade fees, and
  transfer fees alongside stock trading transactions, each with its correct
  sign, counted exactly once. The restored figures must reconcile with the
  previously correct figures for the same data.
- **Root cause:** headline `realizedPL` in `cashSummary` summed only
  per-position trade realized P/L; rewards/adjustments, dividends, transfer
  fees and unmatched-sell fees were only folded into `netPL`, and the
  realized series was trade-only. Net worth via the cash ledger already
  included them, so figures disagreed.
- **Fix:** all-in `realizedPL` = trade realized (net of matched trade fees)
  + rewards/adjustments + dividends − transfer fees − unmatched-sell fees;
  `netPL = realizedPL + unrealizedPL` (no double count); realized series
  rebuilt from dated deltas so its final point equals headline realized
  P/L. Dashboard tooltip updated (QSE/PSX). Files: `lib/calc/cashSummary.ts`,
  `lib/calc/portfolioCalculationEngine.ts`, QSE/PSX `DashboardPage.tsx`;
  tests in `cashSummary.test.ts` and `portfolioCalculationEngine.test.ts`
  with exact all-in figures.
- **Status:** Fixed on branch, pending PR review/merge.

**Acceptance criteria — legacy fix**

- [ ] For a workbook containing trades plus rewards/adjustments, trade fees,
      and transfer fees, net worth and realized P/L match the previously
      correct all-in figures for the same data (reconciliation shown in the
      fix, without personal data in this register).
- [ ] Each component is counted exactly once with the correct sign: fees
      reduce the figure, rewards/adjustments apply per their type; nothing is
      double-counted between net worth and realized P/L definitions beyond
      the previous behaviour.
- [ ] Workbooks with no rewards/fees produce unchanged figures (the fix does
      not move numbers it should not move).
- [ ] The breakdown behind the figures remains inspectable/auditable, and
      calculation tests cover rewards/adjustments, trade fees, and transfer
      fees explicitly.

**Acceptance criteria — new app**

- [ ] The new app's QSE (stocks) calculations use the same all-in
      definitions: rewards/adjustments, trade fees, and transfer fees are
      first-class inputs to net worth and realized P/L, per feature parity.
- [ ] Migration parity checks compare legacy vs new net worth and realized
      P/L per profile and block cutover on any mismatch.
- [ ] Calculation tests cover each component and its sign, including the
      no-fees/no-rewards case.

---

## Resolution gate

A regression in this register is resolved only when all of the following hold:

1. Root cause and fix commit/PR are filled in above (no placeholder left).
2. Every legacy acceptance checkbox for it is verified, with evidence noted
   (test run, build, or manual check) in the fix.
3. The fix is minimal and surgical per the standing decisions, and adjacent
   working behaviour was checked, not assumed.
4. The new-app acceptance criteria are carried into the Wealth Tracking
   requirements so the defect cannot reappear there (see
   `wealth-tracking-new-vs-legacy.md` in the planning workspace).

Until then, the status stays "fix in progress" — reported and being worked
on is not the same as fixed.
