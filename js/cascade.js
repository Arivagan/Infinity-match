import {
  applyGravity,
  createBoardWithoutMatches,
  refillBoard,
  removeMatchedCells,
} from "./board.js";
import {
  findMatches,
  getUniqueMatchGroups,
  getUniqueMatchedCells,
} from "./matches.js";
import {
  damageEnergyBarriers,
  getAdjacentBarrierCells,
  removeDestroyedBarriers,
} from "./obstacles.js";
import { collectEnergyBombExplosion, ENERGY_BOMB, isEnergyBomb, isEquipmentTile } from "./energy-bomb.js";

// Allow the player's match plus 24 follow-up cascades before stabilizing.
const maxCascadeRounds = 25;

/**
 * Yield each resolve step so the UI can animate it before the next change.
 * The first match scores 100 points per tile; each automatic cascade adds
 * another 50 points per tile to that round's rate.
 */
export function* resolveCascadeSteps(
  board,
  firstMatches,
  equipmentCount,
  random = Math.random,
  obstacles = null,
  options = {},
) {
  let matches = firstMatches;
  let cascadeDepth = 0;
  let roundsResolved = 0;
  let pendingBombs = options.activatedBombs ?? [];

  while (matches.length > 0 || pendingBombs.length > 0) {
    // Replace a pathological endless chain with a fresh, match-free board.
    if (roundsResolved >= maxCascadeRounds) {
      const stableBoard = createBoardWithoutMatches(board.length, equipmentCount, random, obstacles);
      board.splice(0, board.length, ...stableBoard);
      yield { phase: "stabilize", cascadeDepth };
      return;
    }

    const matchGroups = getUniqueMatchGroups(matches);
    const allMatchedCells = getUniqueMatchedCells(matches);
    const createdBombs = [];

    matchGroups.forEach((group) => {
      if (group.cells.length < 4) return;

      const preferredPosition = cascadeDepth === 0 ? options.preferredBombPosition : null;
      let bombCell = preferredPosition && group.cells.some(
        ({ row, column }) => row === preferredPosition.row && column === preferredPosition.column,
      ) ? preferredPosition : null;

      if (!bombCell) {
        const center = group.cells.reduce(
          (point, cell) => ({ row: point.row + cell.row / group.cells.length, column: point.column + cell.column / group.cells.length }),
          { row: 0, column: 0 },
        );
        bombCell = group.cells.reduce((closest, cell) => {
          const distance = (cell.row - center.row) ** 2 + (cell.column - center.column) ** 2;
          const closestDistance = (closest.row - center.row) ** 2 + (closest.column - center.column) ** 2;
          return distance < closestDistance ? cell : closest;
        }, group.cells[0]);
      }

      const key = `${bombCell.row},${bombCell.column}`;
      if (createdBombs.some((bomb) => `${bomb.row},${bomb.column}` === key)) return;
      board[bombCell.row][bombCell.column] = ENERGY_BOMB;
      createdBombs.push({ row: bombCell.row, column: bombCell.column });
    });

    const protectedBombKeys = new Set(
      createdBombs.map(({ row, column }) => `${row},${column}`),
    );
    const matchClearCells = allMatchedCells.filter(
      ({ row, column }) => !protectedBombKeys.has(`${row},${column}`),
    );
    const explosion = collectEnergyBombExplosion(
      board,
      pendingBombs,
      obstacles,
      protectedBombKeys,
    );
    pendingBombs = [];

    const clearCellsByKey = new Map();
    [...matchClearCells, ...explosion.cells].forEach((cell) => {
      clearCellsByKey.set(`${cell.row},${cell.column}`, cell);
    });
    const matchedCells = [...clearCellsByKey.values()];
    const barrierSourcesByKey = new Map();
    allMatchedCells.forEach((cell) => {
      barrierSourcesByKey.set(`${cell.row},${cell.column}`, cell);
    });
    explosion.cells.forEach((cell) => {
      if (isEquipmentTile(board[cell.row][cell.column], equipmentCount)) {
        barrierSourcesByKey.set(`${cell.row},${cell.column}`, cell);
      }
    });
    const barrierCells = getAdjacentBarrierCells(obstacles, [...barrierSourcesByKey.values()]);
    const barrierDamage = damageEnergyBarriers(obstacles, barrierCells);
    const pointsPerTile = 100 + cascadeDepth * 50;
    const scoredTileCount = matchedCells.filter(
      ({ row, column }) => !isEnergyBomb(board[row][column]),
    ).length;

    // The caller highlights and animates these cells before removal happens.
    yield {
      phase: "clear",
      cascadeDepth,
      matchCountEarned: matchGroups.length,
      matchedCells,
      matchedGroupCells: allMatchedCells,
      createdBombs,
      detonatedBombs: explosion.detonatedBombs,
      explosionCells: explosion.cells,
      scoredTileCount,
      damagedBarriers: barrierDamage.damagedCells,
      destroyedBarriers: barrierDamage.destroyedCells,
      powerfulMatch: matches.length > 1 || allMatchedCells.length >= 4 || explosion.detonatedBombs.length > 0,
      pointsPerTile,
      pointsEarned: scoredTileCount * pointsPerTile,
    };

    removeMatchedCells(board, matchedCells, obstacles);
    removeDestroyedBarriers(obstacles);
    const fallingTiles = applyGravity(board, obstacles);
    yield { phase: "gravity", cascadeDepth, fallingTiles };

    const newTiles = refillBoard(board, equipmentCount, random, obstacles);
    yield { phase: "refill", cascadeDepth, newTiles };

    // Scan the whole board after refill; any runs become the next cascade.
    matches = findMatches(board, obstacles);
    roundsResolved += 1;
    cascadeDepth += 1;
  }
}
