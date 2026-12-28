const GAP = 4;

/** Half-star rating (0.5-5) under a touch at `x` px from the left edge of a row of 5 stars. */
export function ratingFromX(x: number, size: number): number {
  const slot = size + GAP;
  const i = Math.max(0, Math.min(4, Math.floor(x / slot)));
  const inLeftHalf = x - i * slot <= size / 2;
  return i + (inLeftHalf ? 0.5 : 1);
}

export const STAR_GAP = GAP;
