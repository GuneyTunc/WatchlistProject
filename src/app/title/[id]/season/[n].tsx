import { Ionicons } from '@expo/vector-icons';
import { FlashList } from '@shopify/flash-list';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { useEpisodes, useTitle } from '@/api/catalog';
import { useProgress, useSetSeasonWatched, useToggleEpisode } from '@/api/library';
import { AppText, Button, EmptyState, ErrorState, LoadingView, ProgressBar } from '@/components/ui';
import { useTheme } from '@/theme';
import type { Episode } from '@/types/catalog';

function isAired(e: Episode): boolean {
  return !e.air_date || e.air_date <= new Date().toISOString().slice(0, 10);
}

export default function SeasonScreen() {
  const { id, n } = useLocalSearchParams<{ id: string; n: string }>();
  const season = Number(n);
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { colors, spacing } = useTheme();
  const episodes = useEpisodes(id, season);
  const progress = useProgress(id);
  const toggle = useToggleEpisode(id);
  const setSeason = useSetSeasonWatched(id);
  const seasons = useTitle(id).data?.seasons;

  if (episodes.isLoading) return <LoadingView />;
  if (episodes.isError) return <ErrorState error={episodes.error} onRetry={() => episodes.refetch()} />;

  const list = episodes.data ?? [];
  const watched = new Set(progress.data ?? []);
  const aired = list.filter(isAired);
  const watchedCount = list.filter((e) => watched.has(e.id)).length;
  const allWatched = aired.length > 0 && aired.every((e) => watched.has(e.id));
  // Seasons in order (specials first); replace keeps the back button returning to the title page.
  const numbers = (seasons ?? []).map((s) => s.season_number).sort((a, b) => a - b);
  const at = numbers.indexOf(season);
  const prev = at > 0 ? numbers[at - 1] : undefined;
  const next = at >= 0 && at < numbers.length - 1 ? numbers[at + 1] : undefined;
  const goTo = (n: number) => router.replace({ pathname: '/title/[id]/season/[n]', params: { id, n: String(n) } });
  const title = season === 0 ? t('title.specials') : t('title.season', { number: season });

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ title }} />
      <FlashList
        data={list}
        keyExtractor={(e) => e.id}
        contentContainerStyle={{ padding: spacing.lg }}
        ListHeaderComponent={
          <View style={{ gap: spacing.sm, marginBottom: spacing.md }}>
            {prev !== undefined || next !== undefined ? (
              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                <Button
                  title={t('title.prevSeason')}
                  icon="chevron-back"
                  variant="secondary"
                  style={{ flex: 1 }}
                  disabled={prev === undefined}
                  onPress={() => prev !== undefined && goTo(prev)}
                />
                <Button
                  title={t('title.nextSeason')}
                  icon="chevron-forward"
                  variant="secondary"
                  style={{ flex: 1 }}
                  disabled={next === undefined}
                  onPress={() => next !== undefined && goTo(next)}
                />
              </View>
            ) : null}
            <AppText variant="caption">{t('title.progress', { watched: watchedCount, total: list.length })}</AppText>
            <ProgressBar value={list.length ? watchedCount / list.length : 0} />
            <Button
              title={allWatched ? t('title.unmarkSeason') : t('title.markSeason')}
              icon={allWatched ? 'close-circle-outline' : 'checkmark-done'}
              variant="secondary"
              loading={setSeason.isPending}
              onPress={() => setSeason.mutate({ season, watched: !allWatched })}
            />
          </View>
        }
        ListEmptyComponent={<EmptyState message={t('common.error')} />}
        renderItem={({ item }) => {
          const done = watched.has(item.id);
          const canMark = isAired(item);
          return (
            <Pressable
              disabled={!canMark}
              onPress={() => toggle.mutate({ episodeId: item.id, watched: done })}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: done, disabled: !canMark }}
              accessibilityLabel={`${item.episode_number}. ${item.name ?? ''}`}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.md,
                paddingVertical: spacing.md,
                borderBottomWidth: 1,
                borderBottomColor: colors.border,
                opacity: canMark ? 1 : 0.5,
              }}
            >
              <Ionicons
                name={done ? 'checkmark-circle' : 'ellipse-outline'}
                size={28}
                color={done ? colors.success : colors.textMuted}
              />
              <View style={{ flex: 1 }}>
                <AppText variant="label" numberOfLines={2}>
                  {item.episode_number}. {item.name}
                </AppText>
                <AppText variant="caption">
                  {item.air_date ? new Date(item.air_date).toLocaleDateString(i18n.language) : ''}
                  {item.runtime ? ` · ${t('common.minutes', { count: item.runtime })}` : ''}
                  {!canMark ? ` · ${t('title.notAired')}` : ''}
                </AppText>
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}
