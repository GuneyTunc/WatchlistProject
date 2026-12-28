const key = Deno.env.get('OMDB_API_KEY') ?? '';

export interface ImdbRating {
  rating: number | null;
  votes: number | null;
}

/** Returns null when OMDb is not configured or the lookup fails; IMDb data is optional enrichment. */
export async function imdbRating(imdbId: string): Promise<ImdbRating | null> {
  if (!key) return null;
  try {
    const res = await fetch(`https://www.omdbapi.com/?i=${encodeURIComponent(imdbId)}&apikey=${key}`);
    if (!res.ok) return null;
    const d = await res.json();
    if (d.Response !== 'True') return null;
    const rating = Number(d.imdbRating);
    const votes = Number(String(d.imdbVotes ?? '').replace(/,/g, ''));
    return {
      rating: Number.isFinite(rating) ? rating : null,
      votes: Number.isFinite(votes) ? votes : null,
    };
  } catch {
    return null;
  }
}
