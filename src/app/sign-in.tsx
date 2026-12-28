import { Ionicons } from '@expo/vector-icons';
import { Link } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText, Button, Screen, TextField } from '@/components/ui';
import { emailSchema, passwordSchema } from '@/features/auth/validation';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme';

export default function SignIn() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError(null);
    if (!emailSchema.safeParse(email).success) return setError(t('auth.invalidEmail'));
    if (!passwordSchema.safeParse(password).success) return setError(t('auth.shortPassword'));
    setBusy(true);
    const { error: e } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (e) setError(e.message);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <Screen style={{ justifyContent: 'center', flexGrow: 1 }}>
        <View style={{ alignItems: 'center', gap: 8, marginBottom: 16 }}>
          <Ionicons name="film" size={56} color={colors.primary} />
          <AppText variant="heading">Watchlist</AppText>
          <AppText variant="muted" style={{ textAlign: 'center' }}>{t('auth.tagline')}</AppText>
        </View>
        <TextField
          label={t('auth.email')}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
        />
        <TextField
          label={t('auth.password')}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="current-password"
          textContentType="password"
          onSubmitEditing={submit}
          error={error}
        />
        <Button title={t('auth.signIn')} onPress={submit} loading={busy} />
        <Link href="/reset" style={{ color: colors.primary, textAlign: 'center' }}>{t('auth.forgot')}</Link>
        <Link href="/sign-up" style={{ color: colors.primary, textAlign: 'center', fontWeight: '600' }}>
          {t('auth.noAccount')}
        </Link>
      </Screen>
    </SafeAreaView>
  );
}
