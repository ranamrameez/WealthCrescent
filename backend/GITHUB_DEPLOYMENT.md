# Deploy the backend from GitHub

Requested December 1, 2026. The [Deploy backend](../.github/workflows/backend-deploy.yml) workflow runs in the WealthCrescent GitHub repository. Cloud Run hosts the Node API. GitHub Pages continues to serve the web frontend.

The workflow accepts manual dispatch from `main`, runs the backend checks including the container and Firebase emulator checks, publishes a commit-labeled image to Artifact Registry, then deploys the image by digest. It verifies HTTPS liveness, a JSON 401 on the private account summary without a token, and the web origin's preflight response. The Actions environment and job summary expose the service URL. Client migration is a separate release.

## Configure once

Provision a Google Cloud project with Cloud Run and an Artifact Registry Docker repository. Choose a dedicated Cloud Run service and arrange public HTTPS invocation at the service layer for the web and Android clients. The service verifies Firebase ID tokens on account routes. Configure the invocation policy in Cloud Run. The workflow leaves that policy as configured. Newly created private services need public routing configured before the external smoke checks can pass.

Set up Workload Identity Federation for GitHub Actions. Restrict impersonation to `ranamrameez/WealthCrescent` and `refs/heads/main`. Give the deploy identity Artifact Registry write access on the selected repository, Cloud Run deployment access, and permission to act as the runtime identity. Give the runtime identity the Firebase Auth revocation-check and Realtime Database read access described in [Firebase Admin startup](FIREBASE_STARTUP.md). Keep the identities separate.

In GitHub **Settings → Environments → backend**, restrict deployments to `main` and set these variables.

| Variable | Value |
| --- | --- |
| `BACKEND_GCP_PROJECT` | Cloud Run and Artifact Registry project ID |
| `BACKEND_GCP_REGION` | Cloud Run and Docker repository region |
| `BACKEND_ARTIFACT_REPOSITORY` | Docker repository name |
| `BACKEND_CLOUD_RUN_SERVICE` | Dedicated Cloud Run service name |
| `BACKEND_WIF_PROVIDER` | Full Workload Identity Provider resource name |
| `BACKEND_DEPLOYER_SERVICE_ACCOUNT` | Service account impersonated by GitHub Actions |
| `BACKEND_RUNTIME_SERVICE_ACCOUNT` | Service account attached to the Cloud Run revision |
| `BACKEND_FIREBASE_PROJECT_ID` | Firebase project issuing the client ID tokens |
| `BACKEND_FIREBASE_DATABASE_URL` | HTTPS root of the Firebase Realtime Database |
| `BACKEND_BROWSER_ORIGIN` | Optional single exact browser origin. Defaults to `https://ranamrameez.github.io`. |

## Deploy and verify

Open **Actions → Deploy backend → Run workflow** and choose `main`. Keep the service URL from the successful run. Before switching either client, exercise the hosted API with two approved staging accounts and compare their summaries with the respective web accounts.

If hosted checks fail after replacing an existing revision, restore traffic to the previous healthy revision in the Cloud Run service and inspect the failed run. The checked-in workflow does not provision cloud identities, change RTDB rules, or switch web or Android URLs.
