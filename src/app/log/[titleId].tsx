import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, View } from 'react-native';
import { useTitle } from '@/api/catalog';
import { useDeleteDiary, useDiaryForTitle, useSaveDiary } from '@/api/library';
import { RatingStars } from '@/components/RatingStars';
import { AppText, Button, Chip, ChipRow, IconButton, LoadingView, Screen, TextField, ToggleRow } from '@/components/ui';
import { addDays, isValidWatchDate, localDate } from '@/features/diary/dates';
import { DateField } from '@/features/diary/DateField';
import { useTheme } from '@/theme';
import type { DiaryEntry } from '@/types/catalog';

const MAX_REVIEW = 5000;

export default function LogScreen() {
  const { titleId, entryId } = useLocalSearchParams<{ titleId: string; entryId?: string }>();
  const diary = useDiaryForTitle(titleId);
  // The form initialises its state once, so wait for the entries it may be based on.
  if (diary.isLoading) return <LoadingView />;
  const existing = entryId ? diary.data?.find((d) => d.id === entryId) : undefined;
  // A second entry for the same title is most likely a rewatch.
  const defaultRewatch = !existing && Boolean(diary.data?.length);
  return <LogForm key={existing?.id ?? 'new'} titleId={titleId} existing={existing} defaultRewatch={defaultRewatch} />;
}

function LogForm({ titleId, existing, defaultRewatch }: {
  titleId: string;
  existing: DiaryEntry | undefined;
  defaultRewatch: boolean;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, spacing } = useTheme();
  const title = useTitle(titleId);
  const save = useSaveDiary();
  const remove = useDeleteDiary();

  const [watchedOn, setWatchedOn] = useState(existing?.watched_on ?? localDate());
  const [rating, setRating] = useState<number | null>(existing?.rating ?? null);
  const [review, setReview] = useState(existing?.review ?? '');
  const [spoilers, setSpoilers] = useState(existing?.contains_spoilers ?? false);
  const [rewatch, setRewatch] = useState(existing?.is_rewatch ?? defaultRewatch);
  const [error, setError] = useState<string | null>(null);

  const today = localDate();
  const yesterday = localDate(addDays(new Date(), -1));

  const submit = () => {
    if (!isValidWatchDate(watchedOn)) return setError(t('log.invalidDate'));
    save.mutate(
      {
        id: existing?.id,
        title_id: titleId,
        watched_on: watchedOn,
        rating,
        review: review.trim() || null,
        contains_spoilers: spoilers,
        is_rewatch: rewatch,
      },
      { onSuccess: () => router.back(), onError: (e) => setError(e.message) },
    );
  };

  const confirmDelete = () =>
    existing &&
    Alert.alert(t('log.deleteConfirm'), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => remove.mutate(existing, { onSuccess: () => router.back() }),
      },
    ]);

  return (
    <Screen>
      <Stack.Screen options={{ title: title.data?.title.title ?? t('log.title') }} />
      <View style={{ gap: spacing.sm }}>
        <AppText variant="label">{t('log.watchedOn')}</AppText>
        <ChipRow>
          <Chip label={t('log.today')} selected={watchedOn === today} onPress={() => setWatchedOn(today)} />
          <Chip label={t('log.yesterday')} selected={watchedOn === yesterday} onPress={() => setWatchedOn(yesterday)} />
        </ChipRow>
        <DateField value={watchedOn} onChange={setWatchedOn} />
      </View>

      <View style={{ gap: spacing.sm, alignItems: 'flex-start' }}>
        <AppText variant="label">{t('log.rating')}{rating ? ` · ${rating}` : ''}</AppText>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <IconButton
            icon="remove-circle-outline"
            label={t('log.ratingDown')}
            size={28}
            onPress={() => setRating((r) => (r && r > 0.5 ? r - 0.5 : null))}
          />
          <RatingStars value={rating} onChange={setRating} size={40} />
          <IconButton icon="add-circle-outline" label={t('log.ratingUp')} size={28} onPress={() => setRating((r) => Math.min(5, (r ?? 0) + 0.5))} />
        </View>
        <AppText variant="caption">{t('log.ratingHint')}</AppText>
      </View>

      <TextField
        label={t('log.review')}
        value={review}
        onChangeText={setReview}
        multiline
        maxLength={MAX_REVIEW}
        style={{ minHeight: 120, textAlignVertical: 'top' }}
      />
      <ToggleRow label={t('log.spoilers')} value={spoilers} onChange={setSpoilers} />
      <ToggleRow label={t('log.rewatch')} value={rewatch} onChange={setRewatch} />

      {error ? <AppText style={{ color: colors.danger }}>{error}</AppText> : null}
      <Button title={t('common.save')} onPress={submit} loading={save.isPending} />
      {existing ? <Button title={t('common.delete')} variant="ghost" icon="trash-outline" onPress={confirmDelete} /> : null}
    </Screen>
  );
}
