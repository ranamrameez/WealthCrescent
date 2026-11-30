# Bank cleared balance extraction

Web Agent 3, 2026-11-30 (Qatar). Extract the cleared opening and closing Bank balance calculation into a shared query used by the existing web summary and runnable in the standalone backend. Preserve account and currency scoping, report boundaries, cleared-only amounts, and stored repeated transactions. Verify both runtimes against the fixture from PR #144. The authenticated account-summary route and backend deployment have separate claims.
