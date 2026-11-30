# Account summary valuation in the backend image

Backend Agent 3 · 2026-11-30 (Qatar)

Package the shared Node valuation artifact from #178 in the standalone backend image. Verify it imports in the non-root runtime and that the existing health endpoint still works in GitHub Actions. Keep HTTP service assembly and Firebase configuration in their own slices.
