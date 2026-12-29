# H7SKER — Android APK Build & Auto-Publish

1. Extract this ZIP and push all files (including `.github/workflows/publish.yml` and `android/`) to a GitHub repository (`main` branch).
2. GitHub Actions automatically runs **Publish H7SKER Signed APK** (`publish.yml`), builds the web app, syncs Capacitor Android, signs the APK, verifies the signature & `lib/` entries, and publishes `H7SKER-signed-release.apk` + `H7SKER-debug.apk` in **Releases** and **Artifacts**.

## Optional Persistent Signing Secrets
Set these GitHub Repository Secrets for consistent upgrade signatures across releases:
- `KEYSTORE_BASE64` — Base64-encoded `.jks` file
- `KEYSTORE_PASSWORD` — Keystore password
- `KEY_ALIAS` — Key alias
- `KEY_PASSWORD` — Key password

If omitted, `publish.yml` generates a 2048-bit RSA keystore automatically during CI.

## Local Build
```bash
npm install --legacy-peer-deps
npm run build
npx cap sync android
cd android && ./gradlew assembleRelease assembleDebug
```
