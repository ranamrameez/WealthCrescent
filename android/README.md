# WealthCrescent for Android

[Open the live web app](https://ranamrameez.github.io/WealthCrescent/) · [Download the latest Android preview APK](https://github.com/ranamrameez/WealthCrescent/releases/download/android-preview/WealthCrescent-native-preview.apk) · [Publishing and version details](../docs/APP_LINKS.md)

The Kotlin and Jetpack Compose preview installs on Android 8.0 or later. It supports an offline cash ledger without sign-in. The former WebView wrapper has been retired.

For signed-in device testing, use the [account APK build](native-app/SIGNED_BUILD.md).

## Build locally

Use JDK 17 and Android SDK 35. Open `android/` in Android Studio or run from this directory.

```sh
./gradlew :native-app:assembleDebug
```

Gradle writes the APK to `native-app/build/outputs/apk/debug/native-app-debug.apk`. [GitHub Actions](https://github.com/ranamrameez/WealthCrescent/actions/workflows/android-build.yml) builds it and verifies the packaged manifest. Successful builds on `main` update the direct download.

See the [delivery register](DELIVERY_REGISTER.md) for native sign-in, backend integration and release readiness.
