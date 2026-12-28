import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useProviders } from '@/api/catalog';
import { AppText, Button, Chip, ChipRow, Screen, TextField } from '@/components/ui';
import { GENRE_GROUPS, ORIGINAL_LANGUAGES } from '@/constants/genres';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme';
import type { Kind, SearchFilters } from '@/types/catalog';

// Theatre/special/other only exist as personal entries; TMDB filters cannot select them.
const FILTER_KINDS: Kind[] = ['movie', 'series', 'miniseries', 'documentary'];

function toggle<T>(list: T[] | undefined, v: T): T[] {
  const l = list ?? [];
  return l.includes(v) ? l.filter((x) => x !== v) : [...l, v];
}

function parseYear(s: string): number | undefined {
  const n = Number(s);
  return Number.isInteger(n) && n >= 1870 && n <= 2100 ? n : undefined;
}

export default function SearchFiltersScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { spacing } = useTheme();
  const stored = useSettings((s) => s.filters);
  const setFilters = useSettings((s) => s.setFilters);
  const [f, setF] = useState<SearchFilters>(stored);
  const [yearFrom, setYearFrom] = useState(stored.yearFrom ? String(stored.yearFrom) : '');
  const [yearTo, setYearTo] = useState(stored.yearTo ? String(stored.yearTo) : '');
  const [runtime, setRuntime] = useState(stored.runtimeMax ? String(stored.runtimeMax) : '');
  const providers = useProviders();
  const isTr = i18n.language.startsWith('tr');
  const langName = (code: string) => {
    try {
      return new Intl.DisplayNames([i18n.language], { type: 'language' }).of(code) ?? code;
    } catch {
      return code;
    }
  };

  const groupSelected = (ids: number[]) => ids.every((id) => f.genreIds?.includes(id));
  const toggleGroup = (ids: number[]) => {
    const current = new Set(f.genreIds ?? []);
    if (groupSelected(ids)) ids.forEach((id) => current.delete(id));
    else ids.forEach((id) => current.add(id));
    setF({ ...f, genreIds: [...current] });
  };

  const apply = () => {
    const rt = Number(runtime);
    setFilters({
      ...f,
      yearFrom: parseYear(yearFrom),
      yearTo: parseYear(yearTo),
      runtimeMax: Number.isInteger(rt) && rt > 0 ? rt : undefined,
    });
    router.back();
  };

  const reset = () => {
    setFilters({});
    router.back();
  };

  return (
    <Screen>
      <Section title={t('search.kind')}>
        <ChipRow>
          {FILTER_KINDS.map((k) => (
            <Chip key={k} label={t(`kinds.${k}`)} selected={f.kinds?.includes(k)} onPress={() => setF({ ...f, kinds: toggle(f.kinds, k) })} />
          ))}
        </ChipRow>
      </Section>

      <Section title={t('search.genre')}>
        <ChipRow>
          {GENRE_GROUPS.map((g) => (
            <Chip key={g.key} label={isTr ? g.tr : g.en} selected={groupSelected(g.ids)} onPress={() => toggleGroup(g.ids)} />
          ))}
        </ChipRow>
      </Section>

      <Section title={t('search.years')}>
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <View style={{ flex: 1 }}>
            <TextField placeholder={t('search.from')} value={yearFrom} onChangeText={setYearFrom} keyboardType="number-pad" maxLength={4} />
          </View>
          <View style={{ flex: 1 }}>
            <TextField placeholder={t('search.to')} value={yearTo} onChangeText={setYearTo} keyboardType="number-pad" maxLength={4} />
          </View>
        </View>
      </Section>

      <Section title={t('search.language')}>
        <ChipRow>
          <Chip label={t('search.any')} selected={!f.language} onPress={() => setF({ ...f, language: undefined })} />
          {ORIGINAL_LANGUAGES.map((l) => (
            <Chip key={l} label={langName(l)} selected={f.language === l} onPress={() => setF({ ...f, language: f.language === l ? undefined : l })} />
          ))}
        </ChipRow>
      </Section>

      <AppText variant="caption">{t('search.filtersTextNote')}</AppText>

      <Section title={t('search.providers')}>
        <ChipRow>
          {(providers.data ?? []).map((p) => (
            <Chip
              key={p.id}
              label={p.name}
              selected={f.providerIds?.includes(p.id)}
              onPress={() => setF({ ...f, providerIds: toggle(f.providerIds, p.id) })}
            />
          ))}
        </ChipRow>
      </Section>

      <Section title={t('search.runtimeMax')}>
        <TextField value={runtime} onChangeText={setRuntime} keyboardType="number-pad" maxLength={3} placeholder="120" />
      </Section>

      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        <Button title={t('common.clear')} variant="secondary" onPress={reset} style={{ flex: 1 }} />
        <Button title={t('common.apply')} onPress={apply} style={{ flex: 1 }} />
      </View>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <AppText variant="label">{title}</AppText>
      {children}
    </View>
  );
}
