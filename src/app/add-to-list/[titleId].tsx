import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { useLists, useListsContaining, useToggleListItem } from '@/api/library';
import { AppText, Button, ErrorState, LoadingView, Screen } from '@/components/ui';
import { useTheme } from '@/theme';

export default function AddToListScreen() {
  const { titleId, created } = useLocalSearchParams<{ titleId: string; created?: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, spacing } = useTheme();
  const lists = useLists();
  const containing = useListsContaining(titleId);
  const toggle = useToggleListItem();
  const addedCreated = useRef(false);

  // Coming back from "new list": add the title to the list that was just created.
  useEffect(() => {
    if (created && containing.data && !addedCreated.current) {
      addedCreated.current = true;
      if (!containing.data.includes(created)) toggle.mutate({ listId: created, titleId, present: false });
    }
  }, [created, containing.data, titleId, toggle]);

  if (lists.isLoading || containing.isLoading) return <LoadingView />;
  if (lists.isError) return <ErrorState error={lists.error} onRetry={() => lists.refetch()} />;

  return (
    <Screen>
      {(lists.data ?? []).map((l) => {
        const present = containing.data?.includes(l.id) ?? false;
        const name = l.is_watchlist ? t('lists.watchlist') : l.name;
        return (
          <Pressable
            key={l.id}
            onPress={() => toggle.mutate({ listId: l.id, titleId, present })}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: present }}
            accessibilityLabel={name}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.md,
              paddingVertical: spacing.md,
              borderBottomWidth: 1,
              borderBottomColor: colors.border,
            }}
          >
            <Ionicons name={present ? 'checkbox' : 'square-outline'} size={24} color={present ? colors.primary : colors.textMuted} />
            <View style={{ flex: 1 }}>
              <AppText variant="label">{name}</AppText>
              <AppText variant="caption">{t('lists.items', { count: l.item_count })}</AppText>
            </View>
          </Pressable>
        );
      })}
      <Button
        title={t('lists.new')}
        icon="add"
        variant="secondary"
        onPress={() => router.push({ pathname: '/list-edit', params: { addTitleId: titleId } })}
      />
      <Button title={t('common.done')} onPress={() => router.back()} />
    </Screen>
  );
}
