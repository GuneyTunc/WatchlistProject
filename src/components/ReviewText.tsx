import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable } from 'react-native';
import { AppText } from './ui';

/** Review preview; a spoiler review is replaced by a placeholder until tapped (the text is never rendered). */
export function ReviewText({ review, spoiler }: { review: string; spoiler: boolean }) {
  const { t } = useTranslation();
  const [revealed, setRevealed] = useState(false);
  if (!spoiler || revealed) return <AppText variant="caption" numberOfLines={2}>{review}</AppText>;
  return (
    <Pressable
      onPress={() => setRevealed(true)}
      accessibilityRole="button"
      accessibilityLabel={t('diary.spoilerReveal')}
    >
      <AppText variant="caption" style={{ fontWeight: '600' }}>⚠︎ {t('diary.spoilerReveal')}</AppText>
    </Pressable>
  );
}
