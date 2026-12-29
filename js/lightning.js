// Lightning tiles are stored as string sentinels beside numeric equipment types.
export const HORIZONTAL_LIGHTNING = "lightning-horizontal";
export const VERTICAL_LIGHTNING = "lightning-vertical";

export function isLightningTile(tile) {
  return tile === HORIZONTAL_LIGHTNING || tile === VERTICAL_LIGHTNING;
}

export function getLightningDirection(tile) {
  if (tile === HORIZONTAL_LIGHTNING) return "horizontal";
  if (tile === VERTICAL_LIGHTNING) return "vertical";
  return null;
}

/**
 * Collect one Lightning beam. Fixed obstacles block its path. An Energy
 * Barrier takes a direct hit and then stops the beam; a Stone Block stops it
 * without damage. The Lightning tile itself is included so it is consumed.
 */
export function collectLightningBeam(board, lightning, obstacles = null, protectedCellKeys = new Set()) {
  const direction = getLightningDirection(board[lightning.row]?.[lightning.column]);
  if (!direction || obstacles?.[lightning.row]?.[lightning.column]) {
    return { direction: null, cells: [], barrierCells: [] };
  }

  const cells = new Map();
  const barrierCells = new Map();
  const addTile = (row, column) => {
    const key = `${row},${column}`;
    if (board[row]?.[column] == null || protectedCellKeys.has(key)) return;
    cells.set(key, { row, column });
  };

  addTile(lightning.row, lightning.column);
  const offsets = direction === "horizontal" ? [[0, -1], [0, 1]] : [[-1, 0], [1, 0]];

  offsets.forEach(([rowOffset, columnOffset]) => {
    let row = lightning.row + rowOffset;
    let column = lightning.column + columnOffset;

    while (row >= 0 && row < board.length && column >= 0 && column < (board[row]?.length ?? 0)) {
      const obstacle = obstacles?.[row]?.[column];
      if (obstacle) {
        if (obstacle.type === "energy-barrier") {
          barrierCells.set(`${row},${column}`, { row, column });
        }
        break;
      }

      addTile(row, column);
      row += rowOffset;
      column += columnOffset;
    }
  });

  return {
    direction,
    cells: [...cells.values()],
    barrierCells: [...barrierCells.values()],
  };
}
