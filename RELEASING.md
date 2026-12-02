# Releasing Quacky

Quacky isn't on the Play Store. Each release is an APK attached to a **GitHub Release** in the public repo
named by `EXPO_PUBLIC_GITHUB_OWNER` / `EXPO_PUBLIC_GITHUB_REPO`. The app checks
`https://api.github.com/repos/<owner>/<repo>/releases/latest` (on launch at most every 6 hours, and from
Profile → Check for updates), downloads the `.apk`, and opens Android's installer.

## Every release

1. **Bump the version** in `app.json`:
   - `expo.version`: the version people see, e.g. `1.2.0`. The release tag must match: `v1.2.0`.
   - `expo.android.versionCode`: a whole number, **always higher than the last release**. Android refuses
     to install an update whose `versionCode` isn't higher than the installed one.

2. **Build the APK** locally:

   ```sh
   npx expo prebuild --platform android --clean   # after app.json or plugin changes
   npm run android:apk-release
   ```

   The signed APK lands in `android/app/build/outputs/apk/release/Quacky-vX.Y.Z-release.apk`.
   After a clean prebuild, recreate `android/local.properties` with
   `sdk.dir=C\:/Users/ASUS/AppData/Local/Android/Sdk`: the system `ANDROID_HOME` points at an older SDK
   without the platform this app needs.

3. **Publish a GitHub Release**:
   - Tag: `vX.Y.Z` matching `expo.version` (e.g. `v1.2.0`). Tags that don't look like `vX.Y.Z` are ignored.
   - Title: anything. **Description**: release notes in Markdown; the app shows them in the update sheet
     (headings, lists, bold and links are supported).
   - Attach the `.apk` file. A release without an `.apk` shows "doesn't include an app file yet".
   - Publish it as a normal release, not a draft or pre-release: `releases/latest` skips both.

4. Open Quacky → Profile → **Check for updates** to confirm it finds the new version.

## The signing key: back it up

**Every release must be signed with the same key.** Android only installs an update over the existing app if
the signatures match. Lose the key and nobody can update; they'd have to uninstall (losing guest data) and
install again.

- The key is `C:/Users/ASUS/.quacky/release.keystore` (alias `quacky-release`, created 2026-12-02).
- Its location and passwords are in `~/.gradle/gradle.properties` as `QUACKY_RELEASE_STORE_FILE`,
  `QUACKY_RELEASE_KEY_ALIAS`, `QUACKY_RELEASE_STORE_PASSWORD` and `QUACKY_RELEASE_KEY_PASSWORD`.
- `plugins/withReleaseSigning.js` points release builds at it. Without those properties the release APK comes
  out **unsigned**; it never falls back to the public debug key.
- **Back up the keystore file and the passwords** somewhere safe outside this PC and outside the repo
  (`*.jks`, `*.keystore` and `credentials.json` are git-ignored on purpose).
- The development build is signed with a different (debug) key, so a release APK can't install over a
  development build. Uninstall the development build first when testing a release.

## First install on a phone

Android blocks apps from installing other apps by default. The first time someone taps **Install**, Quacky
explains this and offers **Open Android settings** (Settings → Apps → Quacky → Install unknown apps → Allow).
After that, updates go straight to the installer.
