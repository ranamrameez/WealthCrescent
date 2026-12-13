# WealthCrescent for Android

[Open the supported live web app](https://ranamrameez.github.io/WealthCrescent/) · [Publishing and version details](../docs/APP_LINKS.md)

**Not a supported financial client:** the Kotlin/Jetpack Compose app is an incomplete development preview. The current supported client is web only. Do not use this preview with real financial data or infer production readiness from a successful build. The former WebView wrapper has been retired.

For signed-in device testing, use the [account APK build](native-app/SIGNED_BUILD.md).

## Build locally

Use JDK 17 and Android SDK 35. Open `android/` in Android Studio or run from this directory.

```sh
./gradlew :native-app:assembleDebug
```

Gradle writes the development APK to `native-app/build/outputs/apk/debug/native-app-debug.apk`. [GitHub Actions](https://github.com/ranamrameez/WealthCrescent/actions/workflows/android-build.yml) builds and verifies it. Publishing a preview is manual-only and is not triggered automatically by merges.

See the [delivery register](DELIVERY_REGISTER.md) for native sign-in, backend integration and release readiness.
