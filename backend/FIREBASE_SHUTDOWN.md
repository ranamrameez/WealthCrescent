# Firebase-backed API shutdown

Backend Agent 1 · 2026-12-01 (Qatar)

Close Firebase Admin resources after the HTTP server drains on SIGTERM or SIGINT. Verify the configured server exits normally after requests in the Firebase emulator. The health-only startup retains its normal signal path.
