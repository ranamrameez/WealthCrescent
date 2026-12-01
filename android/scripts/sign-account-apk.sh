#!/usr/bin/env bash
set -euo pipefail
for name in WC_KEYSTORE_BASE64 WC_STORE_PASSWORD WC_KEY_PASSWORD WC_KEY_ALIAS WC_CERT_SHA256; do
  if [[ -z "${!name}" ]]; then
    echo "::error::Missing Android signing configuration. See android/native-app/SIGNED_BUILD.md."
    exit 1
  fi
done
keystore=$(mktemp)
trap 'rm -f "$keystore"' EXIT
printf '%s' "$WC_KEYSTORE_BASE64" | base64 --decode > "$keystore"
tools="$ANDROID_HOME/build-tools/35.0.0"
if [[ ! -x "$tools/apksigner" ]]; then
  "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" 'build-tools;35.0.0'
fi
unsigned=android/native-app/build/outputs/apk/release/native-app-release-unsigned.apk
aligned="$RUNNER_TEMP/wealthcrescent-aligned.apk"
output="$RUNNER_TEMP/WealthCrescent-account.apk"
"$tools/zipalign" -P 16 -f 4 "$unsigned" "$aligned"
"$tools/apksigner" sign --ks "$keystore" --ks-key-alias "$WC_KEY_ALIAS" \
  --ks-pass env:WC_STORE_PASSWORD --key-pass env:WC_KEY_PASSWORD --out "$output" "$aligned"
fingerprints=$("$tools/apksigner" verify --print-certs "$output")
actual=$(sed -n 's/^Signer #1 certificate SHA-256 digest: //p' <<< "$fingerprints")
expected=$(tr -d ':' <<< "$WC_CERT_SHA256" | tr '[:upper:]' '[:lower:]')
if [[ ! "$expected" =~ ^[0-9a-f]{64}$ || "$actual" != "$expected" ]]; then
  echo "::error::APK signer differs from the certificate registered for the account variant."
  exit 1
fi
[[ $("$ANDROID_HOME/cmdline-tools/latest/bin/apkanalyzer" manifest application-id "$output") == com.WealthCrescent.nativepreview.auth ]]
