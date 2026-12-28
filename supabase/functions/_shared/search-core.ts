// Pure search helpers shared by the Edge Functions and covered by Jest.
// Must not import Deno- or React Native-specific modules.

export type TmdbType = 'movie' | 'tv';
export type Kind = 'movie' | 'series' | 'miniseries' | 'documentary' | 'theatre' | 'special' | 'other';

export const DOCUMENTARY_GENRE_ID = 99;

export type ExternalRef =
  | { kind: 'imdb'; imdbId: string }
  | { kind: 'tmdb'; tmdbType: TmdbType; tmdbId: number };

/** Detects a pasted IMDb id / IMDb URL / TMDB URL so search can jump straight to the title. */
export function parseExternalId(input: string): ExternalRef | null {
  const s = input.trim();
  const imdb = s.match(/\b(tt\d{6,10})\b/i);
  if (imdb) return { kind: 'imdb', imdbId: imdb[1].toLowerCase() };
  const tmdb = s.match(/themoviedb\.org\/(movie|tv)\/(\d+)/i);
  if (tmdb) return { kind: 'tmdb', tmdbType: tmdb[1].toLowerCase() as TmdbType, tmdbId: Number(tmdb[2]) };
  return null;
}

/** Same folding as the SQL norm_text(): Turkish i/ı, diacritics removed, lower case. */
export function normalizeQuery(q: string): string {
  return q
    .replace(/İ/g, 'i')
    .replace(/ı/g, 'i')
    .replace(/I/g, 'i')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function yearOf(date: string | null | undefined): number | null {
  if (!date) return null;
  const y = Number(date.slice(0, 4));
  return Number.isFinite(y) && y > 1800 ? y : null;
}

export function classifyKind(tmdbType: TmdbType, genreIds: number[], tvType?: string | null): Kind {
  const isDoc = genreIds.includes(DOCUMENTARY_GENRE_ID) || tvType === 'Documentary';
  if (isDoc) return 'documentary';
  if (tmdbType === 'movie') return 'movie';
  if (tvType === 'Miniseries') return 'miniseries';
  return 'series';
}

export interface SearchFilters {
  kinds?: Kind[];
  genreIds?: number[];
  yearFrom?: number;
  yearTo?: number;
  language?: string;     // ISO 639-1 original language
  providerIds?: number[];
  runtimeMax?: number;
}

/** Light catalog row produced from TMDB list results (search, discover, find). */
export interface LightTitle {
  source: 'tmdb';
  tmdb_type: TmdbType;
  tmdb_id: number;
  kind: Kind;
  title: string;
  original_title: string | null;
  overview: string | null;
  year: number | null;
  release_date: string | null;
  poster_path: string | null;
  backdrop_path: string | null;
  genre_ids: number[];
  origin_countries: string[];
  original_language: string | null;
  tmdb_rating: number | null;
  tmdb_vote_count: number | null;
  popularity: number;
}

export interface Person {
  id: number;
  name: string;
  profile_path: string | null;
  known_for_department: string | null;
  known_for: string[];
}

// deno-lint-ignore no-explicit-any
type Raw = Record<string, any>;

export function mapTmdbResult(r: Raw, forcedType?: TmdbType): LightTitle | null {
  const t: string | undefined = forcedType ?? r.media_type;
  if (t !== 'movie' && t !== 'tv') return null;
  const title: string | undefined = t === 'movie' ? r.title : r.name;
  if (!title) return null;
  const date: string | null = (t === 'movie' ? r.release_date : r.first_air_date) || null;
  const genreIds: number[] = r.genre_ids ?? (r.genres ?? []).map((g: Raw) => g.id);
  return {
    source: 'tmdb',
    tmdb_type: t,
    tmdb_id: r.id,
    kind: classifyKind(t, genreIds, r.type),
    title,
    original_title: (t === 'movie' ? r.original_title : r.original_name) ?? null,
    overview: r.overview || null,
    year: yearOf(date),
    release_date: date,
    poster_path: r.poster_path ?? null,
    backdrop_path: r.backdrop_path ?? null,
    genre_ids: genreIds,
    origin_countries: r.origin_country ?? (r.production_countries ?? []).map((c: Raw) => c.iso_3166_1),
    original_language: r.original_language ?? null,
    tmdb_rating: typeof r.vote_average === 'number' && r.vote_count > 0 ? Math.round(r.vote_average * 10) / 10 : null,
    tmdb_vote_count: r.vote_count ?? null,
    popularity: typeof r.popularity === 'number' ? r.popularity : 0,
  };
}

export function mapPerson(r: Raw): Person {
  return {
    id: r.id,
    name: r.name,
    profile_path: r.profile_path ?? null,
    known_for_department: r.known_for_department ?? null,
    known_for: (r.known_for ?? []).map((k: Raw) => k.title ?? k.name).filter(Boolean).slice(0, 3),
  };
}

export function matchesFilters(t: Pick<LightTitle, 'kind' | 'genre_ids' | 'year' | 'original_language'>, f: SearchFilters): boolean {
  if (f.kinds?.length && !f.kinds.includes(t.kind)) return false;
  if (f.genreIds?.length && !f.genreIds.some((g) => t.genre_ids.includes(g))) return false;
  if (f.yearFrom && (t.year ?? 0) < f.yearFrom) return false;
  if (f.yearTo && (t.year ?? 9999) > f.yearTo) return false;
  if (f.language && t.original_language !== f.language) return false;
  return true;
}

export function hasFilters(f: SearchFilters | undefined): boolean {
  if (!f) return false;
  return Boolean(
    f.kinds?.length || f.genreIds?.length || f.yearFrom || f.yearTo || f.language || f.providerIds?.length || f.runtimeMax,
  );
}

/** Which TMDB endpoints discover should hit for the selected kinds. */
export function discoverTypes(kinds: Kind[] | undefined): TmdbType[] {
  if (!kinds?.length) return ['movie', 'tv'];
  const types = new Set<TmdbType>();
  for (const k of kinds) {
    if (k === 'movie') types.add('movie');
    else if (k === 'series' || k === 'miniseries') types.add('tv');
    else if (k === 'documentary') {
      types.add('movie');
      types.add('tv');
    }
  }
  return [...types];
}

export interface Scored<T> {
  item: T;
  score: number;
}

/**
 * Text relevance in [0, 1]: exact > prefix > all query words present > partial.
 * TMDB ordering is popularity-driven, so this keeps exact title matches on top.
 */
export function textScore(query: string, ...candidates: (string | null | undefined)[]): number {
  const q = normalizeQuery(query);
  if (!q) return 0;
  const words = q.split(' ');
  let best = 0;
  for (const c of candidates) {
    if (!c) continue;
    const n = normalizeQuery(c);
    let s = 0;
    if (n === q) s = 1;
    else if (n.startsWith(q)) s = 0.85;
    else if (words.every((w) => n.includes(w))) s = 0.7;
    else s = (0.5 * words.filter((w) => n.includes(w)).length) / words.length;
    best = Math.max(best, s);
  }
  return best;
}

/** Combines text relevance with popularity (log-scaled; TMDB popularity is unbounded). */
export function rankScore(text: number, popularity: number): number {
  return 0.75 * text + 0.25 * Math.min(1, Math.log10(1 + Math.max(0, popularity)) / 3);
}

/** Merges ranked lists keyed by `key`, keeping the highest score per key. */
export function mergeRanked<T>(lists: Scored<T>[][], key: (t: T) => string): T[] {
  const best = new Map<string, Scored<T>>();
  for (const list of lists) {
    for (const s of list) {
      const k = key(s.item);
      const prev = best.get(k);
      if (!prev || s.score > prev.score) best.set(k, s);
    }
  }
  return [...best.values()].sort((a, b) => b.score - a.score).map((s) => s.item);
}
