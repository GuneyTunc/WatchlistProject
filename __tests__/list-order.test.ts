import { positionForMove } from '../src/features/lists/order';

describe('positionForMove', () => {
  const p = [10, 20, 30, 40];

  it('moves to the top and the bottom', () => {
    expect(positionForMove(p, 2, 0)).toBe(9);
    expect(positionForMove(p, 1, 3)).toBe(41);
  });

  it('lands between the new neighbours', () => {
    expect(positionForMove(p, 0, 2)).toBe(35); // order becomes 20, 30, [x], 40
    expect(positionForMove(p, 3, 1)).toBe(15); // order becomes 10, [x], 20, 30
  });

  it('keeps the order for a drop in place', () => {
    const x = positionForMove(p, 1, 1);
    expect(x).toBeGreaterThan(10);
    expect(x).toBeLessThan(30);
  });
});
