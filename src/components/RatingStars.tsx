import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { PanResponder, View } from 'react-native';
import { ratingFromX, STAR_GAP } from '@/features/diary/rating';
import { useTheme } from '@/theme';

const STARS = [1, 2, 3, 4, 5];

/** Rating in half-star steps. Tap or drag across the stars to pick (left half of a star = x.5); tapping the current value clears it. */
export function RatingStars({ value, onChange, size = 28 }: {
  value: number | null;
  onChange?: (v: number | null) => void;
  size?: number;
}) {
  const { colors } = useTheme();
  const v = value ?? 0;

  // The responder is created once, so it reads the latest props from this holder.
  const [latest] = useState({ v, onChange, size, startValue: 0, moved: false });
  useEffect(() => {
    Object.assign(latest, { v, onChange, size });
  });
  const [pan] = useState(() =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => Boolean(latest.onChange),
        onMoveShouldSetPanResponder: () => Boolean(latest.onChange),
        onPanResponderTerminationRequest: () => false, // keep the drag inside a ScrollView
        onPanResponderGrant: (e) => {
          latest.startValue = latest.v;
          latest.moved = false;
          latest.onChange?.(ratingFromX(e.nativeEvent.locationX, latest.size));
        },
        onPanResponderMove: (e, g) => {
          if (Math.abs(g.dx) > 6) latest.moved = true;
          latest.onChange?.(ratingFromX(e.nativeEvent.locationX, latest.size));
        },
        onPanResponderRelease: (e) => {
          const picked = ratingFromX(e.nativeEvent.locationX, latest.size);
          if (!latest.moved && picked === latest.startValue) latest.onChange?.(null);
        },
      }),
  );

  return (
    <View
      {...(onChange ? pan.panHandlers : {})}
      style={{ flexDirection: 'row', gap: STAR_GAP }}
      accessibilityRole={onChange ? 'adjustable' : 'image'}
      accessibilityLabel={`${v} / 5`}
      accessibilityActions={onChange ? [{ name: 'increment' }, { name: 'decrement' }] : undefined}
      onAccessibilityAction={(e) => {
        if (!onChange) return;
        if (e.nativeEvent.actionName === 'increment') onChange(Math.min(5, v + 0.5));
        if (e.nativeEvent.actionName === 'decrement') onChange(v - 0.5 >= 0.5 ? v - 0.5 : null);
      }}
    >
      {STARS.map((s) => {
        const icon = v >= s ? 'star' : v >= s - 0.5 ? 'star-half' : 'star-outline';
        const star = <Ionicons name={icon} size={size} color={v >= s - 0.5 ? colors.accent : colors.textMuted} />;
        return (
          <View key={s} pointerEvents="none">
            {star}
          </View>
        );
      })}
    </View>
  );
}
