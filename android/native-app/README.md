# Native Android foundation

[Open the live web app](https://ranamrameez.github.io/WealthCrescent/) · [Download the latest Android preview APK](https://github.com/ranamrameez/WealthCrescent/releases/download/android-preview/WealthCrescent-native-preview.apk) · [Publishing and version details](../../docs/APP_LINKS.md)

This Compose development build includes an [offline cash ledger](LOCAL_CASH.md) and needs no device permissions or account credentials for local entry.

Build with `./gradlew :native-app:assembleDebug` from `android/`. The Android workflow publishes its APK as the `WealthCrescent-native-preview-apk` artifact.

Design references are the [wealth dashboard](../../wealth_tracker_template/global_wealth_dashboard_1/) and [cash and credit](../../wealth_tracker_template/cash_credit_management/) prototypes. See the [delivery register](../DELIVERY_REGISTER.md) for native authentication, data integration and release acceptance.

Android CI checks the packaged preview manifest before uploading it. It rejects new requested permissions, services, and unexpected exported components. The baseline allows the launcher and specific AndroidX infrastructure.

Use the [Google sign-in setup](GOOGLE_SIGN_IN.md) to build a separate credential-enabled APK for account testing.
