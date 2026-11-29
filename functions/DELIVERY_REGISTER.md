# Backend delivery register

Use the [common claim and merge workflow](../webapp/docs/MULTI_AGENT_WORKFLOW.md). The following IDs are the existing cross-platform backend claims.

## Dedicated backend app

Deliver an independently deployable backend application with a versioned API for web, Android, and extension market-data ingestion. Firebase Auth may remain the identity provider. The backend verifies credentials, derives account ownership from the verified identity, and is the only application component with database access after cutover. Firebase Realtime Database can remain the server-side datastore behind an adapter. Existing scheduled Functions can call backend services during migration.

Start with a staged, read-only account summary for both apps. Then migrate ledger reads and commands, preferences, imports, backup and restore, and shared quote reads and ingestion in scoped releases. Verify owner isolation, contract and calculation parity, retries, sync behavior and rollback. Switch production clients and verify supported upgrade paths before denying direct database reads and writes, including legacy extension writes. Give the backend an independent build, deployment, health check, and operational logs that exclude private data.

| Claim | Delivery focus |
| --- | --- |
| `account-backup` | Implement versioned account recovery, pre-change snapshots and scheduled checks. See [account backup strategy](../webapp/docs/account-backup-strategy.md). Production activation is pending. |
| `audit-data-access` | Inventory deployed access rules and every client path. Verify owner isolation, then publish route migration order. |
| `backend-foundation` | Deliver authenticated, versioned private data APIs in the dedicated backend app. Publish fixtures and error, retry and conflict contracts. |
| `backend-migration` | Claim one workflow per PR. Move private data and authoritative calculations behind the API, stage both clients, then close direct database access after cutover verification. |
| `payment-persistence` / `payment-scheduling` | Verify ledger atomicity, rules, backup and recovery before activation. Pending scheduling never moves real money. |
| `audit-data-protection` | Track account separation, retention, deletion, export/restore and private logging across the API and both clients. |

Use [priority work and audits](../webapp/docs/MULTI_AGENT_WORKFLOW.md#priority-work-and-app-wide-audits) for acceptance criteria. Record affected web and Android clients in API PRs. Keep production rollouts compatible with deployed clients and verify their migration before disabling a legacy path.

- [PSX market-price recovery](PSX_PRICE_FEED.md) tracks the backend provider engine and production activation.
