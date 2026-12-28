import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Alert, Linking, Pressable, ScrollView, View } from 'react-native';
import { type TitleBundle, useRefreshTitle, useTitle } from '@/api/catalog';
import {
  useDiaryForTitle,
  useProgress,
  useSetStatus,
  useToggleListItem,
  useUserTitle,
  useWatchlist,
} from '@/api/library';
import { Poster } from '@/components/Poster';
import { RatingStars } from '@/components/RatingStars';
import { useTitleName } from '@/components/TitleName';
import { AppText, Button, Card, Chip, ChipRow, ErrorState, LoadingView, ProgressBar, Screen, SectionHeader } from '@/components/ui';
import { genreNames } from '@/constants/genres';
import { imageUrl } from '@/lib/images';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme';
import { type ProviderRef, SERIES_KINDS, type TitleDetail, type WatchStatus } from '@/types/catalog';

const STATUSES: WatchStatus[] = ['watching', 'completed', 'paused', 'dropped'];

export default function TitleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useTitle(id);

  if (q.isLoading) return <LoadingView />;
  if (q.isError || !q.data) return <Screen><ErrorState error={q.error} onRetry={() => q.refetch()} /></Screen>;

  return <TitleContent bundle={q.data} />;
}

function TitleContent({ bundle }: { bundle: TitleBundle }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { colors, spacing } = useTheme();
  const { title, seasons, stats } = bundle;
  const name = useTitleName(title);
  const userTitle = useUserTitle(title.id);
  const diary = useDiaryForTitle(title.id);
  const watchlist = useWatchlist();
  const toggleList = useToggleListItem();
  const setStatus = useSetStatus(title.id);
  const refresh = useRefreshTitle(title.id);
  const isSeries = SERIES_KINDS.includes(title.kind) || title.tmdb_type === 'tv';
  const progress = useProgress(title.id);
  const inWatchlist = watchlist.data?.titleIds.includes(title.id) ?? false;
  const backdrop = imageUrl(title.backdrop_path, 'w780');
  const genres = genreNames(title.genre_ids, i18n.language);
  const totalEpisodes = seasons.filter((s) => s.season_number > 0).reduce((n, s) => n + s.episode_count, 0);

  const meta = [
    t(`kinds.${title.kind}`),
    title.year,
    title.runtime ? t('common.minutes', { count: title.runtime }) : null,
    title.number_of_seasons ? `${title.number_of_seasons} ${t('title.seasons').toLowerCase()}` : null,
  ].filter(Boolean).join(' · ');

  const deleteCustom = () =>
    Alert.alert(t('common.delete'), title.title, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          await supabase.from('titles').delete().eq('id', title.id);
          router.back();
        },
      },
    ]);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentInsetAdjustmentBehavior="automatic">
      <Stack.Screen options={{ title: name }} />
      {backdrop ? <Image source={{ uri: backdrop }} style={{ width: '100%', aspectRatio: 16 / 9 }} contentFit="cover" /> : null}

      <View style={{ padding: spacing.lg, gap: spacing.lg }}>
        <View style={{ flexDirection: 'row', gap: spacing.lg }}>
          <Poster path={title.poster_path} width={110} title={name} />
          <View style={{ flex: 1, gap: 4 }}>
            <AppText variant="heading" style={{ fontSize: 24 }}>{name}</AppText>
            {title.original_title && title.original_title !== name ? (
              <AppText variant="muted">{title.original_title}</AppText>
            ) : null}
            <AppText variant="muted">{meta}</AppText>
            {genres.length ? <AppText variant="caption">{genres.join(', ')}</AppText> : null}
            {title.source === 'custom' ? <AppText variant="caption">{t('title.personal')}</AppText> : null}
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Button
            title={t('title.log')}
            icon="create-outline"
            style={{ flex: 1 }}
            onPress={() => router.push({ pathname: '/log/[titleId]', params: { titleId: title.id } })}
          />
          <Button
            title={inWatchlist ? t('title.inWatchlist') : t('title.addWatchlist')}
            icon={inWatchlist ? 'bookmark' : 'bookmark-outline'}
            variant="secondary"
            style={{ flex: 1 }}
            loading={toggleList.isPending}
            disabled={!watchlist.data}
            onPress={() =>
              watchlist.data &&
              toggleList.mutate({ listId: watchlist.data.listId, titleId: title.id, present: inWatchlist })
            }
          />
        </View>
        <Button
          title={t('title.addToList')}
          icon="add"
          variant="ghost"
          onPress={() => router.push({ pathname: '/add-to-list/[titleId]', params: { titleId: title.id } })}
        />

        <Ratings title={title} appAvg={stats?.avg_rating ?? null} appCount={stats?.rating_count ?? 0} t={t} />

        <View style={{ gap: spacing.sm }}>
          <AppText variant="label">{t('title.setStatus')}</AppText>
          <ChipRow>
            {STATUSES.map((s) => (
              <Chip
                key={s}
                label={t(`status.${s}`)}
                selected={userTitle.data?.status === s}
                onPress={() => setStatus.mutate(userTitle.data?.status === s ? null : s)}
              />
            ))}
          </ChipRow>
        </View>

        {userTitle.data?.status === 'completed' && !userTitle.data.rating ? (
          <Card
            // Rate the entry made when marking it watched, rather than adding a second one.
            onPress={() => router.push({ pathname: '/log/[titleId]', params: { titleId: title.id, entryId: diary.data?.[0]?.id } })}
            accessibilityRole="button"
            accessibilityLabel={t('title.ratePrompt')}
            style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}
          >
            <Ionicons name="star-outline" size={22} color={colors.accent} />
            <AppText variant="label" style={{ flex: 1 }}>{t('title.ratePrompt')}</AppText>
            <AppText variant="muted">›</AppText>
          </Card>
        ) : null}

        {userTitle.data?.rating || diary.data?.length ? (
          <Card>
            {userTitle.data?.rating ? (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <AppText variant="label">{t('title.yourRating')}</AppText>
                <RatingStars value={userTitle.data.rating} size={18} />
              </View>
            ) : null}
            {diary.data?.length ? <AppText variant="label">{t('title.yourLogs')}</AppText> : null}
            {diary.data?.map((d) => (
              <Pressable
                key={d.id}
                onPress={() => router.push({ pathname: '/log/[titleId]', params: { titleId: title.id, entryId: d.id } })}
                style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}
                accessibilityRole="button"
              >
                <AppText variant="muted">
                  {new Date(d.watched_on).toLocaleDateString(i18n.language)}
                  {d.is_rewatch ? ` · ${t('diary.rewatch')}` : ''}
                </AppText>
                {d.rating ? <RatingStars value={d.rating} size={14} /> : null}
              </Pressable>
            ))}
          </Card>
        ) : null}

        {title.overview ? (
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t('title.overview')} />
            <AppText style={{ lineHeight: 22 }}>{title.overview}</AppText>
          </View>
        ) : null}

        {isSeries && seasons.length ? (
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t('title.seasons')} />
            {totalEpisodes ? (
              <>
                <AppText variant="caption">
                  {t('title.progress', { watched: progress.data?.length ?? 0, total: totalEpisodes })}
                </AppText>
                <ProgressBar value={(progress.data?.length ?? 0) / totalEpisodes} />
              </>
            ) : null}
            {seasons.map((s) => (
              <Card
                key={s.season_number}
                onPress={() =>
                  router.push({ pathname: '/title/[id]/season/[n]', params: { id: title.id, n: String(s.season_number) } })
                }
                style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: spacing.md }}
              >
                <View>
                  <AppText variant="label">
                    {s.season_number === 0 ? t('title.specials') : s.name || t('title.season', { number: s.season_number })}
                  </AppText>
                  <AppText variant="caption">
                    {t('title.episodes', { count: s.episode_count })}
                    {s.air_date ? ` · ${s.air_date.slice(0, 4)}` : ''}
                  </AppText>
                </View>
                <AppText variant="muted">›</AppText>
              </Card>
            ))}
          </View>
        ) : null}

        {title.source === 'tmdb' ? <Providers title={title} t={t} /> : null}

        {title.credits?.cast.length ? (
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t('title.cast')} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.md }}>
              {title.credits.cast.map((c) => (
                <Pressable
                  key={`${c.id}-${c.character}`}
                  onPress={() => router.push({ pathname: '/person/[id]', params: { id: String(c.id) } })}
                  style={{ width: 90, gap: 4 }}
                  accessibilityRole="button"
                  accessibilityLabel={`${c.name}${c.character ? `, ${c.character}` : ''}`}
                >
                  <Poster path={c.profile_path} width={90} />
                  <AppText variant="caption" numberOfLines={1} style={{ color: colors.text }}>{c.name}</AppText>
                  {c.character ? <AppText variant="caption" numberOfLines={1}>{c.character}</AppText> : null}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {title.credits?.crew.length ? (
          <View style={{ gap: spacing.xs }}>
            <SectionHeader title={t('title.crew')} />
            {title.credits.crew.map((c) => (
              <Pressable
                key={`${c.id}-${c.job}`}
                onPress={() => router.push({ pathname: '/person/[id]', params: { id: String(c.id) } })}
                accessibilityRole="button"
              >
                <AppText variant="muted">
                  <AppText variant="label">{c.name}</AppText> · {c.job}
                </AppText>
              </Pressable>
            ))}
          </View>
        ) : null}

        {title.source === 'tmdb' ? (
          <Button title={t('title.refresh')} variant="ghost" icon="refresh" loading={refresh.isPending} onPress={() => refresh.mutate()} />
        ) : (
          <Button title={t('common.delete')} variant="ghost" icon="trash-outline" onPress={deleteCustom} />
        )}
      </View>
    </ScrollView>
  );
}

function Ratings({ title, appAvg, appCount, t }: {
  title: TitleDetail;
  appAvg: number | null;
  appCount: number;
  t: ReturnType<typeof useTranslation>['t'];
}) {
  const { colors, spacing, radius } = useTheme();
  const items = [
    title.imdb_rating ? { label: 'IMDb', value: `${title.imdb_rating}/10`, color: '#F5C518' } : null,
    title.tmdb_rating ? { label: 'TMDB', value: `${title.tmdb_rating}/10`, color: '#01B4E4' } : null,
    appAvg ? { label: t('title.appRating'), value: `${Number(appAvg).toFixed(1)}/5`, sub: t('title.ratingsCount', { count: appCount }), color: colors.primary } : null,
  ].filter((x): x is { label: string; value: string; color: string; sub?: string } => Boolean(x));
  if (!items.length) return null;
  return (
    <View style={{ flexDirection: 'row', gap: spacing.sm }}>
      {items.map((i) => (
        <View
          key={i.label}
          style={{ flex: 1, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface, borderLeftWidth: 3, borderLeftColor: i.color }}
        >
          <AppText variant="caption">{i.label}</AppText>
          <AppText variant="title">{i.value}</AppText>
          {i.sub ? <AppText variant="caption">{i.sub}</AppText> : null}
        </View>
      ))}
    </View>
  );
}

function Providers({ title, t }: { title: TitleDetail; t: ReturnType<typeof useTranslation>['t'] }) {
  const { spacing, radius } = useTheme();
  const p = title.providers;
  const groups: [string, ProviderRef[]][] = p
    ? ([['title.stream', p.flatrate], ['title.rent', p.rent], ['title.buy', p.buy]] as [string, ProviderRef[]][]).filter(([, l]) => l?.length)
    : [];
  return (
    <View style={{ gap: spacing.sm }}>
      <SectionHeader title={t('title.whereToWatch')} />
      {!groups.length ? <AppText variant="muted">{t('title.noProviders')}</AppText> : null}
      {groups.map(([label, list]) => (
        <View key={label} style={{ gap: 6 }}>
          <AppText variant="caption">{t(label)}</AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {list.map((prov) => {
              const uri = imageUrl(prov.logo_path, 'w92');
              return (
                <Pressable
                  key={prov.id}
                  onPress={() => p?.link && Linking.openURL(p.link)}
                  accessibilityRole="link"
                  accessibilityLabel={prov.name}
                >
                  {uri ? (
                    <Image source={{ uri }} style={{ width: 44, height: 44, borderRadius: radius.sm }} />
                  ) : (
                    <AppText>{prov.name}</AppText>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}
