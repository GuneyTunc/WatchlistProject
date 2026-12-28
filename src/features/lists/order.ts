/**
 * New `position` for the item dropped at index `to`, given the item positions in list order.
 * It lands between its new neighbours, so only the moved row has to be written.
 * shortcut: halving the gap loses float precision after ~50 drops between the same two rows; renumber then.
 */
export function positionForMove(positions: number[], from: number, to: number): number {
  const rest = positions.filter((_, i) => i !== from);
  const before = rest[to - 1];
  const after = rest[to];
  if (before === undefined) return (after ?? 0) - 1;
  if (after === undefined) return before + 1;
  return (before + after) / 2;
}
