import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { check, invoke, supabase } from '@/lib/supabase';
import type {
  Episode,
  Kind,
  ProviderRef,
  SearchFilters,
  SearchPage,
  Season,
  TitleCard,
  TitleDetail,
  TitleStats,
} from '@/types/catalog';
import { useUserId } from '@/hooks/useAuth';

export const CARD_COLUMNS =
  'id, source, tmdb_type, tmdb_id, kind, title, original_title, year, poster_path, tmdb_rating, imdb_rating, genre_ids, popularity';

const DAY = 24 * 3600 * 1000;

export const catalogKeys = {
  search: (q: string, f: SearchFilters) => ['search', q, f] as const,
  trending: ['trending'] as const,
  title: (id: string) => ['title', id] as const,
  episodes: (id: string, season: number) => ['episodes', id, season] as const,
  person: (id: number) => ['person', id] as const,
  providers: ['providers'] as const,
};

export function useSearch(query: string, filters: SearchFilters, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: catalogKeys.search(query, filters),
    enabled,
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      invoke<SearchPage>('catalog-search', { action: 'search', query, filters, page: pageParam }),
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    staleTime: 10 * 60 * 1000,
  });
}

export function useTrending() {
  return useQuery({
    queryKey: catalogKeys.trending,
    queryFn: () => invoke<SearchPage>('catalog-search', { action: 'trending' }),
    staleTime: 6 * 3600 * 1000,
  });
}

export function useProviders() {
  return useQuery({
    queryKey: catalogKeys.providers,
    queryFn: async () => (await invoke<{ providers: ProviderRef[] }>('catalog-search', { action: 'providers' })).providers,
    staleTime: DAY,
  });
}

export function usePerson(id: number) {
  return useQuery({
    queryKey: catalogKeys.person(id),
    queryFn: () =>
      invoke<{
        person: { id: number; name: string; profile_path: string | null; biography: string | null; known_for_department: string | null };
        results: TitleCard[];
      }>('catalog-search', { action: 'person', personId: id }),
    staleTime: DAY,
  });
}

export interface TitleBundle {
  title: TitleDetail;
  seasons: Season[];
  stats: TitleStats | null;
}

export function useTitle(id: string) {
  return useQuery({
    queryKey: catalogKeys.title(id),
    queryFn: () => invoke<TitleBundle>('title-detail', { id }),
    staleTime: 3600 * 1000,
  });
}

export function useRefreshTitle(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => invoke<TitleBundle>('title-detail', { id, force: true }),
    onSuccess: (data) => qc.setQueryData(catalogKeys.title(id), data),
  });
}

export function useEpisodes(titleId: string, season: number) {
  return useQuery({
    queryKey: catalogKeys.episodes(titleId, season),
    queryFn: async () =>
      check(
        await supabase.from('episodes').select('*').eq('title_id', titleId).eq('season_number', season).order('episode_number'),
      ) as Episode[],
    staleTime: DAY,
  });
}

/** Fetches card rows by id, preserving the input order. */
export async function fetchCards(ids: string[]): Promise<Map<string, TitleCard>> {
  if (!ids.length) return new Map();
  const data = check(await supabase.from('titles').select(CARD_COLUMNS).in('id', [...new Set(ids)]));
  return new Map((data as TitleCard[]).map((t) => [t.id, t]));
}

export interface CustomTitleInput {
  title: string;
  original_title?: string | null;
  kind: Kind;
  year?: number | null;
  runtime?: number | null;
  overview?: string | null;
  poster_path?: string | null;
}

export function useCreateCustomTitle() {
  const userId = useUserId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CustomTitleInput) =>
      (
        check(
          await supabase.from('titles').insert({ ...input, source: 'custom', owner_id: userId }).select('id').single(),
        ) as { id: string }
      ).id,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['search'] }),
  });
}
