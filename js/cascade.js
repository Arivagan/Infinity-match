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
) {
  let matches = firstMatches;
  let cascadeDepth = 0;
  let roundsResolved = 0;

  while (matches.length > 0) {
    // Replace a pathological endless chain with a fresh, match-free board.
    if (roundsResolved >= maxCascadeRounds) {
      const stableBoard = createBoardWithoutMatches(board.length, equipmentCount, random, obstacles);
      board.splice(0, board.length, ...stableBoard);
      yield { phase: "stabilize", cascadeDepth };
      return;
    }

    const matchGroups = getUniqueMatchGroups(matches);
    const matchedCells = getUniqueMatchedCells(matches);
    const barrierCells = getAdjacentBarrierCells(obstacles, matchedCells);
    const barrierDamage = damageEnergyBarriers(obstacles, barrierCells);
    const pointsPerTile = 100 + cascadeDepth * 50;

    // The caller highlights and animates these cells before removal happens.
    yield {
      phase: "clear",
      cascadeDepth,
      matchCountEarned: matchGroups.length,
      matchedCells,
      damagedBarriers: barrierDamage.damagedCells,
      destroyedBarriers: barrierDamage.destroyedCells,
      powerfulMatch: matches.length > 1 || matchedCells.length >= 4,
      pointsPerTile,
      pointsEarned: matchedCells.length * pointsPerTile,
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
