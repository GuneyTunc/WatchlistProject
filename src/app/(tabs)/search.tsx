import { Ionicons } from '@expo/vector-icons';
import { FlashList } from '@shopify/flash-list';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSearch } from '@/api/catalog';
import { TitleRow } from '@/components/Poster';
import { AppText, Button, Chip, ChipRow, EmptyState, ErrorState, SectionHeader } from '@/components/ui';
import { useDebounced } from '@/hooks/useDebounced';
import { imageUrl } from '@/lib/images';
import { activeFilterCount, useSettings } from '@/store/settings';
import { useTheme } from '@/theme';
import type { Person } from '@/types/catalog';

const MIN_QUERY_LENGTH = 2;

export default function SearchScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, spacing, radius } = useTheme();
  const [text, setText] = useState('');
  const query = useDebounced(text.trim());
  const filters = useSettings((s) => s.filters);
  const recent = useSettings((s) => s.recentSearches);
  const addRecent = useSettings((s) => s.addRecentSearch);
  const clearRecent = useSettings((s) => s.clearRecentSearches);
  const filterCount = activeFilterCount(filters);

  const active = query.length >= MIN_QUERY_LENGTH || filterCount > 0;
  const search = useSearch(query.length >= MIN_QUERY_LENGTH ? query : '', filters, active);
  const results = useMemo(() => search.data?.pages.flatMap((p) => p.results) ?? [], [search.data]);
  const people = search.data?.pages[0]?.people ?? [];

  // The search bar stays outside the lists so switching between them never unmounts the input.
  const searchBar = (
    <View style={{ padding: spacing.lg, paddingBottom: spacing.sm, gap: spacing.md, backgroundColor: colors.background }}>
      <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }}>
        <View
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.sm,
            backgroundColor: colors.surface,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: colors.border,
            paddingHorizontal: spacing.md,
          }}
        >
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={t('search.placeholder')}
            placeholderTextColor={colors.textMuted}
            style={{ flex: 1, color: colors.text, fontSize: 16, paddingVertical: 12 }}
            autoCorrect={false}
            returnKeyType="search"
            onSubmitEditing={() => addRecent(text)}
            accessibilityLabel={t('search.placeholder')}
            clearButtonMode="while-editing"
          />
          {text ? (
            <Pressable onPress={() => setText('')} accessibilityLabel={t('common.clear')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
        <Pressable
          onPress={() => router.push('/search-filters')}
          accessibilityRole="button"
          accessibilityLabel={`${t('search.filters')}${filterCount ? ` (${filterCount})` : ''}`}
          style={{
            padding: 12,
            borderRadius: radius.md,
            backgroundColor: filterCount ? colors.primary : colors.surface,
            borderWidth: 1,
            borderColor: filterCount ? colors.primary : colors.border,
          }}
        >
          <Ionicons name="options-outline" size={20} color={filterCount ? colors.primaryText : colors.text} />
        </Pressable>
      </View>
    </View>
  );

  const listHeader = (
    <View style={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, gap: spacing.md }}>
      {people.length ? <PeopleRow people={people} /> : null}
      {results.length ? <AppText variant="label">{t('search.titles')}</AppText> : null}
    </View>
  );

  if (!active) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        {searchBar}
        <ScrollView keyboardShouldPersistTaps="handled">
        <View style={{ paddingHorizontal: spacing.lg, gap: spacing.md }}>
          <AppText variant="muted">{t('search.hint')}</AppText>
          {recent.length ? (
            <>
              <SectionHeader title={t('search.recent')} action={t('common.clear')} onAction={clearRecent} />
              <ChipRow>
                {recent.map((r) => <Chip key={r} label={r} icon="time-outline" onPress={() => setText(r)} />)}
              </ChipRow>
            </>
          ) : null}
        </View>
        </ScrollView>
      </View>
    );
  }

  const notFound = (
    <View style={{ padding: spacing.lg, gap: spacing.md }}>
      {search.isFetchingNextPage ? <ActivityIndicator color={colors.primary} /> : null}
      {!search.isLoading ? (
        <Button
          variant="secondary"
          icon="add-circle-outline"
          title={t('search.notFoundCta')}
          onPress={() => router.push({ pathname: '/custom-title', params: { name: query } })}
        />
      ) : null}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {searchBar}
      <FlashList
        data={results}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={listHeader}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: spacing.lg }}>
            <TitleRow item={item} onPress={() => {
              addRecent(text);
              router.push({ pathname: '/title/[id]', params: { id: item.id } });
            }} />
          </View>
        )}
        ListEmptyComponent={
          search.isLoading ? (
            <ActivityIndicator color={colors.primary} style={{ marginTop: 32 }} />
          ) : search.isError ? (
            <ErrorState error={search.error} onRetry={() => search.refetch()} />
          ) : (
            <EmptyState icon="search-outline" message={t('search.noResults')} />
          )
        }
        ListFooterComponent={notFound}
        onEndReached={() => {
          if (search.hasNextPage && !search.isFetchingNextPage) search.fetchNextPage();
        }}
        onEndReachedThreshold={0.6}
      />
    </View>
  );
}

function PeopleRow({ people }: { people: Person[] }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, spacing } = useTheme();
  return (
    <View style={{ gap: spacing.sm }}>
      <AppText variant="label">{t('search.people')}</AppText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.md }}>
        {people.map((p) => {
          const uri = imageUrl(p.profile_path, 'w185');
          return (
            <Pressable
              key={p.id}
              onPress={() => router.push({ pathname: '/person/[id]', params: { id: String(p.id) } })}
              style={{ width: 84, alignItems: 'center', gap: 4 }}
              accessibilityRole="button"
              accessibilityLabel={p.name}
            >
              <View style={{ width: 64, height: 64, borderRadius: 32, overflow: 'hidden', backgroundColor: colors.surfaceAlt }}>
                {uri ? <Image source={{ uri }} style={{ width: 64, height: 64 }} contentFit="cover" /> : null}
              </View>
              <AppText variant="caption" numberOfLines={2} style={{ textAlign: 'center', color: colors.text }}>
                {p.name}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
