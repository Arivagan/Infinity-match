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
import { ENERGY_BOMB, isEquipmentTile } from "./energy-bomb.js";
import { HORIZONTAL_LIGHTNING, VERTICAL_LIGHTNING } from "./lightning.js";
import { collectSpecialPowerEffects } from "./special-powers.js";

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
  let pendingSpecials = options.activatedSpecials ?? [
    ...(options.activatedBombs ?? []),
    ...(options.activatedLightnings ?? []),
  ];

  while (matches.length > 0 || pendingSpecials.length > 0) {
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
    const createdLightnings = [];

    matchGroups.forEach((group) => {
      const groupKeys = new Set(group.cells.map(({ row, column }) => `${row},${column}`));
      const straightLightningMatches = matches.filter((match) =>
        match.type === group.type &&
        match.cells.length >= 5 &&
        match.cells.every(({ row, column }) => groupKeys.has(`${row},${column}`)),
      );

      if (straightLightningMatches.length > 0) {
        // One qualifying straight run creates one Lightning, even at a crossing.
        const preferredPosition = cascadeDepth === 0
          ? options.preferredSpecialPosition ?? options.preferredBombPosition
          : null;
        const selectedMatch = straightLightningMatches.find((match) =>
          preferredPosition && match.cells.some(
            ({ row, column }) => row === preferredPosition.row && column === preferredPosition.column,
          ),
        ) ?? straightLightningMatches.reduce((longest, match) =>
          match.cells.length > longest.cells.length ? match : longest,
        );
        const lightningCell = preferredPosition && selectedMatch.cells.some(
          ({ row, column }) => row === preferredPosition.row && column === preferredPosition.column,
        )
          ? preferredPosition
          : selectedMatch.cells[Math.floor(selectedMatch.cells.length / 2)];
        const key = `${lightningCell.row},${lightningCell.column}`;
        if (createdLightnings.some((tile) => `${tile.row},${tile.column}` === key)) return;

        const lightningType = selectedMatch.direction === "horizontal"
          ? HORIZONTAL_LIGHTNING
          : VERTICAL_LIGHTNING;
        board[lightningCell.row][lightningCell.column] = lightningType;
        createdLightnings.push({ ...lightningCell, direction: selectedMatch.direction });
        return;
      }

      if (group.cells.length < 4) return;
      const preferredPosition = cascadeDepth === 0
        ? options.preferredSpecialPosition ?? options.preferredBombPosition
        : null;
      let bombCell = preferredPosition && groupKeys.has(`${preferredPosition.row},${preferredPosition.column}`)
        ? preferredPosition
        : null;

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

    const protectedSpecialKeys = new Set(
      [...createdBombs, ...createdLightnings].map(({ row, column }) => `${row},${column}`),
    );
    const matchClearCells = allMatchedCells.filter(
      ({ row, column }) => !protectedSpecialKeys.has(`${row},${column}`),
    );
    const specialEffects = collectSpecialPowerEffects(
      board,
      pendingSpecials,
      obstacles,
      protectedSpecialKeys,
    );
    pendingSpecials = [];

    const clearCellsByKey = new Map();
    [...matchClearCells, ...specialEffects.cells].forEach((cell) => {
      clearCellsByKey.set(`${cell.row},${cell.column}`, cell);
    });
    const matchedCells = [...clearCellsByKey.values()];
    const barrierSourcesByKey = new Map();
    allMatchedCells.forEach((cell) => {
      barrierSourcesByKey.set(`${cell.row},${cell.column}`, cell);
    });
    specialEffects.cells.forEach((cell) => {
      if (isEquipmentTile(board[cell.row][cell.column], equipmentCount)) {
        barrierSourcesByKey.set(`${cell.row},${cell.column}`, cell);
      }
    });
    const barrierCellsByKey = new Map(
      getAdjacentBarrierCells(obstacles, [...barrierSourcesByKey.values()])
        .map((cell) => [`${cell.row},${cell.column}`, cell]),
    );
    specialEffects.directBarrierCells.forEach((cell) => {
      barrierCellsByKey.set(`${cell.row},${cell.column}`, cell);
    });
    const barrierCells = [...barrierCellsByKey.values()];
    const barrierDamage = damageEnergyBarriers(obstacles, barrierCells);
    const pointsPerTile = 100 + cascadeDepth * 50;
    const scoredTileCount = matchedCells.filter(
      ({ row, column }) => isEquipmentTile(board[row][column], equipmentCount),
    ).length;

    // The caller highlights and animates these cells before removal happens.
    yield {
      phase: "clear",
      cascadeDepth,
      matchCountEarned: matchGroups.length,
      matchedCells,
      matchedGroupCells: allMatchedCells,
      createdBombs,
      createdLightnings,
      detonatedBombs: specialEffects.detonatedBombs,
      triggeredLightnings: specialEffects.triggeredLightnings,
      lightningBeams: specialEffects.beams,
      explosionCells: specialEffects.cells,
      scoredTileCount,
      damagedBarriers: barrierDamage.damagedCells,
      destroyedBarriers: barrierDamage.destroyedCells,
      powerfulMatch: matches.length > 1 || allMatchedCells.length >= 4 ||
        specialEffects.detonatedBombs.length > 0 || specialEffects.triggeredLightnings.length > 0,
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
