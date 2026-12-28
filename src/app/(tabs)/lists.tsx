import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { type ListSummary, useLists } from '@/api/library';
import { Poster } from '@/components/Poster';
import { AppText, Button, Card, EmptyState, ErrorState, LoadingView, Screen } from '@/components/ui';
import { useTheme } from '@/theme';

export default function ListsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const lists = useLists();

  if (lists.isLoading) return <LoadingView />;
  if (lists.isError) return <ErrorState error={lists.error} onRetry={() => lists.refetch()} />;

  const all = lists.data ?? [];
  const custom = all.filter((l) => !l.is_watchlist);
  const watchlist = all.find((l) => l.is_watchlist);

  return (
    <Screen>
      {watchlist ? <ListCard list={watchlist} onPress={() => router.push({ pathname: '/list/[id]', params: { id: watchlist.id } })} /> : null}
      <Button title={t('lists.new')} icon="add" variant="secondary" onPress={() => router.push('/list-edit')} />
      {custom.length ? (
        custom.map((l) => <ListCard key={l.id} list={l} onPress={() => router.push({ pathname: '/list/[id]', params: { id: l.id } })} />)
      ) : (
        <EmptyState icon="albums-outline" message={t('lists.noLists')} />
      )}
    </Screen>
  );
}

function ListCard({ list, onPress }: { list: ListSummary; onPress: () => void }) {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const name = list.is_watchlist ? t('lists.watchlist') : list.name;
  return (
    <Card onPress={onPress} accessibilityRole="button" accessibilityLabel={name}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <Ionicons name={list.is_watchlist ? 'bookmark' : list.is_public ? 'globe-outline' : 'lock-closed-outline'} size={16} color={colors.textMuted} />
        <AppText variant="title" style={{ flex: 1 }} numberOfLines={1}>{name}</AppText>
        <AppText variant="caption">{t('lists.items', { count: list.item_count })}</AppText>
      </View>
      {list.description ? <AppText variant="muted" numberOfLines={2}>{list.description}</AppText> : null}
      {list.covers.length ? (
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {list.covers.map((c) => <Poster key={c} path={c} width={56} />)}
        </View>
      ) : null}
    </Card>
  );
}
