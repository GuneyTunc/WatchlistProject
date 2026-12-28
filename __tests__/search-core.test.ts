import {
  classifyKind,
  discoverTypes,
  mapTmdbResult,
  matchesFilters,
  mergeRanked,
  normalizeQuery,
  parseExternalId,
  textScore,
} from '../supabase/functions/_shared/search-core';

describe('parseExternalId', () => {
  it('detects bare IMDb ids and IMDb URLs', () => {
    expect(parseExternalId('tt1375666')).toEqual({ kind: 'imdb', imdbId: 'tt1375666' });
    expect(parseExternalId('https://www.imdb.com/title/tt0903747/?ref_=nv')).toEqual({ kind: 'imdb', imdbId: 'tt0903747' });
    expect(parseExternalId('  TT0111161 ')).toEqual({ kind: 'imdb', imdbId: 'tt0111161' });
  });

  it('detects TMDB movie and tv URLs', () => {
    expect(parseExternalId('https://www.themoviedb.org/tv/1396-breaking-bad')).toEqual({ kind: 'tmdb', tmdbType: 'tv', tmdbId: 1396 });
    expect(parseExternalId('themoviedb.org/movie/27205')).toEqual({ kind: 'tmdb', tmdbType: 'movie', tmdbId: 27205 });
  });

  it('ignores normal text', () => {
    expect(parseExternalId('inception')).toBeNull();
    expect(parseExternalId('tt12')).toBeNull();
  });
});

describe('normalizeQuery', () => {
  it('folds Turkish characters and case', () => {
    expect(normalizeQuery('KURULUŞ Osman')).toBe('kurulus osman');
    expect(normalizeQuery('İstanbul Işıkları')).toBe('istanbul isiklari');
    expect(normalizeQuery('  Çağan   Ünlü  ')).toBe('cagan unlu');
  });
});

describe('classifyKind', () => {
  it('maps TMDB types and genres to app kinds', () => {
    expect(classifyKind('movie', [18])).toBe('movie');
    expect(classifyKind('movie', [99])).toBe('documentary');
    expect(classifyKind('tv', [18])).toBe('series');
    expect(classifyKind('tv', [18], 'Miniseries')).toBe('miniseries');
    expect(classifyKind('tv', [99])).toBe('documentary');
  });
});

describe('mapTmdbResult', () => {
  it('maps a multi-search tv result', () => {
    const t = mapTmdbResult({
      media_type: 'tv',
      id: 1,
      name: 'Kuruluş: Osman',
      original_name: 'Kuruluş: Osman',
      first_air_date: '2019-11-20',
      genre_ids: [18, 10759],
      origin_country: ['TR'],
      original_language: 'tr',
      vote_average: 7.04,
      vote_count: 120,
      popularity: 55,
    });
    expect(t).toMatchObject({ tmdb_type: 'tv', kind: 'series', year: 2019, tmdb_rating: 7, origin_countries: ['TR'] });
  });

  it('rejects people and incomplete rows', () => {
    expect(mapTmdbResult({ media_type: 'person', id: 2, name: 'X' })).toBeNull();
    expect(mapTmdbResult({ media_type: 'movie', id: 3 })).toBeNull();
  });

  it('treats unrated titles as having no rating', () => {
    expect(mapTmdbResult({ id: 4, title: 'A', vote_average: 0, vote_count: 0 }, 'movie')?.tmdb_rating).toBeNull();
  });
});

describe('filters', () => {
  const doc = { kind: 'documentary' as const, genre_ids: [99], year: 2016, original_language: 'en' };
  it('applies kind, genre, year and language', () => {
    expect(matchesFilters(doc, { kinds: ['documentary'] })).toBe(true);
    expect(matchesFilters(doc, { kinds: ['movie'] })).toBe(false);
    expect(matchesFilters(doc, { genreIds: [18, 99] })).toBe(true);
    expect(matchesFilters(doc, { yearFrom: 2017 })).toBe(false);
    expect(matchesFilters(doc, { yearTo: 2016 })).toBe(true);
    expect(matchesFilters(doc, { language: 'tr' })).toBe(false);
  });

  it('picks discover endpoints for kinds', () => {
    expect(discoverTypes(undefined)).toEqual(['movie', 'tv']);
    expect(discoverTypes(['miniseries'])).toEqual(['tv']);
    expect(discoverTypes(['documentary']).sort()).toEqual(['movie', 'tv']);
  });
});

describe('ranking', () => {
  it('prefers exact, then prefix, then partial matches', () => {
    const exact = textScore('dark', 'Dark');
    const prefix = textScore('dark', 'Dark Waters');
    const partial = textScore('dark knight', 'The Dark');
    expect(exact).toBeGreaterThan(prefix);
    expect(prefix).toBeGreaterThan(partial);
    expect(textScore('osman', 'Kuruluş', 'Kuruluş: Osman')).toBeGreaterThan(0.5);
  });

  it('merges lists keeping the best score per key', () => {
    const merged = mergeRanked(
      [
        [{ item: { k: 'a', src: 'remote' }, score: 0.4 }, { item: { k: 'b', src: 'remote' }, score: 0.9 }],
        [{ item: { k: 'a', src: 'local' }, score: 0.95 }],
      ],
      (x) => x.k,
    );
    expect(merged.map((m) => `${m.k}:${m.src}`)).toEqual(['a:local', 'b:remote']);
  });
});
