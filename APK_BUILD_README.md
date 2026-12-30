# H7SKER — Android APK Build & Auto-Publish
This native Google sign-in build supports Android 8.0 (API 26) and newer.

1. Extract this ZIP and push all files (including `.github/workflows/publish.yml` and `android/`) to a GitHub repository (`main` branch).
2. GitHub Actions automatically runs **Publish H7SKER Signed APK** (`publish.yml`), builds the web app, syncs Capacitor Android, signs the APK, verifies the signature & `lib/` entries, and publishes `H7SKER-signed-release.apk` + `H7SKER-debug.apk` in **Releases** and **Artifacts**.

## Firebase Native Google Sign-In
Register an Android app with package name `com.h7sker.wallet` in the Firebase project, enable Google under **Authentication → Sign-in method**, add the release key's SHA-1 and SHA-256 fingerprints, and download its `google-services.json`.

Add `GOOGLE_SERVICES_JSON_BASE64` as a GitHub Actions repository secret (base64-encode the downloaded file). Alternatively, commit `google-services.json` at `android/app/google-services.json`.

## Persistent Release Signing Secrets
Native Google sign-in needs the same signing certificate for every release. Create a release keystore, register its SHA-1 and SHA-256 fingerprints in Firebase, and set these GitHub Repository Secrets:
- `KEYSTORE_BASE64` — Base64-encoded `.jks` file
- `KEYSTORE_PASSWORD` — Keystore password
- `KEY_ALIAS` — Key alias
- `KEY_PASSWORD` — Key password

Create the key once and keep it secure:
```bash
keytool -genkeypair -v -keystore h7sker-release.jks -storetype PKCS12 -keyalg RSA -keysize 2048 -validity 10000 -alias h7sker
keytool -list -v -keystore h7sker-release.jks -alias h7sker
base64 h7sker-release.jks | tr -d '\n'
```

The workflow requires these secrets and Firebase Android configuration; it will stop with a clear error if either is missing. Older APKs signed with a temporary key cannot be upgraded in place; uninstall them before installing the first persistent-key build.

## Local Build
```bash
npm install --legacy-peer-deps
npm run build
npx cap sync android
cd android && ./gradlew assembleRelease assembleDebug
```
