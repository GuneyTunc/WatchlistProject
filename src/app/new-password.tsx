import * as Linking from 'expo-linking';
import { Link, router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppText, Button, LoadingView, Screen, TextField } from '@/components/ui';
import { parseAuthLink } from '@/features/auth/linkTokens';
import { passwordSchema } from '@/features/auth/validation';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme';

/** Opened by the password-reset email; AuthProvider signs in with the link's session first. */
export default function NewPassword() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { session } = useAuth();
  const url = Linking.useLinkingURL();
  const link = url ? parseAuthLink(url) : null;
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // No session and none on its way: the link expired, was already used, or the screen was opened without one.
  if (!session && !link?.tokens) {
    return (
      <Screen>
        <AppText>{t('auth.linkInvalid')}</AppText>
        <Link href="/reset" style={{ color: colors.primary }}>{t('auth.resetSend')}</Link>
      </Screen>
    );
  }
  if (!session) return <LoadingView />;

  const submit = async () => {
    setError(null);
    if (!passwordSchema.safeParse(password).success) return setError(t('auth.shortPassword'));
    if (password !== repeat) return setError(t('auth.passwordMismatch'));
    setBusy(true);
    const { error: e } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (e) return setError(e.message);
    router.replace('/');
  };

  return (
    <Screen>
      {/* Shows whose password changes, in case another account was already signed in on this device. */}
      <AppText variant="muted">{t('auth.account', { email: session.user.email })}</AppText>
      <TextField
        label={t('auth.newPassword')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <TextField
        label={t('auth.repeatPassword')}
        value={repeat}
        onChangeText={setRepeat}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        onSubmitEditing={submit}
        error={error}
      />
      <Button title={t('auth.savePassword')} onPress={submit} loading={busy} />
    </Screen>
  );
}
