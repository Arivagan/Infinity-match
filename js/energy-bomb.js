// Special tiles use a string sentinel so ordinary equipment indexes stay numeric.
export const ENERGY_BOMB = "energy-bomb";

export function isEnergyBomb(tile) {
  return tile === ENERGY_BOMB;
}

export function isEquipmentTile(tile, equipmentCount) {
  return Number.isInteger(tile) && tile >= 0 && tile < equipmentCount;
}

/**
 * Collect a bomb and every bomb reached by its 3x3 blast. Obstacles and board
 * edges stop a cell from being included; every bomb is visited at most once.
 */
export function collectEnergyBombExplosion(
  board,
  initialBombs,
  obstacles = null,
  protectedBombKeys = new Set(),
) {
  const queue = [...initialBombs];
  const visitedBombs = new Set();
  const affectedCells = new Map();
  const detonatedBombs = [];

  while (queue.length > 0) {
    const bomb = queue.shift();
    const bombKey = `${bomb.row},${bomb.column}`;
    if (
      visitedBombs.has(bombKey) ||
      protectedBombKeys.has(bombKey) ||
      obstacles?.[bomb.row]?.[bomb.column] ||
      !isEnergyBomb(board[bomb.row]?.[bomb.column])
    ) continue;

    visitedBombs.add(bombKey);
    detonatedBombs.push({ row: bomb.row, column: bomb.column });

    for (let row = bomb.row - 1; row <= bomb.row + 1; row += 1) {
      for (let column = bomb.column - 1; column <= bomb.column + 1; column += 1) {
        if (
          row < 0 ||
          row >= board.length ||
          column < 0 ||
          column >= (board[row]?.length ?? 0) ||
          obstacles?.[row]?.[column] ||
          board[row][column] == null
        ) continue;

        const key = `${row},${column}`;
        if (protectedBombKeys.has(key)) continue;
        affectedCells.set(key, { row, column });
        if (isEnergyBomb(board[row][column])) {
          queue.push({ row, column });
        }
      }
    }
  }

  return {
    cells: [...affectedCells.values()],
    detonatedBombs,
  };
}
