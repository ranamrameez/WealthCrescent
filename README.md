# WealthCrescent

A personal finance tracker: stock trading (QSE + PSX exchanges), mutual funds, bank
accounts, cash, personal loans, EMI/loans, rental income, subscriptions, cross-entity
transfers, budgeting, and a net-worth dashboard — all in one place.

This file is a short, general pointer. Each component below keeps its own detailed
docs inside its own directory — see the linked README for anything specific to it.

Cross-module UI, aggregation, filtering, ledger, and parity requirements are documented in the [Page Template and Parity Guide](docs/PAGE_TEMPLATE_GUIDE.md).

## Agent skills

Repository-local skills live in [`.agents/skills/`](.agents/skills/README.md).
They cover UI design, accessibility, React composition and performance, Vite,
Vitest, Firebase authentication, browser testing, financial reconciliation,
variance analysis, research, backend architecture, security, analytics, and
Chart.js dashboards. They travel with the repo;
no global skill installation is needed. Start with [`AGENTS.md`](AGENTS.md) for
project-specific constraints and when to use each skill.

## Legacy support and successor

Wealth Crescent is live and supported until the new Wealth Tracking app is
ready: feature-complete against this app (feature parity is mandatory — every
legacy feature is the baseline for the new app), with proven data migration.
Until then this app is maintained and fixed, with minimal, surgical changes
only: AI agents and contributors must not break working parts, redesign, or
refactor as a side effect of a fix, and every regression fix needs a focused
regression test. Reported regressions, root causes, and acceptance criteria
for both apps are tracked in
[docs/REGRESSIONS_AND_KNOWN_ISSUES.md](docs/REGRESSIONS_AND_KNOWN_ISSUES.md).

## Components in this repo

| Component | What it is | Status |
| --- | --- | --- |
| [`webapp/`](webapp/README.md) | The main product — a React + TypeScript web app | Live, actively developed |
| [`android/`](android/README.md) | Native Kotlin and Jetpack Compose app | Incomplete development preview; not a supported financial client |
| [`chrome-extension/`](chrome-extension/README.md) | Browser extension that feeds live QSE prices into the web app's shared Firebase data | Working, optional |
| [`sample/`](sample/) | Real QSE/PSX data snapshots and a crystallized PSX broker statement, used as test fixtures and reference data | Reference data, not a running component |
| `functions/` | A Firebase Cloud Function scaffold (scheduled FX-rate fetch) shared by the project's Firebase backend | Scaffolded, not currently deployed |

There is no iOS app in this repo today.

## Open WealthCrescent

[Open the live web app](https://ranamrameez.github.io/WealthCrescent/) · [Publishing and version details](docs/APP_LINKS.md)

Scan the QR code below to open the live web app:

<img src="webapp-qr-code.png" alt="Open the WealthCrescent web app" width="200" height="200">

## App defaults

Use the [App defaults admin guide](webapp/docs/APP_DEFAULTS_ADMIN.md) to review and publish default settings.

## Android app

The native Android client is an incomplete development preview and is **not a supported financial app**. The current supported client is the web app. Android builds are for development/verification only; preview publication requires a manual workflow dispatch and must not be treated as a release.

## For AI coding sessions

Read `CLAUDE.md` (at this repo root) first — it has full project continuity notes and
is kept up to date every session. It stays at the root deliberately so it keeps
auto-loading for future sessions, even though its content is almost entirely about
`webapp/`.

## Project status

Latest delivery update (2026-11-04): the central stock calculation engine from [PR #48](https://github.com/ranamrameez/WealthCrescent/pull/48) remains merged. Net Worth home-dashboard rebuild [PR #49](https://github.com/ranamrameez/WealthCrescent/pull/49) is merged into `main` as `efaa8b2e4a6da1cd9b6ffdc2728afcf94fedc690`. Its PR-head Actions run #399 passed **142 test files / 1,132 tests**, both TypeScript checks, and the production build; the merge commit contains the same validated tree. The rebuild adds shared reporting ranges, exact-period figures, full selected-range analytics, per-currency insights, and collapsible flat sections. Interactive browser review and reconciliation against actual imported financial statements remain follow-ups. See `webapp/SESSION_HANDOFF.md` and `webapp/docs/net-worth-dashboard.md`.

The web app (`webapp/`) is the primary platform under active development. Its own
`webapp/README.md` is the real, continuously-updated Done/Pending backlog — this file
does not duplicate it. The [Android delivery register](android/DELIVERY_REGISTER.md) tracks native replacement and release acceptance.
