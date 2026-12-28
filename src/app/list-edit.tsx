import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useList, useSaveList } from '@/api/library';
import { AppText, Button, LoadingView, Screen, TextField, ToggleRow } from '@/components/ui';
import { useTheme } from '@/theme';
import type { List } from '@/types/catalog';

/** Creates a list, or edits one when `id` is given. Optional `addTitleId` adds a title right after creation. */
export default function ListEditScreen() {
  const { id, addTitleId } = useLocalSearchParams<{ id?: string; addTitleId?: string }>();
  const existing = useList(id ?? '');
  if (id && existing.isLoading) return <LoadingView />;
  return <ListForm id={id} addTitleId={addTitleId} initial={id ? existing.data?.list : undefined} />;
}

function ListForm({ id, addTitleId, initial }: { id?: string; addTitleId?: string; initial?: List }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const save = useSaveList();
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [isPublic, setIsPublic] = useState(initial?.is_public ?? false);
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    if (!name.trim()) return setError(t('lists.name'));
    save.mutate(
      { id, name: name.trim(), description: description.trim() || null, is_public: isPublic },
      {
        onSuccess: (listId) => {
          if (addTitleId) router.replace({ pathname: '/add-to-list/[titleId]', params: { titleId: addTitleId, created: listId } });
          else router.back();
        },
        onError: (e) => setError(e.message),
      },
    );
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: id ? t('common.edit') : t('lists.new') }} />
      <TextField label={t('lists.name')} value={name} onChangeText={setName} maxLength={100} autoFocus={!id} />
      <TextField label={t('lists.description')} value={description} onChangeText={setDescription} multiline maxLength={1000} />
      <ToggleRow label={t('lists.public')} value={isPublic} onChange={setIsPublic} />
      {error ? <AppText style={{ color: colors.danger }}>{error}</AppText> : null}
      <Button title={t('common.save')} onPress={submit} loading={save.isPending} />
    </Screen>
  );
}
