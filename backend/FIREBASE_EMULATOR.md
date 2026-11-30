# Firebase account summary emulator verification

The check starts the dedicated account-summary API with Firebase Authentication
and Realtime Database emulators. It creates two synthetic users and verifies
that each reads only their own workbook, even when an account ID appears in
the query string. It also checks exact native-currency amounts, the empty
account response, and anonymous rejection.

From the repository root, install both sets of locked dependencies and build
the valuation module:

```sh
npm --prefix backend ci
npm --prefix webapp ci
npm --prefix webapp run build:account-summary
cd backend
npx --yes firebase-tools@15.37.0 emulators:exec \
  --project demo-wealthcrescent --config emulator/firebase.json \
  --only auth,database 'node emulator/check-account-summary.mjs'
```

Use Node.js 24 and Java 21. The demo project targets loopback and contains
synthetic data. The test rules are for this fixture only. Hosted staging
requires its own project, credentials, and access rules.
