# Wealth Crescent backend

The standalone Node.js 24 service is the host for the versioned API shared by the
web and native Android clients. The current release provides process liveness at
`GET /api/v1/health`. A healthy process returns HTTP 200 and
`{"status":"ok"}`. The response requires no credentials and reports process
liveness only.

Run `npm run build` and `npm test` from this directory. Start the service with
`npm start`. The default port is 8080. Set `PORT` to the port assigned by the
deployment platform. The backend directory can be packaged on its own. For a
hosted deployment, route HTTPS through the platform to the configured port.

See [container deployment](DEPLOYMENT.md) for image build and runtime commands.
