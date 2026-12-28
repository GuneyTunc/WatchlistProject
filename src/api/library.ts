// User data: per-title status, diary, lists, episode progress, profile and stats.
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useUserId } from '@/hooks/useAuth';
import { localDate } from '@/features/diary/dates';
import { check, invoke, supabase } from '@/lib/supabase';
import type { DiaryEntry, List, ListItem, Profile, TitleCard, UserTitle, WatchStatus } from '@/types/catalog';
import { CARD_COLUMNS, catalogKeys, fetchCards } from './catalog';

const DIARY_PAGE_SIZE = 30;

export const libraryKeys = {
  userTitle: (titleId: string) => ['userTitle', titleId] as const,
  diaryForTitle: (titleId: string) => ['diary', 'title', titleId] as const,
  diary: ['diary', 'all'] as const,
  lists: ['lists'] as const,
  list: (id: string) => ['list', id] as const,
  listsContaining: (titleId: string) => ['listsContaining', titleId] as const,
  watchlist: ['watchlist'] as const,
  progress: (titleId: string) => ['progress', titleId] as const,
  continueWatching: ['continueWatching'] as const,
  stats: ['stats'] as const,
  profile: ['profile'] as const,
};

// --- per-title status -------------------------------------------------------

export function useUserTitle(titleId: string) {
  const userId = useUserId();
  return useQuery({
    queryKey: libraryKeys.userTitle(titleId),
    queryFn: async () =>
      check(await supabase.from('user_titles').select('*').eq('user_id', userId).eq('title_id', titleId).maybeSingle()) as
        | UserTitle
        | null,
  });
}

export function useSetStatus(titleId: string) {
  const userId = useUserId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (status: WatchStatus | null) => {
      check(await supabase.from('user_titles').upsert({ user_id: userId, title_id: titleId, status }));
      if (status !== 'completed') return;
      // Profile stats are computed from the diary, so a watched title needs an entry; any existing one is enough.
      const { count, error } = await supabase
        .from('diary_entries')
        .select('id', { count: 'exact', head: true })
        .eq('title_id', titleId);
      if (error) throw error;
      // The phone's date: the database default (current_date) is UTC and can be a day off late at night.
      if (!count) check(await supabase.from('diary_entries').insert({ title_id: titleId, watched_on: localDate() }));
    },
    onSuccess: () => {
      invalidateTitle(qc, titleId);
      qc.invalidateQueries({ queryKey: libraryKeys.continueWatching });
    },
  });
}

// --- diary --------------------------------------------------------------------

export type DiaryWithTitle = DiaryEntry & { title: TitleCard };

export function useDiaryForTitle(titleId: string) {
  const userId = useUserId();
  return useQuery({
    queryKey: libraryKeys.diaryForTitle(titleId),
    queryFn: async () =>
      check(
        await supabase
          .from('diary_entries')
          .select('*')
          .eq('user_id', userId)
          .eq('title_id', titleId)
          .order('watched_on', { ascending: false }),
      ) as DiaryEntry[],
  });
}

export function useDiary() {
  const userId = useUserId();
  return useInfiniteQuery({
    queryKey: libraryKeys.diary,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) =>
      check(
        await supabase
          .from('diary_entries')
          .select(`*, title:titles(${CARD_COLUMNS})`)
          .eq('user_id', userId)
          .order('watched_on', { ascending: false })
          .order('created_at', { ascending: false })
          .range(pageParam * DIARY_PAGE_SIZE, (pageParam + 1) * DIARY_PAGE_SIZE - 1),
      ) as unknown as DiaryWithTitle[],
    getNextPageParam: (last, pages) => (last.length === DIARY_PAGE_SIZE ? pages.length : undefined),
  });
}

export interface DiaryInput {
  id?: string;
  title_id: string;
  watched_on: string;
  rating: number | null;
  review: string | null;
  contains_spoilers: boolean;
  is_rewatch: boolean;
}

function invalidateTitle(qc: ReturnType<typeof useQueryClient>, titleId: string) {
  qc.invalidateQueries({ queryKey: libraryKeys.diaryForTitle(titleId) });
  qc.invalidateQueries({ queryKey: libraryKeys.diary });
  qc.invalidateQueries({ queryKey: libraryKeys.userTitle(titleId) });
  qc.invalidateQueries({ queryKey: libraryKeys.stats });
  qc.invalidateQueries({ queryKey: ['list'] }); // lists show your rating
  qc.invalidateQueries({ queryKey: catalogKeys.title(titleId) });
}

export function useSaveDiary() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...input }: DiaryInput) =>
      id
        ? check(await supabase.from('diary_entries').update(input).eq('id', id))
        : check(await supabase.from('diary_entries').insert(input)),
    onSuccess: (_d, v) => invalidateTitle(qc, v.title_id),
  });
}

export function useDeleteDiary() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (entry: Pick<DiaryEntry, 'id' | 'title_id'>) =>
      check(await supabase.from('diary_entries').delete().eq('id', entry.id)),
    onSuccess: (_d, v) => invalidateTitle(qc, v.title_id),
  });
}

// --- lists ----------------------------------------------------------------------

export type ListSummary = List & { item_count: number; covers: string[] };

export function useLists() {
  const userId = useUserId();
  return useQuery({
    queryKey: libraryKeys.lists,
    queryFn: async () => {
      const rows = check(
        await supabase
          .from('lists')
          .select('*, list_items(title:titles(poster_path), position)')
          .eq('user_id', userId)
          .order('is_watchlist', { ascending: false })
          .order('created_at', { ascending: false }),
      ) as unknown as (List & { list_items: { position: number; title: { poster_path: string | null } }[] })[];
      return rows.map(({ list_items, ...l }): ListSummary => ({
        ...l,
        item_count: list_items.length,
        covers: [...list_items]
          .sort((a, b) => a.position - b.position)
          .map((i) => i.title?.poster_path)
          .filter((p): p is string => Boolean(p))
          .slice(0, 4),
      }));
    },
  });
}

export type ListItemWithTitle = ListItem & { title: TitleCard; rating: number | null };

export function useList(id: string) {
  return useQuery({
    queryKey: libraryKeys.list(id),
    enabled: Boolean(id),
    queryFn: async () => {
      const list = check(await supabase.from('lists').select('*').eq('id', id).single()) as List;
      const items = check(
        await supabase
          .from('list_items')
          .select(`*, title:titles(${CARD_COLUMNS})`)
          .eq('list_id', id)
          .order('position'),
      ) as unknown as Omit<ListItemWithTitle, 'rating'>[];
      // Your own ratings (the table's RLS only returns the signed-in user's rows).
      const ratings = new Map(
        (check(
          await supabase.from('user_titles').select('title_id, rating').in('title_id', items.map((i) => i.title_id)),
        ) as { title_id: string; rating: number | null }[]).map((r) => [r.title_id, r.rating]),
      );
      return { list, items: items.map((i): ListItemWithTitle => ({ ...i, rating: ratings.get(i.title_id) ?? null })) };
    },
  });
}

export function useWatchlist() {
  const userId = useUserId();
  return useQuery({
    queryKey: libraryKeys.watchlist,
    queryFn: async () => {
      const list = check(
        await supabase.from('lists').select('id').eq('user_id', userId).eq('is_watchlist', true).single(),
      ) as { id: string };
      const items = check(
        await supabase
          .from('list_items')
          .select(`title_id, position, title:titles(${CARD_COLUMNS})`)
          .eq('list_id', list.id)
          .order('position'),
      ) as unknown as { title_id: string; title: TitleCard }[];
      return { listId: list.id, titleIds: items.map((i) => i.title_id), items: items.map((i) => i.title) };
    },
  });
}

function invalidateLists(qc: ReturnType<typeof useQueryClient>, listId?: string, titleId?: string) {
  qc.invalidateQueries({ queryKey: libraryKeys.lists });
  qc.invalidateQueries({ queryKey: libraryKeys.watchlist });
  if (listId) qc.invalidateQueries({ queryKey: libraryKeys.list(listId) });
  if (titleId) qc.invalidateQueries({ queryKey: libraryKeys.listsContaining(titleId) });
}

export function useListsContaining(titleId: string) {
  return useQuery({
    queryKey: libraryKeys.listsContaining(titleId),
    queryFn: async () =>
      (check(await supabase.from('list_items').select('list_id').eq('title_id', titleId)) as { list_id: string }[]).map(
        (r) => r.list_id,
      ),
  });
}

export function useToggleListItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ listId, titleId, present }: { listId: string; titleId: string; present: boolean }) =>
      present
        ? check(await supabase.from('list_items').delete().eq('list_id', listId).eq('title_id', titleId))
        : check(await supabase.from('list_items').insert({ list_id: listId, title_id: titleId, position: Date.now() / 1000 })),
    onSuccess: (_d, v) => invalidateLists(qc, v.listId, v.titleId),
  });
}

/** Moves one item to a new index; only that row's position is written. */
export function useMoveListItem(listId: string) {
  const qc = useQueryClient();
  const key = libraryKeys.list(listId);
  return useMutation({
    mutationFn: async ({ titleId, position }: { titleId: string; position: number }) =>
      check(await supabase.from('list_items').update({ position }).eq('list_id', listId).eq('title_id', titleId)),
    // Optimistic: the dropped row must not jump back while the write is in flight.
    onMutate: async ({ titleId, position }) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<{ list: List; items: ListItemWithTitle[] }>(key);
      if (prev) {
        const items = prev.items.map((i) => (i.title_id === titleId ? { ...i, position } : i)).sort((a, b) => a.position - b.position);
        qc.setQueryData(key, { ...prev, items });
      }
      return { prev };
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(key, ctx.prev),
    onSettled: () => invalidateLists(qc, listId),
  });
}

export function useUpdateListItemNote(listId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ titleId, note }: { titleId: string; note: string | null }) =>
      check(await supabase.from('list_items').update({ note }).eq('list_id', listId).eq('title_id', titleId)),
    onSuccess: () => qc.invalidateQueries({ queryKey: libraryKeys.list(listId) }),
  });
}

export interface ListInput {
  name: string;
  description: string | null;
  is_public: boolean;
}

export function useSaveList() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...input }: ListInput & { id?: string }) => {
      if (id) {
        check(await supabase.from('lists').update(input).eq('id', id));
        return id;
      }
      const row = check(await supabase.from('lists').insert(input).select('id').single()) as { id: string };
      return row.id;
    },
    onSuccess: (id) => invalidateLists(qc, id),
  });
}

export function useDeleteList() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => check(await supabase.from('lists').delete().eq('id', id)),
    onSuccess: () => invalidateLists(qc),
  });
}

// --- episode progress -------------------------------------------------------

export function useProgress(titleId: string) {
  const userId = useUserId();
  return useQuery({
    queryKey: libraryKeys.progress(titleId),
    // Arrays rather than Sets so the query cache can be persisted as JSON.
    queryFn: async () =>
      (check(
        await supabase.from('episode_progress').select('episode_id').eq('user_id', userId).eq('title_id', titleId),
      ) as { episode_id: string }[]).map((r) => r.episode_id),
  });
}

function invalidateProgress(qc: ReturnType<typeof useQueryClient>, titleId: string) {
  qc.invalidateQueries({ queryKey: libraryKeys.progress(titleId) });
  qc.invalidateQueries({ queryKey: libraryKeys.continueWatching });
  qc.invalidateQueries({ queryKey: libraryKeys.userTitle(titleId) });
  qc.invalidateQueries({ queryKey: libraryKeys.stats });
}

export function useToggleEpisode(titleId: string) {
  const qc = useQueryClient();
  const key = libraryKeys.progress(titleId);
  return useMutation({
    mutationFn: async ({ episodeId, watched }: { episodeId: string; watched: boolean }) =>
      watched
        ? check(await supabase.from('episode_progress').delete().eq('episode_id', episodeId))
        : check(await supabase.from('episode_progress').insert({ episode_id: episodeId, title_id: titleId })),
    // Optimistic: ticking episodes should feel instant.
    onMutate: async ({ episodeId, watched }) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<string[]>(key) ?? [];
      qc.setQueryData(key, watched ? prev.filter((id) => id !== episodeId) : [...prev, episodeId]);
      return { prev };
    },
    onError: (_e, _v, ctx) => qc.setQueryData(key, ctx?.prev),
    onSettled: () => invalidateProgress(qc, titleId),
  });
}

export function useSetSeasonWatched(titleId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ season, watched }: { season: number; watched: boolean }) =>
      check(await supabase.rpc('set_season_watched', { p_title_id: titleId, p_season: season, p_watched: watched })),
    onSettled: () => invalidateProgress(qc, titleId),
  });
}

export interface ContinueItem {
  title: TitleCard;
  episode_id: string | null;
  season_number: number | null;
  episode_number: number | null;
  episode_name: string | null;
  watched_count: number;
  total_count: number;
}

export function useContinueWatching() {
  return useQuery({
    queryKey: libraryKeys.continueWatching,
    queryFn: async () => {
      const rows = check(await supabase.rpc('continue_watching')) as (Omit<ContinueItem, 'title'> & { title_id: string })[];
      const cards = await fetchCards(rows.map((r) => r.title_id));
      return rows
        .map(({ title_id, ...r }) => ({ ...r, title: cards.get(title_id)! }))
        .filter((r) => r.title) as ContinueItem[];
    },
  });
}

// --- profile & stats --------------------------------------------------------

export interface Stats {
  titles_logged: number;
  diary_count: number;
  episodes_watched: number;
  minutes_watched: number;
  ratings: Record<string, number>;
  by_year: Record<string, number>;
  by_kind: Record<string, number>;
}

export function useStats() {
  return useQuery({
    queryKey: libraryKeys.stats,
    queryFn: async () => check(await supabase.rpc('my_stats')) as Stats,
  });
}

export function useProfile() {
  const userId = useUserId();
  return useQuery({
    queryKey: libraryKeys.profile,
    queryFn: async () => check(await supabase.from('profiles').select('*').eq('id', userId).single()) as Profile,
  });
}

export function useUpdateProfile() {
  const userId = useUserId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: Partial<Pick<Profile, 'display_name' | 'locale'>>) =>
      check(await supabase.from('profiles').update(patch).eq('id', userId)),
    onSuccess: () => qc.invalidateQueries({ queryKey: libraryKeys.profile }),
  });
}

export async function deleteAccount() {
  await invoke('delete-account', { confirm: true });
  await supabase.auth.signOut({ scope: 'local' });
}
