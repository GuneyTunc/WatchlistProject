import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { type DiaryWithTitle, useDiary } from '@/api/library';
import { Poster } from '@/components/Poster';
import { RatingStars } from '@/components/RatingStars';
import { ReviewText } from '@/components/ReviewText';
import { TitleName } from '@/components/TitleName';
import { AppText, EmptyState, ErrorState, LoadingView } from '@/components/ui';
import { useTheme } from '@/theme';

type Row = { type: 'month'; key: string; label: string } | { type: 'entry'; key: string; entry: DiaryWithTitle };

export default function DiaryScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { colors, spacing } = useTheme();
  const diary = useDiary();

  // Group entries under month headers ("Ekim 2026").
  const rows = useMemo(() => {
    const out: Row[] = [];
    let month = '';
    for (const entry of diary.data?.pages.flat() ?? []) {
      const m = entry.watched_on.slice(0, 7);
      if (m !== month) {
        month = m;
        const label = new Date(`${m}-01T00:00:00`).toLocaleDateString(i18n.language, { month: 'long', year: 'numeric' });
        out.push({ type: 'month', key: `m-${m}`, label });
      }
      out.push({ type: 'entry', key: entry.id, entry });
    }
    return out;
  }, [diary.data, i18n.language]);

  if (diary.isLoading) return <LoadingView />;
  if (diary.isError) return <ErrorState error={diary.error} onRetry={() => diary.refetch()} />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <FlashList
        data={rows}
        keyExtractor={(r) => r.key}
        getItemType={(r) => r.type}
        contentContainerStyle={{ padding: spacing.lg }}
        onRefresh={() => diary.refetch()}
        refreshing={diary.isRefetching}
        ListEmptyComponent={<EmptyState icon="book-outline" message={t('diary.empty')} />}
        onEndReached={() => diary.hasNextPage && !diary.isFetchingNextPage && diary.fetchNextPage()}
        ListFooterComponent={diary.isFetchingNextPage ? <ActivityIndicator color={colors.primary} /> : null}
        renderItem={({ item }) => {
          if (item.type === 'month') {
            return (
              <AppText variant="title" style={{ marginTop: spacing.md, marginBottom: spacing.sm, textTransform: 'capitalize' }}>
                {item.label}
              </AppText>
            );
          }
          const e = item.entry;
          return (
            <Pressable
              onPress={() => router.push({ pathname: '/title/[id]', params: { id: e.title_id } })}
              onLongPress={() => router.push({ pathname: '/log/[titleId]', params: { titleId: e.title_id, entryId: e.id } })}
              accessibilityRole="button"
              accessibilityLabel={`${e.title.title}, ${e.watched_on}`}
              style={{ flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.sm, alignItems: 'center' }}
            >
              <View style={{ width: 34, alignItems: 'center' }}>
                <AppText variant="title">{Number(e.watched_on.slice(8, 10))}</AppText>
              </View>
              <Poster path={e.title.poster_path} width={44} title={e.title.title} />
              <View style={{ flex: 1, gap: 2 }}>
                <TitleName item={e.title} variant="label" numberOfLines={1} />
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                  {e.rating ? <RatingStars value={e.rating} size={13} /> : null}
                  {e.is_rewatch ? <AppText variant="caption">↻ {t('diary.rewatch')}</AppText> : null}
                </View>
                {e.review ? <ReviewText key={e.id} review={e.review} spoiler={e.contains_spoilers} /> : null}
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}
