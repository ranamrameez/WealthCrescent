# Backend delivery register

Use the [common claim and merge workflow](../webapp/docs/MULTI_AGENT_WORKFLOW.md). The following IDs are the existing cross-platform backend claims.

## Dedicated backend app

The [backend deployment workflow](../backend/GITHUB_DEPLOYMENT.md) runs from this GitHub repository. Hosted activation and client cutover require the configured runtime and signed-in acceptance.

Deliver an independently deployable backend application with a versioned API for web, Android, and extension market-data ingestion. Firebase Auth may remain the identity provider. The backend verifies credentials, derives account ownership from the verified identity, and is the only application component with database access after cutover. Firebase Realtime Database can remain the server-side datastore behind an adapter. Existing scheduled Functions can call backend services during migration.

The [standalone backend runbook](../backend/README.md) covers the independently runnable service and its versioned liveness endpoint ([PR #147](https://github.com/ranamrameez/WealthCrescent/pull/147)).

The [extension RTDB access inventory](../chrome-extension/RTDB_ACCESS_INVENTORY.md) records the cutover gates for publishing, corrections and owner-scoped preferences.

## Start extraction from the working web app

Decision recorded November 29, 2026 (Qatar). Extract the existing web application's business logic and data workflows into the dedicated backend in independently testable slices. Build real native Android workflows in parallel using the same Firebase Auth identity, Realtime Database paths, and access rules as the web app during migration. Keep Firebase access behind client repository interfaces so each workflow can switch to the shared API as it becomes ready.

1. **First claim `backend-migration-account-summary`.** Trace the web dashboard's account and balance inputs, calculation services, and Firebase reads. Reuse the existing calculation logic where portable and capture web outputs as parity fixtures. Expose a versioned, authenticated read-only API through a server-side Firebase adapter. Verify balances by currency, empty accounts, and ownership with two test accounts.
2. **Stage both clients.** Compare API results against the existing web workflow and use the same response contract in Android. Keep existing Firebase reads available during rollout and rollback.
3. **Extract Cash and Bank next.** Claim reads and transaction commands in scoped PRs. Carry over validation, identifiers, amounts, dates, and calculation behavior. Verify add/edit round trips across web and Android, offline and retry behavior, and that concurrent writes preserve records. Use one authoritative write path per operation.

 Then migrate ledger reads and commands, preferences, imports, backup and restore, and shared quote reads and ingestion in scoped releases. Verify owner isolation, contract and calculation parity, retries, sync behavior and rollback. Switch production clients and verify supported upgrade paths before denying direct database reads and writes, including legacy extension writes. Give the backend an independent build, deployment, health check, and operational logs that exclude private data.

| Claim | Delivery focus |
| --- | --- |
| `account-backup` | Implement versioned account recovery, pre-change snapshots and scheduled checks. See [account backup strategy](../webapp/docs/account-backup-strategy.md). Production activation is pending. |
| `audit-data-access` | Source inventories cover [web](../webapp/docs/WEB_RTDB_ACCESS_INVENTORY.md), [Android](../android/RTDB_ACCESS_INVENTORY.md), and [extension](../chrome-extension/RTDB_ACCESS_INVENTORY.md). Verify effective deployed rules and owner isolation before cutover. |
| `backend-foundation` | Deliver authenticated, versioned private data APIs in the dedicated backend app. Publish fixtures and error, retry and conflict contracts. |
| `backend-migration` | Claim one workflow per PR. Move private data and authoritative calculations behind the API, stage both clients, then close direct database access after cutover verification. |
| `payment-persistence` / `payment-scheduling` | Verify ledger atomicity, rules, backup and recovery before activation. Pending scheduling never moves real money. |
| `audit-data-protection` | Track account separation, retention, deletion, export/restore and private logging across the API and both clients. |

Use [priority work and audits](../webapp/docs/MULTI_AGENT_WORKFLOW.md#priority-work-and-app-wide-audits) for acceptance criteria. Record affected web and Android clients in API PRs. Keep production rollouts compatible with deployed clients and verify their migration before disabling a legacy path.

- [PSX market-price recovery](PSX_PRICE_FEED.md) tracks the backend provider engine and production activation.
