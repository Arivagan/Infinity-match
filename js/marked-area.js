function getCellKey({ row, column }) {
  return `${row},${column}`;
}

/** Create the starting positions for one level's marked target tiles. */
export function createMarkedCellSet(levelConfig) {
  const objective = levelConfig?.challenge?.objective;
  if (objective?.type !== "clear-area") return new Set();

  return new Set(objective.markedCells.map(getCellKey));
}

/** Move marked-tile identities with the same adjacent swap as their equipment. */
export function swapMarkedCells(markedCells, first, second) {
  const nextMarkedCells = new Set(markedCells);
  const firstKey = getCellKey(first);
  const secondKey = getCellKey(second);
  const firstWasMarked = nextMarkedCells.has(firstKey);
  const secondWasMarked = nextMarkedCells.has(secondKey);

  nextMarkedCells.delete(firstKey);
  nextMarkedCells.delete(secondKey);
  if (firstWasMarked) nextMarkedCells.add(secondKey);
  if (secondWasMarked) nextMarkedCells.add(firstKey);

  return nextMarkedCells;
}

/** Remove matched marked targets once and return the updated set and count. */
export function clearMarkedCells(markedCells, matchedCells) {
  const remainingMarkedCells = new Set(markedCells);
  let clearedCount = 0;

  matchedCells.forEach((cell) => {
    if (remainingMarkedCells.delete(getCellKey(cell))) clearedCount += 1;
  });

  return { markedCells: remainingMarkedCells, clearedCount };
}

/** Keep markers attached to falling tiles without marking refill tiles. */
export function moveMarkedCellsWithGravity(markedCells, fallingTiles) {
  const destinationBySource = new Map(
    fallingTiles.map(({ from, to }) => [getCellKey(from), getCellKey(to)]),
  );

  return new Set(
    [...markedCells].map((key) => destinationBySource.get(key) ?? key),
  );
}
