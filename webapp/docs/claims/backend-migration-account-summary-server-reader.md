# Account summary server reader

Backend Agent 1 · 2026-11-29 (Qatar)

Implement the dedicated backend's read-only RTDB adapter for the dashboard workbooks. Derive the private path from the verified Firebase identity. Verify fixed workbook paths, empty accounts and separation between two fixture owners. Keep the adapter independent of the web parity extraction in #142. Wiring the account summary API and comparing valuation outputs require the parity extraction. Web and Android continue to use their existing data paths during this slice.

The adapter returns the saved workbook payload for each fixed path and `null` for an absent node. Its reads are independent RTDB snapshots. Storage failures propagate so callers can report a service error. Tests use two synthetic owners, missing and rejected credentials, and a simulated storage failure. The common backend build and test workflow is provided by #147.
