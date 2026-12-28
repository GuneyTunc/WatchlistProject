// Title detail: serves the cached catalog row, refreshing it from TMDB/OMDb when stale.
// For series it also caches every season and episode so progress tracking is pure SQL.
import { admin, userClient } from '../_shared/clients.ts';
import { HttpError, serve } from '../_shared/http.ts';
import { imdbRating } from '../_shared/omdb.ts';
import { classifyKind, mapTmdbResult, type TmdbType, yearOf } from '../_shared/search-core.ts';
import { DEFAULT_LANGUAGE, FALLBACK_LANGUAGE, tmdb, WATCH_REGION } from '../_shared/tmdb.ts';

const DETAIL_TTL_MS = 7 * 24 * 3600 * 1000;
// OMDb free tier is 1000 requests/day, so IMDb ratings refresh weekly at most.
const IMDB_TTL_MS = 7 * 24 * 3600 * 1000;
const TOP_CAST = 15;
const SEASONS_PER_REQUEST = 20; // TMDB append_to_response limit
const CREW_JOBS = new Set(['Director', 'Screenplay', 'Writer', 'Novel', 'Original Music Composer', 'Director of Photography']);

// deno-lint-ignore no-explicit-any
type Raw = Record<string, any>;

serve(async (body, req) => {
  const { client } = await userClient(req);
  const force = body.force === true;

  let row: Raw | null = null;
  if (typeof body.id === 'string') {
    const { data, error } = await client.from('titles').select('*').eq('id', body.id).maybeSingle();
    if (error) throw error;
    row = data;
  } else if ((body.tmdbType === 'movie' || body.tmdbType === 'tv') && Number.isInteger(body.tmdbId)) {
    const { data, error } = await admin
      .from('titles')
      .select('*')
      .eq('source', 'tmdb')
      .eq('tmdb_type', body.tmdbType)
      .eq('tmdb_id', body.tmdbId)
      .maybeSingle();
    if (error) throw error;
    row = data ?? (await insertStub(body.tmdbType as TmdbType, body.tmdbId as number));
  }
  if (!row) throw new HttpError(404, 'not_found');

  if (row.source === 'tmdb') {
    const stale = !row.detail_fetched_at || Date.now() - Date.parse(row.detail_fetched_at) > DETAIL_TTL_MS;
    if (stale || force) row = await refreshFromTmdb(row);
    const imdbStale = !row.imdb_fetched_at || Date.now() - Date.parse(row.imdb_fetched_at) > IMDB_TTL_MS;
    if (row.imdb_id && (imdbStale || force)) row = await refreshImdb(row);
  }

  const [{ data: seasons }, { data: stats }] = await Promise.all([
    admin.from('seasons').select('*').eq('title_id', row.id).order('season_number'),
    admin.from('title_stats').select('*').eq('title_id', row.id).maybeSingle(),
  ]);
  return { title: row, seasons: seasons ?? [], stats: stats ?? null };
});

async function insertStub(type: TmdbType, id: number): Promise<Raw> {
  const r = await tmdb(`/${type}/${id}`, { language: DEFAULT_LANGUAGE });
  const light = mapTmdbResult(r, type);
  if (!light) throw new HttpError(404, 'not_found');
  const { data, error } = await admin
    .from('titles')
    .upsert(light, { onConflict: 'source,tmdb_type,tmdb_id' })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

async function refreshFromTmdb(row: Raw): Promise<Raw> {
  const type = row.tmdb_type as TmdbType;
  const d = await tmdb(`/${type}/${row.tmdb_id}`, {
    language: DEFAULT_LANGUAGE,
    append_to_response: 'credits,alternative_titles,translations,watch/providers,external_ids',
  });

  const translations: Raw[] = d.translations?.translations ?? [];
  const en = translations.find((t) => `${t.iso_639_1}-${t.iso_3166_1}` === FALLBACK_LANGUAGE)?.data;
  const genreIds: number[] = (d.genres ?? []).map((g: Raw) => g.id);
  const date: string | null = (type === 'movie' ? d.release_date : d.first_air_date) || null;
  const runtime: number | null = type === 'movie'
    ? d.runtime || null
    : d.episode_run_time?.[0] ?? d.last_episode_to_air?.runtime ?? null;

  const crew = type === 'tv'
    ? (d.created_by ?? []).map((c: Raw) => ({ id: c.id, name: c.name, job: 'Creator' }))
    : [];
  for (const c of d.credits?.crew ?? []) {
    if (CREW_JOBS.has(c.job) && !crew.some((x: Raw) => x.id === c.id && x.job === c.job)) {
      crew.push({ id: c.id, name: c.name, job: c.job });
    }
  }

  const tr = d['watch/providers']?.results?.[WATCH_REGION];
  const pick = (list: Raw[] | undefined) =>
    (list ?? []).map((p) => ({ id: p.provider_id, name: p.provider_name, logo_path: p.logo_path }));

  const update = {
    kind: classifyKind(type, genreIds, d.type),
    title: (type === 'movie' ? d.title : d.name) || row.title,
    original_title: (type === 'movie' ? d.original_title : d.original_name) ?? row.original_title,
    overview: d.overview || en?.overview || null,
    year: yearOf(date),
    release_date: date,
    runtime,
    poster_path: d.poster_path ?? row.poster_path,
    backdrop_path: d.backdrop_path ?? row.backdrop_path,
    genre_ids: genreIds,
    origin_countries: d.origin_country ?? (d.production_countries ?? []).map((c: Raw) => c.iso_3166_1),
    original_language: d.original_language ?? null,
    tmdb_rating: d.vote_count > 0 ? Math.round(d.vote_average * 10) / 10 : null,
    tmdb_vote_count: d.vote_count ?? null,
    popularity: d.popularity ?? row.popularity,
    imdb_id: (type === 'movie' ? d.imdb_id : d.external_ids?.imdb_id) || null,
    number_of_seasons: d.number_of_seasons ?? null,
    number_of_episodes: d.number_of_episodes ?? null,
    status: d.status ?? null,
    credits: {
      cast: (d.credits?.cast ?? []).slice(0, TOP_CAST).map((c: Raw) => ({
        id: c.id,
        name: c.name,
        character: c.character ?? null,
        profile_path: c.profile_path ?? null,
      })),
      crew,
    },
    providers: tr
      ? { link: tr.link ?? null, flatrate: pick(tr.flatrate), rent: pick(tr.rent), buy: pick(tr.buy) }
      : null,
    detail_fetched_at: new Date().toISOString(),
  };

  const { data, error } = await admin.from('titles').update(update).eq('id', row.id).select('*').single();
  if (error) throw error;

  await saveAliases(row.id, d, translations, type);
  if (type === 'tv') await saveSeasons(row.id, row.tmdb_id, d.seasons ?? []);
  return data;
}

async function saveAliases(titleId: string, d: Raw, translations: Raw[], type: TmdbType) {
  const alt: Raw[] = type === 'movie' ? d.alternative_titles?.titles ?? [] : d.alternative_titles?.results ?? [];
  const aliases = new Map<string, string | null>();
  for (const a of alt) if (a.title) aliases.set(a.title, a.iso_3166_1?.toLowerCase() ?? null);
  for (const t of translations) {
    const name = type === 'movie' ? t.data?.title : t.data?.name;
    if (name) aliases.set(name, t.iso_639_1 ?? null);
  }
  if (!aliases.size) return;
  const rows = [...aliases].map(([alias, lang]) => ({ title_id: titleId, alias, lang }));
  const { error } = await admin.from('title_aliases').upsert(rows, { onConflict: 'title_id,alias' });
  if (error) console.error('aliases', error);
}

async function saveSeasons(titleId: string, tmdbId: number, seasons: Raw[]) {
  if (!seasons.length) return;
  const { error } = await admin.from('seasons').upsert(
    seasons.map((s) => ({
      title_id: titleId,
      season_number: s.season_number,
      name: s.name ?? null,
      episode_count: s.episode_count ?? 0,
      air_date: s.air_date || null,
      poster_path: s.poster_path ?? null,
    })),
    { onConflict: 'title_id,season_number' },
  );
  if (error) throw error;

  const numbers: number[] = seasons.map((s) => s.season_number);
  for (let i = 0; i < numbers.length; i += SEASONS_PER_REQUEST) {
    const chunk = numbers.slice(i, i + SEASONS_PER_REQUEST);
    const d = await tmdb(`/tv/${tmdbId}`, {
      language: DEFAULT_LANGUAGE,
      append_to_response: chunk.map((n) => `season/${n}`).join(','),
    });
    const episodes = chunk.flatMap((n) =>
      (d[`season/${n}`]?.episodes ?? []).map((e: Raw) => ({
        title_id: titleId,
        season_number: n,
        episode_number: e.episode_number,
        name: e.name ?? null,
        overview: e.overview || null,
        air_date: e.air_date || null,
        runtime: e.runtime ?? null,
        still_path: e.still_path ?? null,
      }))
    );
    if (episodes.length) {
      const { error: e2 } = await admin
        .from('episodes')
        .upsert(episodes, { onConflict: 'title_id,season_number,episode_number' });
      if (e2) throw e2;
    }
  }
}

async function refreshImdb(row: Raw): Promise<Raw> {
  const r = await imdbRating(row.imdb_id);
  const { data, error } = await admin
    .from('titles')
    .update({
      imdb_rating: r?.rating ?? row.imdb_rating,
      imdb_votes: r?.votes ?? row.imdb_votes,
      imdb_fetched_at: new Date().toISOString(),
    })
    .eq('id', row.id)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}
