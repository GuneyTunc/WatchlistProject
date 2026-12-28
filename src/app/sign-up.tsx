import * as Linking from 'expo-linking';
import { Link } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppText, Button, Screen, TextField } from '@/components/ui';
import { emailSchema, passwordSchema, usernameSchema } from '@/features/auth/validation';
import i18n from '@/i18n';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme';

export default function SignUp() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError(null);
    const u = usernameSchema.safeParse(username);
    if (!u.success) return setError(t('auth.usernameHint'));
    if (!emailSchema.safeParse(email).success) return setError(t('auth.invalidEmail'));
    if (!passwordSchema.safeParse(password).success) return setError(t('auth.shortPassword'));
    setBusy(true);
    const { data, error: e } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      // Read by the handle_new_user trigger to create the profile.
      // The confirmation link reopens the app; without this Supabase sends it to the dashboard's Site URL.
      options: { data: { username: u.data, locale: i18n.language }, emailRedirectTo: Linking.createURL('/') },
    });
    setBusy(false);
    if (e) return setError(e.message);
    if (!data.session) setInfo(t('auth.checkEmail'));
  };

  return (
    <Screen>
      <TextField
        label={t('auth.username')}
        hint={t('auth.usernameHint')}
        value={username}
        onChangeText={setUsername}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
      />
      <TextField
        label={t('auth.email')}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
      />
      <TextField
        label={t('auth.password')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        error={error}
      />
      <Button title={t('auth.signUp')} onPress={submit} loading={busy} />
      {info ? <AppText style={{ color: colors.success }}>{info}</AppText> : null}
      <Link href="/sign-in" style={{ color: colors.primary, textAlign: 'center' }}>{t('auth.haveAccount')}</Link>
    </Screen>
  );
}
