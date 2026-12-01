# Android Realtime Database access inventory

Verified December 1, 2026 (Qatar) against the native Android source. The direct callers are in the Google-sign-in build. The sign-in UI passes the current Firebase user's UID to the Cash and Bank workflows.

| RTDB path | Android access | Migration dependency |
| --- | --- | --- |
| `users/{uid}/cash` | A workbook listener loads the saved entries. Transactions add and edit entries and remove eligible unlinked entries. Saves compare the current workbook with the editor baseline, recheck the signed-in owner, and preserve other workbook fields. | Cash read, subscription, and add/edit/delete API contracts. Check concurrent edits, linked entries, retry outcomes, and native-currency balances. |
| `users/{uid}/bank` | A workbook listener reads accounts and transactions. A workbook transaction appends a cleared transaction, checks the selected account and duplicate request ID, and allocates the next sequence. | Bank account and transaction reads and a cleared-entry command. Preserve account and currency validation, duplicate suppression, and concurrent inserts. |

The listeners remove their registrations on disposal and ignore callbacks after
an account switch. Cash CSV export uses the loaded, owner-scoped history and
checks the current user again before writing the document. It has no separate
database read. Google sign-in establishes identity through Firebase Auth. The
Android source search found no direct shared quote or market-data database
caller.

The signed-in native flows continue to require both workbook paths during the
transition. Migrate the account summary first, then Cash and Bank workflows.
Verify the web and Android staged builds with two separate accounts, including
account switches, retries, and rollback. Verify the effective rules in the
target Firebase project before removing direct access. Repository configuration
and emulator results do not establish the deployed rules.

Source: [Cash listener](native-app/src/googleAuth/kotlin/com/WealthCrescent/nativepreview/CloudCashEntries.kt),
[Cash transactions](native-app/src/googleAuth/kotlin/com/WealthCrescent/nativepreview/CloudCashEditor.kt),
[Bank repository](native-app/src/googleAuth/kotlin/com/WealthCrescent/nativepreview/CloudBankRepository.kt),
[Cash export](native-app/src/googleAuth/kotlin/com/WealthCrescent/nativepreview/CloudCashExport.kt).
