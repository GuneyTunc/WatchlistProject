import { Ionicons } from '@expo/vector-icons';
import { FlashList } from '@shopify/flash-list';
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useSearch } from '@/api/catalog';
import { useDiary, useList, useToggleListItem } from '@/api/library';
import { TitleRow } from '@/components/Poster';
import { EmptyState, ErrorState, LoadingView, Segmented, TextField } from '@/components/ui';
import { useDebounced } from '@/hooks/useDebounced';
import { useTheme } from '@/theme';
import type { TitleCard } from '@/types/catalog';

const MIN_QUERY_LENGTH = 2;

/** Adds titles to a list, picked from the user's diary or from catalog search. */
export default function ListAddScreen() {
  const { listId } = useLocalSearchParams<{ listId: string }>();
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const [tab, setTab] = useState<'diary' | 'search'>('diary');
  const [text, setText] = useState('');
  const query = useDebounced(text.trim());

  const list = useList(listId);
  const toggle = useToggleListItem();
  const diary = useDiary();
  const search = useSearch(query, {}, tab === 'search' && query.length >= MIN_QUERY_LENGTH);

  const inList = useMemo(() => new Set(list.data?.items.map((i) => i.title_id)), [list.data]);
  const diaryTitles = useMemo(() => {
    const byId = new Map<string, TitleCard>();
    for (const e of diary.data?.pages.flat() ?? []) if (!byId.has(e.title_id)) byId.set(e.title_id, e.title);
    return [...byId.values()];
  }, [diary.data]);
  const searchTitles = useMemo(() => search.data?.pages.flatMap((p) => p.results) ?? [], [search.data]);

  if (list.isLoading) return <LoadingView />;
  if (list.isError) return <ErrorState error={list.error} onRetry={() => list.refetch()} />;

  const data = tab === 'diary' ? diaryTitles : searchTitles;
  const loading = tab === 'diary' ? diary.isLoading : search.isFetching && !searchTitles.length;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ padding: spacing.lg, paddingBottom: 0, gap: spacing.md }}>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'diary', label: t('lists.fromDiary') },
            { value: 'search', label: t('lists.fromSearch') },
          ]}
        />
        {tab === 'search' ? (
          <TextField value={text} onChangeText={setText} placeholder={t('search.placeholder')} autoCorrect={false} />
        ) : null}
      </View>
      {loading ? (
        <LoadingView />
      ) : (
        <FlashList
          data={data}
          extraData={inList}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ padding: spacing.lg }}
          ListEmptyComponent={tab === 'diary' ? <EmptyState message={t('lists.diaryEmpty')} /> : null}
          renderItem={({ item }) => {
            const present = inList.has(item.id);
            return (
              <TitleRow
                item={item}
                onPress={() => toggle.mutate({ listId, titleId: item.id, present })}
                right={
                  <Ionicons
                    name={present ? 'checkmark-circle' : 'add-circle-outline'}
                    size={26}
                    color={present ? colors.success : colors.textMuted}
                    accessibilityLabel={present ? t('lists.inList') : t('lists.addTitles')}
                  />
                }
              />
            );
          }}
        />
      )}
    </View>
  );
}
