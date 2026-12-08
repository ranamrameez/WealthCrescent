# Native Android foundation

[Open the supported live web app](https://ranamrameez.github.io/WealthCrescent/) · [Publishing and version details](../../docs/APP_LINKS.md)

This Compose development build retains a read-only [legacy Cash recovery view](LOCAL_CASH.md) only so existing SharedPreferences entries can be exported and explicitly cleared. It no longer supports local financial entry. Cash and Bank records are cloud-only; offline financial editing is disabled.

Build with `./gradlew :native-app:assembleDebug` from `android/`. The Android workflow uploads its APK as a CI artifact for development verification. Publishing a preview release requires manual workflow dispatch and explicit approval.

Design references are the [wealth dashboard](../../wealth_tracker_template/global_wealth_dashboard_1/) and [cash and credit](../../wealth_tracker_template/cash_credit_management/) prototypes. See the [delivery register](../DELIVERY_REGISTER.md) for native authentication, data integration and release acceptance.

Android CI checks the packaged preview manifest before uploading it. It rejects new requested permissions, services, and unexpected exported components. The baseline allows the launcher and specific AndroidX infrastructure.

Use the [Google sign-in setup](GOOGLE_SIGN_IN.md) to build a separate credential-enabled APK for account testing.
