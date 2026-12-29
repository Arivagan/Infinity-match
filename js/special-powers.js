import { collectEnergyBombExplosion, isEnergyBomb } from "./energy-bomb.js";
import { collectLightningBeam, isLightningTile } from "./lightning.js";

/** Resolve a bounded chain of bombs and Lightning reached by their clear areas. */
export function collectSpecialPowerEffects(
  board,
  initialSpecials = [],
  obstacles = null,
  protectedCellKeys = new Set(),
) {
  const pending = [...initialSpecials];
  const queuedKeys = new Set(pending.map(({ row, column }) => `${row},${column}`));
  const visitedKeys = new Set();
  const cells = new Map();
  const detonatedBombs = new Map();
  const triggeredLightnings = new Map();
  const beams = [];
  const directBarrierCells = new Map();

  function queueSpecialAt(cell) {
    const key = `${cell.row},${cell.column}`;
    const tile = board[cell.row]?.[cell.column];
    if (
      queuedKeys.has(key) ||
      visitedKeys.has(key) ||
      protectedCellKeys.has(key) ||
      obstacles?.[cell.row]?.[cell.column] ||
      (!isEnergyBomb(tile) && !isLightningTile(tile))
    ) return;

    pending.push({ row: cell.row, column: cell.column });
    queuedKeys.add(key);
  }

  while (pending.length > 0) {
    const special = pending.shift();
    const key = `${special.row},${special.column}`;
    queuedKeys.delete(key);
    if (visitedKeys.has(key) || protectedCellKeys.has(key)) continue;

    const tile = board[special.row]?.[special.column];
    if (isEnergyBomb(tile)) {
      const explosion = collectEnergyBombExplosion(board, [special], obstacles, protectedCellKeys);
      explosion.detonatedBombs.forEach((bomb) => {
        const bombKey = `${bomb.row},${bomb.column}`;
        visitedKeys.add(bombKey);
        detonatedBombs.set(bombKey, bomb);
      });
      explosion.cells.forEach((cell) => {
        cells.set(`${cell.row},${cell.column}`, cell);
        queueSpecialAt(cell);
      });
      continue;
    }

    if (!isLightningTile(tile)) continue;
    visitedKeys.add(key);
    const beam = collectLightningBeam(board, special, obstacles, protectedCellKeys);
    triggeredLightnings.set(key, { ...special, direction: beam.direction });
    beams.push({ ...special, direction: beam.direction, cells: beam.cells });
    beam.barrierCells.forEach((cell) => directBarrierCells.set(`${cell.row},${cell.column}`, cell));
    beam.cells.forEach((cell) => {
      cells.set(`${cell.row},${cell.column}`, cell);
      queueSpecialAt(cell);
    });
  }

  return {
    cells: [...cells.values()],
    detonatedBombs: [...detonatedBombs.values()],
    triggeredLightnings: [...triggeredLightnings.values()],
    beams,
    directBarrierCells: [...directBarrierCells.values()],
  };
}
