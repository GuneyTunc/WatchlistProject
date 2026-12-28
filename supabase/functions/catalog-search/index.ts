// Catalog search: local fuzzy catalog + TMDB, merged and cached.
// Actions: search (text, filters, pasted IMDb/TMDB link), trending, person, providers, localize (titles in another language).
import { CARD_COLUMNS, type CardRow, ensureCatalog, tmdbKey } from '../_shared/catalog.ts';
import { userClient } from '../_shared/clients.ts';
import { HttpError, serve } from '../_shared/http.ts';
import {
  discoverTypes,
  hasFilters,
  type Kind,
  type LightTitle,
  mapPerson,
  mapTmdbResult,
  matchesFilters,
  mergeRanked,
  normalizeQuery,
  parseExternalId,
  type Person,
  rankScore,
  type Scored,
  type SearchFilters,
  textScore,
  type TmdbType,
} from '../_shared/search-core.ts';
import { DEFAULT_LANGUAGE, tmdb, WATCH_REGION } from '../_shared/tmdb.ts';

const LOCAL_LIMIT = 20;
const MAX_PEOPLE = 6;
const MIN_RESULTS_BEFORE_RETRY = 5;
const MAX_LOCALIZE = 50;

interface SearchResponse {
  results: CardRow[];
  people: Person[];
  page: number;
  totalPages: number;
}

serve(async (body, req) => {
  const { client } = await userClient(req);
  const action = (body.action as string) ?? 'search';
  const language = /^[a-z]{2}-[A-Z]{2}$/.test(String(body.language)) ? String(body.language) : DEFAULT_LANGUAGE;
  const page = Math.max(1, Math.min(500, Number(body.page) || 1));

  switch (action) {
    case 'search':
      return await search(client, String(body.query ?? ''), (body.filters ?? {}) as SearchFilters, page, language);
    case 'trending':
      return await trending(page, language);
    case 'person':
      return await personCredits(Number(body.personId), language);
    case 'providers':
      return await providers(language);
    case 'localize':
      return await localize(client, body.ids, language);
    default:
      throw new HttpError(400, 'unknown_action');
  }
});

// deno-lint-ignore no-explicit-any
type Client = any;

async function search(
  client: Client,
  query: string,
  filters: SearchFilters,
  page: number,
  language: string,
): Promise<SearchResponse> {
  const q = query.trim();
  if (!q) {
    return hasFilters(filters) ? await discover(filters, page, language) : await trending(page, language);
  }

  const ref = parseExternalId(q);
  if (ref) return { results: await lookupExternal(ref, language), people: [], page: 1, totalPages: 1 };

  const [remote, local] = await Promise.all([
    tmdbTextSearch(q, page, language),
    page === 1 ? localSearch(client, q) : Promise.resolve([] as Scored<CardRow>[]),
  ]);

  const remoteTitles = remote.titles.filter((t) => matchesFilters(t, filters));
  const cached = await ensureCatalog(remoteTitles);
  const byKey = new Map(cached.map((c) => [tmdbKey(c), c]));
  const remoteScored: Scored<CardRow>[] = remoteTitles
    .map((t) => byKey.get(tmdbKey(t)))
    .filter((c): c is CardRow => Boolean(c))
    .map((c) => ({ item: c, score: rankScore(textScore(q, c.title, c.original_title), c.popularity) }));

  // Card rows carry no original language, so that filter only applies to TMDB results.
  const localScored = local.filter((s) =>
    matchesFilters({ ...s.item, kind: s.item.kind as Kind, original_language: null }, { ...filters, language: undefined })
  );

  const results = mergeRanked([remoteScored, localScored], (c) => c.source === 'tmdb' ? tmdbKey(c) : c.id);
  return { results, people: page === 1 ? remote.people : [], page, totalPages: remote.totalPages };
}

async function tmdbTextSearch(q: string, page: number, language: string) {
  const run = (query: string) => tmdb('/search/multi', { query, page, language, include_adult: false });
  let data = await run(q);
  // Accent-free retry helps when the user types "kurulus" for "Kuruluş" and TMDB is strict.
  const folded = normalizeQuery(q);
  if (page === 1 && data.results.length < MIN_RESULTS_BEFORE_RETRY && folded !== q.toLowerCase()) {
    const alt = await run(folded);
    data = { ...alt, results: [...data.results, ...alt.results] };
  }
  const titles: LightTitle[] = [];
  const people: Person[] = [];
  for (const r of data.results) {
    if (r.media_type === 'person') {
      if (people.length < MAX_PEOPLE && !people.some((p) => p.id === r.id)) people.push(mapPerson(r));
    } else {
      const t = mapTmdbResult(r);
      if (t) titles.push(t);
    }
  }
  return { titles, people, totalPages: Math.min(500, data.total_pages ?? 1) };
}

async function localSearch(client: Client, q: string): Promise<Scored<CardRow>[]> {
  const { data: hits, error } = await client.rpc('search_local_titles', { q, max_results: LOCAL_LIMIT });
  if (error) throw error;
  if (!hits?.length) return [];
  const { data: rows, error: e2 } = await client
    .from('titles')
    .select(CARD_COLUMNS)
    .in('id', hits.map((h: { id: string }) => h.id));
  if (e2) throw e2;
  const score = new Map<string, number>(hits.map((h: { id: string; score: number }) => [h.id, h.score]));
  return (rows as CardRow[]).map((r) => ({
    item: r,
    // Trigram similarity catches typos; textScore rewards exact/prefix matches.
    score: rankScore(Math.max(score.get(r.id) ?? 0, textScore(q, r.title, r.original_title)), r.popularity),
  }));
}

async function lookupExternal(ref: NonNullable<ReturnType<typeof parseExternalId>>, language: string) {
  if (ref.kind === 'imdb') {
    const found = await tmdb(`/find/${ref.imdbId}`, { external_source: 'imdb_id', language });
    const titles = [
      ...found.movie_results.map((r: unknown) => mapTmdbResult(r as Record<string, unknown>, 'movie')),
      ...found.tv_results.map((r: unknown) => mapTmdbResult(r as Record<string, unknown>, 'tv')),
    ].filter((t): t is LightTitle => Boolean(t));
    return await ensureCatalog(titles);
  }
  const r = await tmdb(`/${ref.tmdbType}/${ref.tmdbId}`, { language });
  const t = mapTmdbResult(r, ref.tmdbType);
  return t ? await ensureCatalog([t]) : [];
}

async function discover(filters: SearchFilters, page: number, language: string): Promise<SearchResponse> {
  const types = discoverTypes(filters.kinds);
  const onlyDocs = Boolean(filters.kinds?.length) && filters.kinds!.every((k) => k === 'documentary');
  const excludeDocs = Boolean(filters.kinds?.length) && !filters.kinds!.includes('documentary');
  const genres = filters.genreIds ?? [];

  const responses = await Promise.all(types.map((type) => {
    const dateKey = type === 'movie' ? 'primary_release_date' : 'first_air_date';
    return tmdb(`/discover/${type}`, {
      language,
      page,
      include_adult: false,
      sort_by: 'popularity.desc',
      with_genres: onlyDocs ? [99, ...genres].join(',') : genres.join('|'),
      without_genres: excludeDocs ? '99' : undefined,
      [`${dateKey}.gte`]: filters.yearFrom ? `${filters.yearFrom}-01-01` : undefined,
      [`${dateKey}.lte`]: filters.yearTo ? `${filters.yearTo}-12-31` : undefined,
      with_original_language: filters.language,
      with_watch_providers: filters.providerIds?.join('|'),
      watch_region: filters.providerIds?.length ? WATCH_REGION : undefined,
      'with_runtime.lte': filters.runtimeMax,
    }).then((d) => ({ type, d }));
  }));

  const titles = responses
    .flatMap(({ type, d }) => d.results.map((r: Record<string, unknown>) => mapTmdbResult(r, type as TmdbType)))
    .filter((t): t is LightTitle => Boolean(t))
    .filter((t) => matchesFilters(t, { kinds: filters.kinds }))
    .sort((a, b) => b.popularity - a.popularity);

  return {
    results: await ensureCatalog(titles),
    people: [],
    page,
    totalPages: Math.min(500, Math.max(...responses.map((r) => r.d.total_pages ?? 1))),
  };
}

// Movies and TV are fetched separately (rather than /trending/all) so each category gets a full page;
// the app groups the result by kind (movies, series, documentaries).
async function trending(page: number, language: string): Promise<SearchResponse> {
  const types = ['movie', 'tv'] as const;
  const data = await Promise.all(types.map((type) => tmdb(`/trending/${type}/week`, { language, page })));
  const titles = data
    .flatMap((d, i) => d.results.map((r: Record<string, unknown>) => mapTmdbResult(r, types[i])))
    .filter(Boolean) as LightTitle[];
  const cards = await ensureCatalog(titles.sort((a, b) => b.popularity - a.popularity));
  return { results: cards, people: [], page, totalPages: Math.min(500, Math.max(...data.map((d) => d.total_pages ?? 1))) };
}

async function personCredits(personId: number, language: string) {
  if (!Number.isInteger(personId) || personId <= 0) throw new HttpError(400, 'invalid_person');
  const [person, credits] = await Promise.all([
    tmdb(`/person/${personId}`, { language }),
    tmdb(`/person/${personId}/combined_credits`, { language }),
  ]);
  const titles = [...credits.cast, ...credits.crew]
    .map((r: Record<string, unknown>) => mapTmdbResult(r))
    .filter((t): t is LightTitle => Boolean(t))
    .sort((a, b) => b.popularity - a.popularity);
  return {
    person: {
      id: person.id,
      name: person.name,
      profile_path: person.profile_path ?? null,
      biography: person.biography || null,
      known_for_department: person.known_for_department ?? null,
    },
    results: await ensureCatalog(titles),
  };
}

/**
 * Names of cached catalog titles in `language`, straight from TMDB. The catalog keeps one stored
 * language (Turkish), so this is how the app shows other languages without storing every translation.
 */
async function localize(client: Client, ids: unknown, language: string) {
  const wanted = (Array.isArray(ids) ? ids : []).filter((i): i is string => typeof i === 'string').slice(0, MAX_LOCALIZE);
  if (!wanted.length) return { titles: {} };
  const { data, error } = await client.from('titles').select('id, tmdb_type, tmdb_id').eq('source', 'tmdb').in('id', wanted);
  if (error) throw error;
  const found = await Promise.all(
    (data as { id: string; tmdb_type: TmdbType; tmdb_id: number }[]).map(async (r) => {
      try {
        const d = await tmdb(`/${r.tmdb_type}/${r.tmdb_id}`, { language });
        return [r.id, r.tmdb_type === 'movie' ? d.title : d.name] as const;
      } catch {
        return null; // keep the stored name for this one
      }
    }),
  );
  return { titles: Object.fromEntries(found.filter((f) => f?.[1])) };
}

async function providers(language: string) {
  const d = await tmdb('/watch/providers/movie', { watch_region: WATCH_REGION, language });
  return {
    providers: (d.results as Array<Record<string, unknown>>)
      .map((p) => ({
        id: p.provider_id as number,
        name: p.provider_name as string,
        logo_path: (p.logo_path as string) ?? null,
        priority: ((p.display_priorities as Record<string, number> | undefined)?.[WATCH_REGION] ??
          (p.display_priority as number) ?? 999),
      }))
      .sort((a, b) => a.priority - b.priority)
      .slice(0, 30),
  };
}
