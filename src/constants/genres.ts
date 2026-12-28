// TMDB genre ids are stable. Movie and TV use different ids for some genres,
// so the filter groups them under one label and sends every id of the group.

export interface GenreGroup {
  key: string;
  ids: number[];
  tr: string;
  en: string;
}

export const GENRE_GROUPS: GenreGroup[] = [
  { key: 'action', ids: [28, 10759], tr: 'Aksiyon', en: 'Action' },
  { key: 'adventure', ids: [12, 10759], tr: 'Macera', en: 'Adventure' },
  { key: 'animation', ids: [16], tr: 'Animasyon', en: 'Animation' },
  { key: 'comedy', ids: [35], tr: 'Komedi', en: 'Comedy' },
  { key: 'crime', ids: [80], tr: 'Suç', en: 'Crime' },
  { key: 'documentary', ids: [99], tr: 'Belgesel', en: 'Documentary' },
  { key: 'drama', ids: [18], tr: 'Dram', en: 'Drama' },
  { key: 'family', ids: [10751], tr: 'Aile', en: 'Family' },
  { key: 'kids', ids: [10762], tr: 'Çocuk', en: 'Kids' },
  { key: 'fantasy', ids: [14, 10765], tr: 'Fantastik', en: 'Fantasy' },
  { key: 'history', ids: [36], tr: 'Tarih', en: 'History' },
  { key: 'horror', ids: [27], tr: 'Korku', en: 'Horror' },
  { key: 'music', ids: [10402], tr: 'Müzik', en: 'Music' },
  { key: 'mystery', ids: [9648], tr: 'Gizem', en: 'Mystery' },
  { key: 'romance', ids: [10749], tr: 'Romantik', en: 'Romance' },
  { key: 'scifi', ids: [878, 10765], tr: 'Bilim Kurgu', en: 'Science Fiction' },
  { key: 'thriller', ids: [53], tr: 'Gerilim', en: 'Thriller' },
  { key: 'war', ids: [10752, 10768], tr: 'Savaş', en: 'War' },
  { key: 'western', ids: [37], tr: 'Western', en: 'Western' },
  { key: 'reality', ids: [10764], tr: 'Reality', en: 'Reality' },
  { key: 'soap', ids: [10766], tr: 'Pembe Dizi', en: 'Soap' },
  { key: 'talk', ids: [10767], tr: 'Talk Show', en: 'Talk' },
  { key: 'news', ids: [10763], tr: 'Haber', en: 'News' },
  { key: 'tvmovie', ids: [10770], tr: 'TV Filmi', en: 'TV Movie' },
];

const NAME_BY_ID = new Map<number, GenreGroup>();
for (const g of GENRE_GROUPS) for (const id of g.ids) if (!NAME_BY_ID.has(id)) NAME_BY_ID.set(id, g);

export function genreNames(ids: number[], lang: string): string[] {
  const names = ids.map((id) => NAME_BY_ID.get(id)).filter((g): g is GenreGroup => Boolean(g));
  return [...new Set(names.map((g) => (lang.startsWith('tr') ? g.tr : g.en)))];
}

export const ORIGINAL_LANGUAGES = ['tr', 'en', 'ko', 'ja', 'es', 'fr', 'de', 'it', 'hi', 'zh', 'ru', 'pt', 'sv', 'da', 'fa', 'ar'];
