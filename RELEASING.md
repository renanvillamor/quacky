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

2. **Build the APK** with EAS (profile `release` in `eas.json` builds an APK, not an AAB):

   ```sh
   npx eas-cli@latest build --profile release --platform android
   ```

   Download the `.apk` when the build finishes.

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

EAS creates and stores the key on the first build. Back it up now:

```sh
npx eas-cli@latest credentials --platform android
```

Choose the `release` build profile → **Keystore** → **Download existing keystore**. This saves the `.jks`
file and prints its passwords. Store both in a password manager or another safe place outside the repo
(`*.jks`, `*.keystore` and `credentials.json` are git-ignored on purpose).

- Never let EAS generate a new keystore for an app that's already released.
- If you ever build locally, use that same keystore (`eas credentials` can also switch to a local
  `credentials.json` that points at it).
- The development build is signed with a different (debug) key, so a release APK can't install over a
  development build. Uninstall the development build first when testing a release.

## First install on a phone

Android blocks apps from installing other apps by default. The first time someone taps **Install**, Quacky
explains this and offers **Open Android settings** (Settings → Apps → Quacky → Install unknown apps → Allow).
After that, updates go straight to the installer.
