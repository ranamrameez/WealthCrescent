# WealthCrescent app links

- [Open the live web app](https://ranamrameez.github.io/WealthCrescent/)
- [Download the latest Android preview APK](https://github.com/ranamrameez/WealthCrescent/releases/download/android-preview/WealthCrescent-native-preview.apk)

The web link opens the most recent successful [GitHub Pages deployment](../.github/workflows/static.yml) from `main`. The direct Android link serves the most recent successful [preview APK publication](../.github/workflows/android-build.yml) from `main`. The release notes identify its build commit. Both URLs stay the same across releases. Web and Android publish independently, so the two builds can be from different commits.

The Android download is a development preview for Android 8.0 or later. See the [Android guide](../android/README.md) for build and installation details.

## App defaults editor

[Open the app defaults editor](https://ranamrameez.github.io/WealthCrescent/admin.html) to prepare default settings for publication. See the [app defaults admin guide](../webapp/docs/APP_DEFAULTS_ADMIN.md) for the GitHub publishing steps.

## Android build with account access

Use the signed account build to test Google sign-in and shared Cash and Bank workflows. Open the [signed Android account APK workflow](https://github.com/ranamrameez/WealthCrescent/actions/workflows/android-account-build.yml), select a successful run from `main`, and download the `WealthCrescent-signed-account-apk` artifact. Unzip it before installing the APK. GitHub workflow artifacts require repository access and expire. If a fresh build is needed, follow the [signed build setup](../android/native-app/SIGNED_BUILD.md).

These are the shared launch and download URLs for the project README, platform guides, user manual, and delivery status. If an endpoint changes, update this page and those guides together. The documentation check verifies that the links agree with each other and with the APK publisher and web base path.
