# Browser access to the backend

Set `BROWSER_ORIGINS` to a comma-separated list of exact HTTP or HTTPS origins for the private account-summary API. For example, set it to `https://ranamrameez.github.io,http://localhost:5173` for the hosted web app and local Vite development. Omit paths and trailing slashes. An empty setting leaves cross-origin browser access disabled. Same-origin requests and native clients need no entry.

The browser can preflight a GET with the Authorization header. The GET still requires Firebase bearer authentication and a configured account-summary service.

See [PR #170](https://github.com/ranamrameez/WealthCrescent/pull/170) for the HTTP contract tests.
