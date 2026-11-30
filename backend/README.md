# Wealth Crescent backend

The standalone Node.js 24 service is the host for the versioned API shared by the
web and native Android clients. The current release provides process liveness at
`GET /api/v1/health`. A healthy process returns HTTP 200 and
`{"status":"ok"}`. The response requires no credentials and reports process
liveness only.

Run `npm ci`, `npm run build`, and `npm test` from this directory. Start the service with
`npm start`. The default port is 8080. Set `PORT` to the port assigned by the
deployment platform. Build the container from the repository root so it can bundle the shared valuation source. For a
hosted deployment, route HTTPS through the platform to the configured port.

See [container deployment](DEPLOYMENT.md) for image build and runtime commands.

See [Firebase Admin startup](FIREBASE_STARTUP.md) to enable the authenticated account summary.
