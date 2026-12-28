import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useCreateCustomTitle } from '@/api/catalog';
import { AppText, Button, Chip, ChipRow, Screen, TextField } from '@/components/ui';
import { useTheme } from '@/theme';
import { type Kind, KINDS } from '@/types/catalog';

function optionalInt(s: string, min: number, max: number): number | null {
  const n = Number(s);
  return s.trim() && Number.isInteger(n) && n >= min && n <= max ? n : null;
}

export default function CustomTitleScreen() {
  const { name: initialName } = useLocalSearchParams<{ name?: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, spacing } = useTheme();
  const create = useCreateCustomTitle();
  const [name, setName] = useState(initialName ?? '');
  const [originalName, setOriginalName] = useState('');
  const [kind, setKind] = useState<Kind>('theatre');
  const [year, setYear] = useState('');
  const [runtime, setRuntime] = useState('');
  const [overview, setOverview] = useState('');
  const [poster, setPoster] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    if (!name.trim()) return setError(t('custom.nameRequired'));
    const posterUrl = poster.trim();
    create.mutate(
      {
        title: name.trim(),
        original_title: originalName.trim() || null,
        kind,
        year: optionalInt(year, 1800, 2100),
        runtime: optionalInt(runtime, 1, 2000),
        overview: overview.trim() || null,
        poster_path: /^https:\/\//.test(posterUrl) ? posterUrl : null,
      },
      {
        onSuccess: (id) => router.replace({ pathname: '/title/[id]', params: { id } }),
        onError: (e) => setError(e.message),
      },
    );
  };

  return (
    <Screen>
      <AppText variant="muted">{t('custom.explain')}</AppText>
      <TextField label={t('custom.name')} value={name} onChangeText={setName} maxLength={300} />
      <TextField label={t('custom.originalName')} value={originalName} onChangeText={setOriginalName} maxLength={300} />
      <View style={{ gap: spacing.sm }}>
        <AppText variant="label">{t('custom.kind')}</AppText>
        <ChipRow>
          {KINDS.map((k) => <Chip key={k} label={t(`kinds.${k}`)} selected={kind === k} onPress={() => setKind(k)} />)}
        </ChipRow>
      </View>
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        <View style={{ flex: 1 }}>
          <TextField label={t('custom.year')} value={year} onChangeText={setYear} keyboardType="number-pad" maxLength={4} />
        </View>
        <View style={{ flex: 1 }}>
          <TextField label={t('custom.runtime')} value={runtime} onChangeText={setRuntime} keyboardType="number-pad" maxLength={4} />
        </View>
      </View>
      <TextField label={t('custom.overview')} value={overview} onChangeText={setOverview} multiline style={{ minHeight: 90, textAlignVertical: 'top' }} />
      <TextField label={t('custom.posterUrl')} value={poster} onChangeText={setPoster} autoCapitalize="none" keyboardType="url" placeholder="https://…" />
      {error ? <AppText style={{ color: colors.danger }}>{error}</AppText> : null}
      <Button title={t('common.save')} onPress={submit} loading={create.isPending} />
    </Screen>
  );
}
