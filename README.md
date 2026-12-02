# Quacky

A calm intermittent-fasting tracker for Android, built with Expo (SDK 58) and Supabase.

- Works as a **guest** with no sign-in: data stays on the phone (AsyncStorage).
- **Create an account** with a username and password (no email) to back up fasts, join the leaderboard and run challenges.
- Updates install **in the app** from GitHub Releases (see [RELEASING.md](RELEASING.md)).

## Project layout

```
app/                 Screens (Expo Router). (tabs)/ is Fast, Reports, Challenges, Profile.
features/            One folder per feature: fasting, reports, challenges, profile, auth, updates.
lib/                 Shared code: metrics (§5 rules), data repositories, Supabase client, theme.
components/          UI building blocks that read theme tokens.
supabase/migrations/ Schema, row-level security, API functions, storage policies.
__tests__/           Jest unit tests; __tests__/sql/ runs the SQL on an in-process Postgres.
plugins/             Expo config plugins (Windows path fix, native accent color).
```

Later features (steps, sleep, calories) go in new `features/` folders and new tabs.

## 1. Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. Install the [Supabase CLI](https://supabase.com/docs/guides/cli), then from this folder:

   ```sh
   supabase login
   supabase link --project-ref <your-project-ref>
   supabase db push
   ```

   This runs every file in `supabase/migrations/` in order: tables, row-level security, the API functions,
   and the `avatars` storage bucket with its policies. They are written to run cleanly on a fresh project.

3. Regenerate the TypeScript types (replaces the hand-written `lib/supabase/database.types.ts`):

   ```sh
   npm run gen:types
   ```

### Accounts (username + password, no email)

Quacky never sends email, so no SMTP provider is needed. Supabase Auth still needs an email address per user, so
the app signs each username up as `<username>@renanvillamor.github.io` (`ACCOUNT_EMAIL_DOMAIN` in
`features/auth/actions.ts`). Nobody sees that address and it can't receive mail. The database takes the username
from it when the account is created (`private.handle_new_user`). Never change the domain once people have accounts:
they would no longer be able to sign in.

In the Supabase dashboard, **Authentication → Sign In / Providers → Email**:

- Keep **Email** enabled (it's what password sign-in runs on).
- Turn **Confirm email** off. Otherwise sign-up waits for an email that never comes.
- Set **Minimum password length** to **8**, matching `MIN_PASSWORD_LENGTH` in the app.

There is no "forgot password" flow. To help someone locked out, set a new password for their user under
**Authentication → Users** (the user is listed under their internal address).

### Storage

The `avatars` bucket is created by `20261129000500_storage.sql`: anyone can read, only the owner can write,
under `avatars/<user id>/…`, up to 2 MB, JPEG/PNG/WebP. Nothing to set up by hand.

## 2. Environment variables

Copy `.env.example` to `.env` and fill it in. `.env` is git-ignored; never commit real values.

| Variable | Where to find it |
|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | Supabase → Project settings → API |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project settings → API (the public anon key) |
| `EXPO_PUBLIC_GITHUB_OWNER` | GitHub user or org that owns the public releases repo |
| `EXPO_PUBLIC_GITHUB_REPO` | That repository's name |

`EXPO_PUBLIC_*` values are built into the app. That's expected for these: the anon key is protected by
row-level security, and the GitHub repo is public.

## 3. Run a development build

Expo Go isn't enough (in-app APK installs need native config), so Quacky uses a development build.

**Local** (needs Android Studio's SDK and an emulator or a USB-connected phone):

```sh
npm install
npx expo run:android
```

**Or in the cloud with EAS**, then install the APK on your phone:

```sh
npx eas-cli@latest build --profile development --platform android
npm start
```

Windows note: `plugins/withShortObjectPaths.js` lets CMake shorten long C++ object paths so the build stays
under Windows' 260-character limit (react-native-gesture-handler 3.x needs this). Don't remove it.

## 4. Checks

```sh
npm run typecheck
npm run lint
npm test            # Jest unit tests + SQL tests (npm run test:unit / npm run test:sql)
```

The SQL tests run the real migrations on PGlite (Postgres in-process) with stand-ins for Supabase's
`auth` and `storage` schemas: the §5 metric cases run against both TypeScript and SQL, plus row-level
security and API checks.
