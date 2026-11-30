# Firebase Admin startup

The standalone server starts with its health endpoint available. To enable
the account summary route, supply these environment variables to the running
process or container.

| Variable | Value |
| --- | --- |
| `ACCOUNT_SUMMARY_ENABLED` | `true` |
| `FIREBASE_PROJECT_ID` | The Firebase project that issues the client ID tokens |
| `FIREBASE_DATABASE_URL` | The HTTPS root URL of that project's Realtime Database |
| `BROWSER_ORIGINS` | Comma-separated browser origins authorized to call the endpoint |

Firebase Admin uses Application Default Credentials. In a hosted deployment,
attach the runtime service identity and grant it the Firebase Auth token
revocation-check and Realtime Database read access required by the service.
Keep credentials outside the repository and image. Browser origins apply to
web requests. Android continues to authenticate with a Firebase ID token.

For local startup, install backend dependencies with `npm ci` and build the
shared valuation artifact with `npm --prefix webapp run build:account-summary`
from the repository root. The container builds the artifact during packaging.
Once configured, test with two staging accounts before switching either client.
