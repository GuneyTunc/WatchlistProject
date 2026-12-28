import * as Linking from 'expo-linking';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppText, Button, Screen, TextField } from '@/components/ui';
import { emailSchema } from '@/features/auth/validation';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme';

export default function Reset() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError(null);
    if (!emailSchema.safeParse(email).success) return setError(t('auth.invalidEmail'));
    setBusy(true);
    const { error: e } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: Linking.createURL('/new-password'),
    });
    setBusy(false);
    if (e) setError(e.message);
    else setSent(true);
  };

  return (
    <Screen>
      <TextField
        label={t('auth.email')}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        error={error}
      />
      <Button title={t('auth.resetSend')} onPress={submit} loading={busy} />
      {sent ? <AppText style={{ color: colors.success }}>{t('auth.resetSent')}</AppText> : null}
    </Screen>
  );
}
