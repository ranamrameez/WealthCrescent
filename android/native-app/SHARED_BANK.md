# Shared Bank history

In an authenticated Android build, open Accounts and select Show Bank accounts. Choose one of the accounts from the signed-in user's Bank workbook. The account currency applies to each row. Cleared balance includes the opening balance and cleared signed transactions. Pending activity is reported separately. Older transactions are available in batches. Archived bank accounts are available and labeled. Credit cards have their own workflow.

For live acceptance, use an approved test account and compare two bank accounts in different currencies with the web app. Include a signed debit, credit, and pending row, an archived account, and more than twenty entries. Confirm amounts and status match the web view and that another user's accounts never appear after sign-out and account switching.

## Add a cleared transaction

Select an active Bank account and tap **Add Bank transaction**. Enter a description, date, positive amount in the account currency, and direction. A concurrent workbook edit causes a conflict and preserves the other client's changes.

On the approved test account, verify a deposit and withdrawal appear on the web with the same date, sign, balance and sequence. Open the Android form, save a web edit, and check that the Android save reports a conflict.

## Filter Bank history

Choose **History dates** for the selected account. Start and end dates are inclusive and either can be blank. Applying a new filter returns history to the first page. Account balances and pending activity cover all dates.
