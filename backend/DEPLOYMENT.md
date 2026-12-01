# Standalone backend container

Build from the repository root and run the service locally:

```sh
docker build -t wealthcrescent-backend -f backend/Dockerfile .
docker run --rm -e PORT=8081 -p 127.0.0.1:8081:8081 wealthcrescent-backend
```

`curl -fsS http://127.0.0.1:8081/api/v1/health` returns `{"status":"ok"}`. The runtime image includes the bundled account-summary valuation module at `dist/account-summary-valuation.mjs` and runs as the unprivileged Node user. Configure hosted ingress to terminate HTTPS and forward to `PORT` (8080 by default). Configure liveness to use `GET /api/v1/health`.

[PR #157](https://github.com/ranamrameez/WealthCrescent/pull/157) tracks packaging and the runtime smoke test. Use the [GitHub Actions deployment guide](GITHUB_DEPLOYMENT.md) for the hosted account-summary service.
