# Native Google sign-in

The standard APK includes the offline cash ledger. Build the opt-in variant to test Google sign-in with Firebase Authentication. The signed-in account appears in the Accounts tab. The offline cash ledger belongs to the test installation. A separate signed-in section reads the most recent 20 Cash entries from the web ledger. Use synthetic cash entries for these checks.

For a repeatable installable artifact, use the [signed GitHub build](SIGNED_BUILD.md).

## Prepare a test build

1. Register `com.WealthCrescent.nativepreview.auth` in the existing `qse-app` Firebase project. Register the SHA-1 and SHA-256 fingerprints for the certificate that signs the APK. Run `./gradlew :native-app:signingReport -PwcGoogleAuth=true` from `android/` to get the debug fingerprints.
2. Enable the Google provider in Firebase Authentication and download the Android Firebase configuration for the registered app. Use the Android app ID and API key from that configuration, and the **web** OAuth client ID for the same Firebase project. Confirm any API key restrictions allow the registered test app and the Firebase APIs used by the build.
3. Add these public client configuration values to local Gradle properties. Keep this file outside the repository.

   ```properties
   wcFirebaseAppId=<Android Firebase app ID>
   wcFirebaseApiKey=<Firebase API key for the registered Android app>
   wcGoogleWebClientId=<web OAuth client ID>
   ```

4. Run `./gradlew :native-app:assembleDebug -PwcGoogleAuth=true` from `android/` and install `native-app/build/outputs/apk/debug/native-app-debug.apk` on a device or emulator with Google Play services.

## Verify with test accounts

- In Accounts, sign in with an existing WealthCrescent test account. Confirm the displayed account and confirm its Firebase UID matches the web app in the Firebase Authentication console.
- Restart the app and confirm the account persists. Sign out and restart again to confirm the session is cleared.
- Cancel the Google picker and confirm the app still shows a sign-in button. Sign in with a second approved test account and confirm the account displayed changes. Check the behavior with networking disabled and after reconnecting.
- Leave Accounts or rotate the device during sign-in, then return. Confirm another sign-in cannot start while the Firebase request is pending.
- Build without `-PwcGoogleAuth=true` and verify that it retains the standard package ID and passes the packaged preview manifest check.

[Firebase Android Google sign-in](https://firebase.google.com/docs/auth/android/google-signin)

## Signed-in Cash

Android Agent 1, November 29, 2026. The test APK reads `users/{uid}/cash/entries` using the signed-in Firebase identity. Compare dated entries, amount, direction and currency against web Cash, including existing records with the `IN`/`OUT` direction field. Refresh after a web edit. Sign out during a read, sign in with a second account, and verify that neither its empty state nor its transaction list exposes the previous account's entries. Verify denied access and retry.

### Add and edit shared Cash

In a configured test APK, sign in, open Accounts, and choose **Add shared Cash entry**. Save a synthetic entry and check its amount, currency, date, direction, pending status and serial number in web Cash. Edit it on Android and confirm the existing ID and metadata are retained. The editor supports unlinked records and retains their currency on edit. Change the same workbook in web while the Android editor is open, then confirm Android rejects the stale save. Repeat with a denied write, slow connection, sign-out and account switch. Live acceptance is pending a configured test APK and approved test accounts.

Android Agent 1, November 30, `android-native-ledgers-cloud-cash-details`. Port Cash note, time and timezone fields. Test creation, edit and clearing optional values against web Cash, preserving existing metadata.

### Delete a shared Cash entry

Android Agent 1, November 30. Port confirmed deletion of an unlinked Cash row. Verify the selected row disappears on both clients, other rows and metadata remain intact, and a stale or linked entry cannot be deleted by this action.
