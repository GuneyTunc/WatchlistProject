import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { RefreshControl, View } from 'react-native';
import { useProfile, useStats } from '@/api/library';
import { AppText, Button, Card, ErrorState, Screen, SectionHeader } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme';

const RATING_STEPS = ['0.5', '1.0', '1.5', '2.0', '2.5', '3.0', '3.5', '4.0', '4.5', '5.0'];

export default function ProfileScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, spacing } = useTheme();
  const profile = useProfile();
  const stats = useStats();
  const s = stats.data;

  return (
    <Screen
      refreshControl={<RefreshControl refreshing={stats.isRefetching} onRefresh={() => { stats.refetch(); profile.refetch(); }} />}
    >
      <View style={{ gap: 2 }}>
        <AppText variant="heading">{profile.data?.display_name || profile.data?.username || ' '}</AppText>
        {profile.data ? <AppText variant="muted">@{profile.data.username}</AppText> : null}
      </View>

      {stats.isError ? <ErrorState error={stats.error} onRetry={() => stats.refetch()} /> : null}
      {s ? (
        <>
          <SectionHeader title={t('profile.stats')} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            <Stat label={t('profile.titlesLogged')} value={s.titles_logged} />
            <Stat label={t('profile.diaryCount')} value={s.diary_count} />
            <Stat label={t('profile.episodes')} value={s.episodes_watched} />
            <Stat label={t('profile.hours')} value={Math.round(s.minutes_watched / 60)} />
          </View>

          <Card>
            <AppText variant="label">{t('profile.ratings')}</AppText>
            <BarChart
              data={RATING_STEPS.map((k) => ({ label: k.replace('.0', ''), value: s.ratings[k] ?? s.ratings[String(Number(k))] ?? 0 }))}
              color={colors.accent}
            />
          </Card>

          {Object.keys(s.by_year).length ? (
            <Card>
              <AppText variant="label">{t('profile.byYear')}</AppText>
              <BarChart
                data={Object.entries(s.by_year).sort(([a], [b]) => a.localeCompare(b)).map(([label, value]) => ({ label, value }))}
                color={colors.primary}
              />
            </Card>
          ) : null}

          {Object.keys(s.by_kind).length ? (
            <Card>
              <AppText variant="label">{t('profile.byKind')}</AppText>
              {Object.entries(s.by_kind).sort((a, b) => b[1] - a[1]).map(([k, n]) => (
                <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <AppText variant="muted">{t(`kinds.${k}`)}</AppText>
                  <AppText variant="label">{n}</AppText>
                </View>
              ))}
            </Card>
          ) : null}
        </>
      ) : null}

      <Button title={t('profile.settings')} icon="settings-outline" variant="secondary" onPress={() => router.push('/settings')} />
      <Button title={t('auth.signOut')} icon="log-out-outline" variant="ghost" onPress={() => supabase.auth.signOut()} />
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  const { colors, spacing, radius } = useTheme();
  return (
    <View style={{ flexGrow: 1, flexBasis: '45%', padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface }}>
      <AppText variant="heading">{value.toLocaleString()}</AppText>
      <AppText variant="caption">{label}</AppText>
    </View>
  );
}

const CHART_HEIGHT = 90;

/** Minimal dependency-free bar chart; counts are drawn above each bar. */
function BarChart({ data, color }: { data: { label: string; value: number }[]; color: string }) {
  const { colors } = useTheme();
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <View
      style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: CHART_HEIGHT + 34 }}
      accessible
      accessibilityLabel={data.map((d) => `${d.label}: ${d.value}`).join(', ')}
    >
      {data.map((d) => (
        <View key={d.label} style={{ flex: 1, alignItems: 'center', gap: 2 }}>
          <AppText variant="caption" style={{ fontSize: 10 }}>{d.value || ''}</AppText>
          <View
            style={{
              width: '100%',
              height: Math.max(2, (d.value / max) * CHART_HEIGHT),
              backgroundColor: d.value ? color : colors.surfaceAlt,
              borderTopLeftRadius: 3,
              borderTopRightRadius: 3,
            }}
          />
          <AppText variant="caption" style={{ fontSize: 10 }} numberOfLines={1}>{d.label}</AppText>
        </View>
      ))}
    </View>
  );
}
