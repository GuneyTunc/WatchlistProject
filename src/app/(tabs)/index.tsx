import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useTrending } from '@/api/catalog';
import { useContinueWatching, useDiary, useWatchlist } from '@/api/library';
import { Poster, PosterCard } from '@/components/Poster';
import { TitleName } from '@/components/TitleName';
import { AppText, Card, ErrorState, ProgressBar, Screen, SectionHeader } from '@/components/ui';
import { useTheme } from '@/theme';
import type { Kind, TitleCard } from '@/types/catalog';

const RECENT_DIARY = 10;
const TRENDING_GROUPS: { key: string; kinds: Kind[] }[] = [
  { key: 'movie', kinds: ['movie'] },
  { key: 'series', kinds: ['series', 'miniseries'] },
  { key: 'documentary', kinds: ['documentary'] },
];

export default function HomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { spacing } = useTheme();
  const cont = useContinueWatching();
  const trending = useTrending();
  const watchlist = useWatchlist();
  const diary = useDiary();
  const recent = (diary.data?.pages[0] ?? []).slice(0, RECENT_DIARY);

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={cont.isRefetching || trending.isRefetching}
          onRefresh={() => {
            cont.refetch();
            trending.refetch();
            watchlist.refetch();
            diary.refetch();
          }}
        />
      }
    >
      {cont.data?.length ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t('home.continue')} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.md }}>
            {cont.data.map((c) => (
              <Card
                key={c.title.id}
                style={{ width: 260, flexDirection: 'row', gap: spacing.md, padding: spacing.md }}
                onPress={() =>
                  router.push(
                    c.season_number != null
                      ? { pathname: '/title/[id]/season/[n]', params: { id: c.title.id, n: String(c.season_number) } }
                      : { pathname: '/title/[id]', params: { id: c.title.id } },
                  )
                }
              >
                <Poster path={c.title.poster_path} width={56} title={c.title.title} />
                <View style={{ flex: 1, gap: 4, justifyContent: 'center' }}>
                  <TitleName item={c.title} variant="label" numberOfLines={1} />
                  <AppText variant="caption" numberOfLines={1}>
                    {c.episode_id
                      ? `${t('home.nextEpisode', { season: c.season_number, episode: c.episode_number })} · ${c.episode_name ?? ''}`
                      : t('home.allCaughtUp')}
                  </AppText>
                  <ProgressBar value={c.total_count ? c.watched_count / c.total_count : 0} />
                </View>
              </Card>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {watchlist.data?.items.length ? (
        <Carousel
          title={t('home.watchlist')}
          items={watchlist.data.items}
          action={t('tabs.lists')}
          onAction={() => router.push({ pathname: '/list/[id]', params: { id: watchlist.data!.listId } })}
        />
      ) : null}

      {recent.length ? (
        <Carousel title={t('home.recent')} items={recent.map((d) => d.title)} keyPrefix="d" />
      ) : null}

      {trending.isError ? (
        <ErrorState error={trending.error} onRetry={() => trending.refetch()} />
      ) : (
        TRENDING_GROUPS.map((g) => {
          const items = (trending.data?.results ?? []).filter((r) => g.kinds.includes(r.kind));
          return items.length ? <Carousel key={g.key} title={t(`home.trending_${g.key}`)} items={items} keyPrefix={g.key} /> : null;
        })
      )}
    </Screen>
  );
}

function Carousel({ title, items, action, onAction, keyPrefix = '' }: {
  title: string;
  items: TitleCard[];
  action?: string;
  onAction?: () => void;
  keyPrefix?: string;
}) {
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing.sm }}>
      <SectionHeader title={title} action={action} onAction={onAction} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.md }}>
        {items.map((item, i) => (
          <PosterCard key={`${keyPrefix}${item.id}-${i}`} item={item} subtitle={item.year ? String(item.year) : undefined} />
        ))}
      </ScrollView>
    </View>
  );
}
