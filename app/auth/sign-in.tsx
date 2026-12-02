import { router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { BrandDuck } from '@/components/BrandDuck';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import {
  finishSignIn,
  MIN_PASSWORD_LENGTH,
  normalizeUsername,
  signIn,
  signUp,
  USERNAME_RE,
} from '@/features/auth/actions';
import { useAuthFlow } from '@/features/auth/flowStore';
import { reasonFor, usePendingAction } from '@/features/auth/pendingAction';
import { useIsOnline } from '@/lib/network';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { useTheme } from '@/lib/theme/ThemeProvider';

type Mode = 'create' | 'signIn';

/** Create an account or sign in with a username and password (brief §2b.1). */
export default function SignInScreen() {
  const { colors, space } = useTheme();
  const online = useIsOnline();
  const action = usePendingAction((s) => s.action);
  const reason = reasonFor(action);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const [mode, setMode] = useState<Mode>('create');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const creating = mode === 'create';

  const submit = async () => {
    const badUsername = !USERNAME_RE.test(username)
      ? creating
        ? 'Use 3–20 lowercase letters, numbers or _.'
        : 'Enter your username.'
      : null;
    const badPassword =
      creating && password.length < MIN_PASSWORD_LENGTH
        ? `Use at least ${MIN_PASSWORD_LENGTH} characters.`
        : !password
          ? 'Enter your password.'
          : null;
    setUsernameError(badUsername);
    setPasswordError(badPassword);
    if (badUsername || badPassword) return;

    setBusy(true);
    setError(null);
    try {
      const account = creating ? await signUp(username, password) : await signIn(username, password);
      useAuthFlow.getState().setAccount(account);
      if (account.guestFasts.length > 0) router.replace('/auth/merge');
      else await finishSignIn(account);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const switchMode = () => {
    setMode(creating ? 'signIn' : 'create');
    setError(null);
    setUsernameError(null);
    setPasswordError(null);
  };

  const notReady = !isSupabaseConfigured
    ? 'Accounts aren’t set up in this build yet. Add your Supabase details to .env and rebuild.'
    : !online
      ? 'No internet connection. Connect to continue.'
      : null;

  return (
    <Screen
      footer={
        <View style={{ padding: space.xl, gap: space.sm, backgroundColor: colors.pondmist }}>
          <Button
            label={creating ? 'Create account' : 'Sign in'}
            size="large"
            onPress={submit}
            loading={busy}
            disabled={!!notReady}
          />
          <Button
            label="Not now"
            variant="quiet"
            onPress={() => {
              usePendingAction.getState().set(null);
              router.back();
            }}
          />
        </View>
      }
    >
      <BrandDuck size={48} />
      <Text variant="title" accessibilityRole="header" style={{ marginTop: space.lg }}>
        {reason.title}
      </Text>
      <Text tone="silt" style={{ marginTop: space.sm, marginBottom: space.xl }}>
        {reason.body}
      </Text>

      <View style={{ gap: space.lg }}>
        <TextField
          label="Username"
          value={username}
          onChangeText={(t) => {
            setUsername(normalizeUsername(t));
            setUsernameError(null);
            setError(null);
          }}
          placeholder={creating ? 'e.g. calm_duck' : undefined}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete={creating ? 'username-new' : 'username'}
          textContentType="username"
          maxLength={20}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordRef.current?.focus()}
          hint={creating ? 'Shown to other people. 3–20 lowercase letters, numbers or _. You can’t change it later.' : undefined}
          error={usernameError}
          autoFocus
        />
        <View style={{ gap: space.xs }}>
          <TextField
            ref={passwordRef}
            label="Password"
            value={password}
            onChangeText={(t) => {
              setPassword(t);
              setPasswordError(null);
              setError(null);
            }}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete={creating ? 'new-password' : 'current-password'}
            textContentType={creating ? 'newPassword' : 'password'}
            returnKeyType="go"
            onSubmitEditing={submit}
            hint={
              creating
                ? `At least ${MIN_PASSWORD_LENGTH} characters. There’s no way to reset it, so keep it somewhere safe.`
                : undefined
            }
            error={passwordError}
          />
          <Button
            label={showPassword ? 'Hide password' : 'Show password'}
            variant="quiet"
            onPress={() => setShowPassword((v) => !v)}
            style={{ alignSelf: 'flex-start', marginStart: -space.xl }}
          />
        </View>
      </View>

      {(error || notReady) && (
        <Text tone="danger" accessibilityLiveRegion="polite" style={{ marginTop: space.md }}>
          {error ?? notReady}
        </Text>
      )}

      <Button
        label={creating ? 'Already have an account? Sign in' : 'New to Quacky? Create an account'}
        variant="quiet"
        onPress={switchMode}
        style={{ marginTop: space.lg }}
      />
    </Screen>
  );
}
