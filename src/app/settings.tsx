import Constants from 'expo-constants';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, View } from 'react-native';
import { deleteAccount, useProfile, useUpdateProfile } from '@/api/library';
import { AppText, Button, Card, Screen, Segmented, TextField } from '@/components/ui';
import i18n, { type AppLanguage } from '@/i18n';
import { type ThemePreference, useSettings } from '@/store/settings';
import { useTheme } from '@/theme';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const theme = useSettings((s) => s.theme);
  const setTheme = useSettings((s) => s.setTheme);
  const setLanguage = useSettings((s) => s.setLanguage);
  const profile = useProfile();
  const update = useUpdateProfile();
  const [deleting, setDeleting] = useState(false);

  const changeLanguage = (l: AppLanguage) => {
    setLanguage(l);
    i18n.changeLanguage(l);
    update.mutate({ locale: l });
  };

  const confirmDelete = () =>
    Alert.alert(t('settings.deleteAccount'), t('settings.deleteConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          setDeleting(true);
          try {
            await deleteAccount();
          } catch (e) {
            setDeleting(false);
            Alert.alert(t('common.error'), e instanceof Error ? e.message : undefined);
          }
        },
      },
    ]);

  return (
    <Screen>
      {profile.data ? (
        <DisplayNameField initial={profile.data.display_name ?? ''} saving={update.isPending} onSave={(v) => update.mutate({ display_name: v })} />
      ) : null}

      <View style={{ gap: spacing.sm }}>
        <AppText variant="label">{t('settings.language')}</AppText>
        <Segmented<AppLanguage>
          value={i18n.language.startsWith('en') ? 'en' : 'tr'}
          onChange={changeLanguage}
          options={[{ value: 'tr', label: 'Türkçe' }, { value: 'en', label: 'English' }]}
        />
      </View>

      <View style={{ gap: spacing.sm }}>
        <AppText variant="label">{t('settings.theme')}</AppText>
        <Segmented<ThemePreference>
          value={theme}
          onChange={setTheme}
          options={[
            { value: 'system', label: t('settings.themeSystem') },
            { value: 'light', label: t('settings.themeLight') },
            { value: 'dark', label: t('settings.themeDark') },
          ]}
        />
      </View>

      <Card>
        <AppText variant="label">{t('settings.about')}</AppText>
        <AppText variant="muted">{t('settings.tmdbNotice')}</AppText>
        <AppText variant="muted">{t('settings.omdbNotice')}</AppText>
        <AppText variant="caption">{t('settings.version', { version: Constants.expoConfig?.version ?? '-' })}</AppText>
      </Card>

      <Button title={t('settings.deleteAccount')} variant="danger" icon="trash-outline" loading={deleting} onPress={confirmDelete} />
    </Screen>
  );
}

function DisplayNameField({ initial, saving, onSave }: {
  initial: string;
  saving: boolean;
  onSave: (v: string | null) => void;
}) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const [value, setValue] = useState(initial);
  return (
    <View style={{ gap: spacing.sm }}>
      <TextField label={t('settings.displayName')} value={value} onChangeText={setValue} maxLength={60} />
      <Button title={t('common.save')} variant="secondary" loading={saving} onPress={() => onSave(value.trim() || null)} />
    </View>
  );
}
