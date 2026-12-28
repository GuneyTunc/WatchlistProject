import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, type PressableProps, View } from 'react-native';
import { imageUrl } from '@/lib/images';
import { useTheme } from '@/theme';
import type { TitleCard } from '@/types/catalog';
import { RatingStars } from './RatingStars';
import { useTitleName } from './TitleName';
import { AppText } from './ui';

const ASPECT = 1.5;

export function Poster({ path, width, title }: { path: string | null; width: number; title?: string }) {
  const { colors, radius } = useTheme();
  const uri = imageUrl(path, width > 200 ? 'w500' : width > 100 ? 'w342' : 'w185');
  const height = width * ASPECT;
  return (
    <View style={{ width, height, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.surfaceAlt }}>
      {uri ? (
        <Image
          source={{ uri }}
          style={{ width, height }}
          contentFit="cover"
          transition={150}
          cachePolicy="memory-disk"
          accessibilityIgnoresInvertColors
          accessibilityLabel={title}
        />
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 6 }}>
          <Ionicons name="film-outline" size={width / 3} color={colors.textMuted} />
          {title ? (
            <AppText variant="caption" numberOfLines={3} style={{ textAlign: 'center', marginTop: 4 }}>
              {title}
            </AppText>
          ) : null}
        </View>
      )}
    </View>
  );
}

export function useOpenTitle() {
  const router = useRouter();
  return (t: Pick<TitleCard, 'id'>) => router.push({ pathname: '/title/[id]', params: { id: t.id } });
}

/** Vertical poster card for horizontal carousels and grids. */
export function PosterCard({ item, width = 110, subtitle }: { item: TitleCard; width?: number; subtitle?: string }) {
  const open = useOpenTitle();
  const name = useTitleName(item);
  return (
    <Pressable
      onPress={() => open(item)}
      style={({ pressed }) => ({ width, gap: 4, opacity: pressed ? 0.8 : 1 })}
      accessibilityRole="button"
      accessibilityLabel={`${name}${item.year ? `, ${item.year}` : ''}`}
    >
      <Poster path={item.poster_path} width={width} title={name} />
      <AppText variant="label" numberOfLines={1}>{name}</AppText>
      {subtitle ? <AppText variant="caption" numberOfLines={1}>{subtitle}</AppText> : null}
    </Pressable>
  );
}

/** Horizontal list row used by search results and lists. */
export function TitleRow({ item, right, onPress, meta, rating, ...pressable }: {
  item: TitleCard;
  right?: React.ReactNode;
  onPress?: () => void;
  meta?: string;
  /** The signed-in user's own rating, shown as small stars. */
  rating?: number | null;
} & Pick<PressableProps, 'onLongPress' | 'delayLongPress' | 'onPressOut' | 'accessibilityActions' | 'onAccessibilityAction'>) {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const open = useOpenTitle();
  const name = useTitleName(item);
  const showOriginal = item.original_title && item.original_title !== name;
  const ratings = [
    item.imdb_rating ? `IMDb ${item.imdb_rating}` : null,
    item.tmdb_rating ? `TMDB ${item.tmdb_rating}` : null,
  ].filter(Boolean).join(' · ');
  return (
    <Pressable
      onPress={onPress ?? (() => open(item))}
      {...pressable}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${t(`kinds.${item.kind}`)}${item.year ? `, ${item.year}` : ''}`}
      style={({ pressed }) => ({
        flexDirection: 'row',
        gap: spacing.md,
        paddingVertical: spacing.sm,
        alignItems: 'center',
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Poster path={item.poster_path} width={56} title={name} />
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="label" numberOfLines={2}>{name}</AppText>
        {showOriginal ? <AppText variant="caption" numberOfLines={1}>{item.original_title}</AppText> : null}
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <View style={{ backgroundColor: colors.surfaceAlt, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 1 }}>
            <AppText variant="caption">{t(`kinds.${item.kind}`)}</AppText>
          </View>
          {item.year ? <AppText variant="caption">{item.year}</AppText> : null}
          {item.source === 'custom' ? <AppText variant="caption">· {t('title.personal')}</AppText> : null}
          {ratings ? <AppText variant="caption">· {ratings}</AppText> : null}
          {rating ? <RatingStars value={rating} size={12} /> : null}
        </View>
        {meta ? <AppText variant="caption" numberOfLines={2}>{meta}</AppText> : null}
      </View>
      {right}
    </Pressable>
  );
}
