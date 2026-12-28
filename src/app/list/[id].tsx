import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Animated, PanResponder, ScrollView, View } from 'react-native';
import { useDeleteList, useList, useMoveListItem, useToggleListItem } from '@/api/library';
import { TitleRow } from '@/components/Poster';
import { AppText, EmptyState, ErrorState, IconButton, LoadingView } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { positionForMove } from '@/features/lists/order';
import { useTheme } from '@/theme';

// Rows have a fixed height so the drop index can be computed from how far the finger moved.
const ROW_H = 104;

type Drag = { from: number; to: number } | null;

export default function ListScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const { session } = useAuth();
  const { colors, spacing } = useTheme();
  const q = useList(id);
  const move = useMoveListItem(id);
  const toggle = useToggleListItem();
  const del = useDeleteList();
  const [drag, setDrag] = useState<Drag>(null);

  if (q.isLoading) return <LoadingView />;
  if (q.isError || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;

  const { list, items } = q.data;
  const isOwner = list.user_id === session?.user.id;
  const name = list.is_watchlist ? t('lists.watchlist') : list.name;

  const drop = (from: number, to: number) => {
    if (from === to) return;
    move.mutate({ titleId: items[from].title_id, position: positionForMove(items.map((i) => i.position), from, to) });
  };

  const confirmDelete = () =>
    Alert.alert(t('lists.deleteConfirm'), name, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => del.mutate(list.id, { onSuccess: () => router.back() }) },
    ]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen
        options={{
          title: name,
          headerRight: () =>
            isOwner ? (
              <View style={{ flexDirection: 'row' }}>
                <IconButton icon="add" label={t('lists.addTitles')} onPress={() => router.push({ pathname: '/list-add/[listId]', params: { listId: list.id } })} />
                {!list.is_watchlist ? (
                  <>
                    <IconButton icon="create-outline" label={t('common.edit')} onPress={() => router.push({ pathname: '/list-edit', params: { id: list.id } })} />
                    <IconButton icon="trash-outline" label={t('common.delete')} onPress={confirmDelete} />
                  </>
                ) : null}
              </View>
            ) : null,
        }}
      />
      {/* shortcut: a plain ScrollView (no virtualization) so a dragged row can sit above its siblings; fine for lists of a few hundred titles. */}
      <ScrollView scrollEnabled={!drag} contentContainerStyle={{ padding: spacing.lg }}>
        {list.description ? <AppText variant="muted" style={{ marginBottom: spacing.md }}>{list.description}</AppText> : null}
        {items.length === 0 ? <EmptyState icon="albums-outline" message={t('lists.empty')} /> : null}
        {items.map((item, index) => (
          <SortableRow
            key={item.title_id}
            index={index}
            count={items.length}
            drag={drag}
            enabled={isOwner}
            onDrag={setDrag}
            onDrop={drop}
          >
            {(handlers) => (
              <TitleRow
                item={item.title}
                meta={item.note ?? undefined}
                rating={item.rating}
                {...handlers}
                right={
                  isOwner ? (
                    <IconButton
                      icon="close"
                      size={18}
                      label={t('lists.remove')}
                      onPress={() => toggle.mutate({ listId: list.id, titleId: item.title_id, present: true })}
                    />
                  ) : null
                }
              />
            )}
          </SortableRow>
        ))}
      </ScrollView>
    </View>
  );
}

/** A row that can be picked up with a long press and dragged up or down; the rows in between make room. */
function SortableRow({ index, count, drag, enabled, onDrag, onDrop, children }: {
  index: number;
  count: number;
  drag: Drag;
  enabled: boolean;
  onDrag: (d: Drag) => void;
  onDrop: (from: number, to: number) => void;
  children: (handlers: {
    onLongPress?: () => void;
    delayLongPress?: number;
    onPressOut?: () => void;
    accessibilityActions?: { name: string; label: string }[];
    onAccessibilityAction?: (e: { nativeEvent: { actionName: string } }) => void;
  }) => React.ReactNode;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [dy] = useState(() => new Animated.Value(0));
  // The responder is created once, so it reads the latest props from this holder.
  const [h] = useState(() => ({ index, count, onDrag, onDrop, active: false, grabbed: false, to: index }));
  useEffect(() => {
    Object.assign(h, { index, count, onDrag, onDrop });
  });

  const [pan] = useState(() => {
    const finish = () => {
      if (!h.active) return;
      const from = h.index;
      h.active = false;
      h.grabbed = false;
      dy.setValue(0);
      h.onDrag(null);
      h.onDrop(from, h.to);
    };
    const finishIfIdle = () => {
      if (!h.grabbed) finish();
    };
    const start = () => {
      h.active = true;
      h.to = h.index;
      h.onDrag({ from: h.index, to: h.index });
    };
    return {
      start,
      finishIfIdle,
      responder: PanResponder.create({
        onMoveShouldSetPanResponderCapture: () => h.active, // takes over from the row's own press handling
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          h.grabbed = true;
        },
        onPanResponderMove: (_e, g) => {
          dy.setValue(g.dy);
          const to = Math.max(0, Math.min(h.count - 1, Math.round(h.index + g.dy / ROW_H)));
          if (to !== h.to) {
            h.to = to;
            h.onDrag({ from: h.index, to });
          }
        },
        onPanResponderRelease: finish,
        onPanResponderTerminate: finish,
      }),
    };
  });

  const dragged = drag?.from === index;
  let offset = 0;
  if (drag && !dragged) {
    if (drag.from < drag.to && index > drag.from && index <= drag.to) offset = -ROW_H;
    if (drag.from > drag.to && index < drag.from && index >= drag.to) offset = ROW_H;
  }

  const handlers = enabled
    ? {
        delayLongPress: 300,
        onLongPress: pan.start,
        // Lifted without moving: nothing to drop.
        onPressOut: () => setTimeout(pan.finishIfIdle, 60),
        accessibilityActions: [
          { name: 'moveUp', label: t('lists.moveUp') },
          { name: 'moveDown', label: t('lists.moveDown') },
        ],
        onAccessibilityAction: (e: { nativeEvent: { actionName: string } }) => {
          const to = index + (e.nativeEvent.actionName === 'moveUp' ? -1 : e.nativeEvent.actionName === 'moveDown' ? 1 : 0);
          if (to >= 0 && to < count && to !== index) onDrop(index, to);
        },
      }
    : {};

  return (
    <Animated.View
      {...(enabled ? pan.responder.panHandlers : {})}
      style={{
        height: ROW_H,
        overflow: 'hidden',
        backgroundColor: colors.background,
        zIndex: dragged ? 10 : 0,
        opacity: dragged ? 0.92 : 1,
        transform: [{ translateY: dragged ? dy : offset }],
      }}
    >
      {children(handlers)}
    </Animated.View>
  );
}
