const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/';

export type ImageSize = 'w92' | 'w185' | 'w342' | 'w500' | 'w780' | 'original';

/** TMDB paths start with "/"; personal titles may store an absolute URL instead. */
export function imageUrl(path: string | null | undefined, size: ImageSize = 'w342'): string | null {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  return `${TMDB_IMAGE_BASE}${size}${path}`;
}
