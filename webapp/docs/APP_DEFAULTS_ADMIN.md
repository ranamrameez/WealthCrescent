# App defaults admin

Requested December 1, 2026. [Open the defaults editor](https://ranamrameez.github.io/WealthCrescent/admin.html). The separate web entry builds alongside the app on GitHub Pages. The main web app and the editor work without a hosted WealthCrescent API.

The first configuration covers appearance, the transfer description, and the default Cash currency. The editor works on a draft and exports the full configuration as JSON. It has no credentials or access to user workbooks. To publish a change, use **Open configuration in GitHub**, replace the contents of `webapp/src/config/app-defaults.json` with the reviewed JSON, and merge the change through the usual review and checks. GitHub Pages then publishes the new defaults with the app.

Published defaults are bundled with the web app. They apply to new installations or workbooks, missing preferences, and explicit resets where applicable. Saved user preferences and transaction data stay as entered. Defaults are public configuration, so keep account data and credentials out of this file.
