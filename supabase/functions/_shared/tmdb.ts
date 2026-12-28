import { HttpError } from './http.ts';

const TMDB_BASE = 'https://api.themoviedb.org/3';
const key = Deno.env.get('TMDB_API_KEY') ?? '';
// Accepts either a v4 read access token (JWT, sent as Bearer) or a v3 api_key.
const useBearer = key.startsWith('eyJ');

export const DEFAULT_LANGUAGE = 'tr-TR';
export const FALLBACK_LANGUAGE = 'en-US';
export const WATCH_REGION = 'TR';

type Params = Record<string, string | number | boolean | undefined | null>;

// deno-lint-ignore no-explicit-any
export async function tmdb<T = any>(path: string, params: Params = {}): Promise<T> {
  if (!key) throw new HttpError(500, 'TMDB_API_KEY is not set');
  const u = new URL(TMDB_BASE + path);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') u.searchParams.set(k, String(v));
  }
  if (!useBearer) u.searchParams.set('api_key', key);

  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(u, {
      headers: useBearer ? { Authorization: `Bearer ${key}`, accept: 'application/json' } : { accept: 'application/json' },
    });
    if (res.status === 429) {
      const wait = Number(res.headers.get('retry-after') ?? 1) * 1000;
      await new Promise((r) => setTimeout(r, wait));
      continue;
    }
    if (res.status === 404) throw new HttpError(404, 'not_found');
    if (!res.ok) throw new HttpError(502, `tmdb_${res.status}`);
    return await res.json();
  }
  throw new HttpError(503, 'tmdb_rate_limited');
}
