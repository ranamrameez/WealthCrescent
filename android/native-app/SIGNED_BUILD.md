# Signed Android account build

The [Build signed Android account APK](../../.github/workflows/android-account-build.yml) workflow packages the native application with Firebase Google sign-in and the shared Cash and Bank workflows. It provides a signed artifact for device acceptance. The public offline APK remains a separate package.

## Configure the build

1. Register `com.WealthCrescent.nativepreview.auth` and the SHA-1 and SHA-256 of the intended signing certificate in the existing Firebase project. Enable Google sign-in and use the Firebase Android app ID, API key, and the same project's web OAuth client ID. See [Google sign-in setup](GOOGLE_SIGN_IN.md).
2. Create the `android-account-build` GitHub environment and allow deployment from `main`. Add the environment variables and secrets below. Use the same protected signing key for later upgrades.
3. Run **Actions → Build signed Android account APK** from `main`. Download the `WealthCrescent-signed-account-apk` artifact, unzip it, and install the APK. CI checks the package and registered signing fingerprint before upload.
4. Run signed-in acceptance with approved accounts. Verify sign-in, Cash and Bank reads and writes, web-to-device and device-to-web behavior, and sign-out/account switching.

| Environment setting | Kind |
| --- | --- |
| `ANDROID_FIREBASE_APP_ID` | Variable |
| `ANDROID_FIREBASE_API_KEY` | Variable |
| `ANDROID_GOOGLE_WEB_CLIENT_ID` | Variable |
| `ANDROID_SIGNING_KEY_ALIAS` | Variable |
| `ANDROID_SIGNING_CERT_SHA256` | Variable |
| `ANDROID_KEYSTORE_BASE64` | Secret |
| `ANDROID_KEYSTORE_PASSWORD` | Secret |
| `ANDROID_SIGNING_KEY_PASSWORD` | Secret |

The artifact is for acceptance of the account-enabled app. The Android delivery register tracks the remaining React workflow ports and production release checks.
