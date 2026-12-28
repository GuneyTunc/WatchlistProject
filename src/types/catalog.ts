export type TmdbType = 'movie' | 'tv';
export type Kind = 'movie' | 'series' | 'miniseries' | 'documentary' | 'theatre' | 'special' | 'other';
export type WatchStatus = 'watching' | 'completed' | 'paused' | 'dropped';

export const KINDS: Kind[] = ['movie', 'series', 'miniseries', 'documentary', 'theatre', 'special', 'other'];
export const SERIES_KINDS: Kind[] = ['series', 'miniseries'];

/** Card columns returned by catalog-search (see supabase/functions/_shared/catalog.ts). */
export interface TitleCard {
  id: string;
  source: 'tmdb' | 'custom';
  tmdb_type: TmdbType | null;
  tmdb_id: number | null;
  kind: Kind;
  title: string;
  original_title: string | null;
  year: number | null;
  poster_path: string | null;
  tmdb_rating: number | null;
  imdb_rating: number | null;
  genre_ids: number[];
  popularity: number;
}

export interface ProviderRef {
  id: number;
  name: string;
  logo_path: string | null;
}

export interface TitleDetail extends TitleCard {
  imdb_id: string | null;
  overview: string | null;
  release_date: string | null;
  runtime: number | null;
  backdrop_path: string | null;
  origin_countries: string[];
  original_language: string | null;
  tmdb_vote_count: number | null;
  imdb_votes: number | null;
  number_of_seasons: number | null;
  number_of_episodes: number | null;
  status: string | null;
  owner_id: string | null;
  credits: {
    cast: { id: number; name: string; character: string | null; profile_path: string | null }[];
    crew: { id: number; name: string; job: string }[];
  } | null;
  providers: { link: string | null; flatrate: ProviderRef[]; rent: ProviderRef[]; buy: ProviderRef[] } | null;
}

export interface Season {
  title_id: string;
  season_number: number;
  name: string | null;
  episode_count: number;
  air_date: string | null;
  poster_path: string | null;
}

export interface Episode {
  id: string;
  title_id: string;
  season_number: number;
  episode_number: number;
  name: string | null;
  overview: string | null;
  air_date: string | null;
  runtime: number | null;
  still_path: string | null;
}

export interface TitleStats {
  title_id: string;
  avg_rating: number | null;
  rating_count: number;
  log_count: number;
}

export interface Person {
  id: number;
  name: string;
  profile_path: string | null;
  known_for_department: string | null;
  known_for: string[];
}

export interface SearchFilters {
  kinds?: Kind[];
  genreIds?: number[];
  yearFrom?: number;
  yearTo?: number;
  language?: string;
  providerIds?: number[];
  runtimeMax?: number;
}

export interface SearchPage {
  results: TitleCard[];
  people: Person[];
  page: number;
  totalPages: number;
}

export interface DiaryEntry {
  id: string;
  user_id: string;
  title_id: string;
  watched_on: string;
  rating: number | null;
  review: string | null;
  contains_spoilers: boolean;
  is_rewatch: boolean;
  created_at: string;
}

export interface UserTitle {
  user_id: string;
  title_id: string;
  status: WatchStatus | null;
  rating: number | null;
  liked: boolean;
}

export interface List {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  is_public: boolean;
  is_watchlist: boolean;
  created_at: string;
}

export interface ListItem {
  list_id: string;
  title_id: string;
  position: number;
  note: string | null;
  added_at: string;
}

export interface Profile {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  locale: string;
}
