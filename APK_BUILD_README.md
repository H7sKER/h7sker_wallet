# H7SKER — Android APK Build & Auto-Publish (Zero Secrets)

1. Push all files (including `.github/workflows/publish.yml` and `android/`) to a GitHub repository (`main` branch).
2. GitHub Actions automatically runs **Publish H7SKER Signed APK** (`publish.yml`), auto-generates a release signing keystore (no GitHub secrets required), builds the web app, syncs Capacitor Android, signs & verifies both APKs, prints the **SHA-1** and **SHA-256** fingerprints in the job summary and release notes, and publishes `H7SKER-signed-release.apk` + `H7SKER-debug.apk` in **Releases** and **Artifacts**.

## Zero GitHub Secrets Needed
- The workflow uses the checked-in `android/app/google-services.json` automatically. (If you ever want to override it, you can optionally set `GOOGLE_SERVICES_JSON_BASE64`.)
- The workflow auto-generates and signs the release APK with `keytool` and displays the SHA-1 / SHA-256 fingerprints in the GitHub Actions summary and Release page.

## Important: Firebase Project Alignment for Google Sign-In
Both `firebase-applet-config.json` (web/JS SDK) and `android/app/google-services.json` (Android) are now matched to **`h7sker-a571f`**.

Before testing sign-in and real-time sync on `h7sker-a571f`, make sure in Firebase Console:
1. **Authentication → Sign-in method**: **Google** provider is enabled.
2. **Firestore Database**: `(default)` database is created and the rules from `firestore.rules` are published.
3. **Authentication → Settings → Authorized domains**: your web preview domain is added.
4. **Project Settings → Android App (`com.h7sker.wallet`)**: add the SHA-1 & SHA-256 fingerprints printed by the GitHub Actions release summary.

## Local Build
```bash
npm install --legacy-peer-deps
npm run build
npx cap sync android
cd android && ./gradlew assembleRelease assembleDebug
```
