import { FlashList } from '@shopify/flash-list';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { usePerson } from '@/api/catalog';
import { Poster, TitleRow } from '@/components/Poster';
import { AppText, ErrorState, LoadingView } from '@/components/ui';
import { useTheme } from '@/theme';

const BIO_LINES = 5;

export default function PersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, spacing } = useTheme();
  const { t } = useTranslation();
  const q = usePerson(Number(id));
  const [bioOpen, setBioOpen] = useState(false);

  if (q.isLoading) return <LoadingView />;
  if (q.isError || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const { person, results } = q.data;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ title: person.name }} />
      <FlashList
        data={results}
        keyExtractor={(r) => r.id}
        contentContainerStyle={{ padding: spacing.lg }}
        ListHeaderComponent={
          <View style={{ gap: spacing.md, marginBottom: spacing.lg }}>
            <View style={{ flexDirection: 'row', gap: spacing.lg, alignItems: 'center' }}>
              <Poster path={person.profile_path} width={90} title={person.name} />
              <View style={{ flex: 1 }}>
                <AppText variant="heading" style={{ fontSize: 24 }}>{person.name}</AppText>
                {person.known_for_department ? <AppText variant="muted">{person.known_for_department}</AppText> : null}
              </View>
            </View>
            {person.biography ? (
              <Pressable onPress={() => setBioOpen((v) => !v)} accessibilityRole="button">
                <AppText numberOfLines={bioOpen ? undefined : BIO_LINES} style={{ lineHeight: 21 }}>{person.biography}</AppText>
              </Pressable>
            ) : null}
            <AppText variant="title">{t('search.titles')}</AppText>
          </View>
        }
        renderItem={({ item }) => <TitleRow item={item} />}
      />
    </View>
  );
}
