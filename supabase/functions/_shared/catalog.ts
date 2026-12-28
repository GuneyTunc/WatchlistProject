import { admin } from './clients.ts';
import type { LightTitle, TmdbType } from './search-core.ts';

/** Columns the app needs for list/grid cards. Keep in sync with src/types/catalog.ts. */
export const CARD_COLUMNS =
  'id, source, tmdb_type, tmdb_id, kind, title, original_title, year, poster_path, tmdb_rating, imdb_rating, genre_ids, popularity';

export type CardRow = {
  id: string;
  source: 'tmdb' | 'custom';
  tmdb_type: TmdbType | null;
  tmdb_id: number | null;
  kind: string;
  title: string;
  original_title: string | null;
  year: number | null;
  poster_path: string | null;
  tmdb_rating: number | null;
  imdb_rating: number | null;
  genre_ids: number[];
  popularity: number;
};

export const tmdbKey = (t: { tmdb_type: string | null; tmdb_id: number | null }) => `${t.tmdb_type}:${t.tmdb_id}`;

/**
 * Ensures every TMDB list result exists in the shared catalog and returns the cached rows
 * in the input order. Existing rows are not overwritten: detail fetches hold richer data
 * (e.g. the miniseries kind), and list results would downgrade it.
 */
export async function ensureCatalog(items: LightTitle[]): Promise<CardRow[]> {
  if (!items.length) return [];
  const unique = [...new Map(items.map((i) => [tmdbKey(i), i])).values()];

  const fetchExisting = async () => {
    const rows: CardRow[] = [];
    for (const type of ['movie', 'tv'] as const) {
      const ids = unique.filter((i) => i.tmdb_type === type).map((i) => i.tmdb_id);
      if (!ids.length) continue;
      const { data, error } = await admin
        .from('titles')
        .select(CARD_COLUMNS)
        .eq('source', 'tmdb')
        .eq('tmdb_type', type)
        .in('tmdb_id', ids);
      if (error) throw error;
      rows.push(...(data as CardRow[]));
    }
    return new Map(rows.map((r) => [tmdbKey(r), r]));
  };

  let existing = await fetchExisting();
  const missing = unique.filter((i) => !existing.has(tmdbKey(i)));
  if (missing.length) {
    const { error } = await admin
      .from('titles')
      .upsert(missing, { onConflict: 'source,tmdb_type,tmdb_id', ignoreDuplicates: true });
    if (error) throw error;
    existing = await fetchExisting();
  }
  return unique.map((i) => existing.get(tmdbKey(i))).filter((r): r is CardRow => Boolean(r));
}
