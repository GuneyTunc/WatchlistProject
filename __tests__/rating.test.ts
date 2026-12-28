import { ratingFromX } from '../src/features/diary/rating';

describe('ratingFromX', () => {
  const size = 40; // slot = 44 with the 4px gap

  it('gives a half star on the left half of a star and a full star on the right', () => {
    expect(ratingFromX(5, size)).toBe(0.5);
    expect(ratingFromX(30, size)).toBe(1);
    expect(ratingFromX(44 + 5, size)).toBe(1.5);
    expect(ratingFromX(44 * 3 + 30, size)).toBe(4);
  });

  it('clamps touches outside the row', () => {
    expect(ratingFromX(-20, size)).toBe(0.5);
    expect(ratingFromX(999, size)).toBe(5);
  });
});
