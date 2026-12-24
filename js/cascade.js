import { applyGravity, refillBoard, removeMatchedCells } from "./board.js";
import { findMatches, getUniqueMatchedCells } from "./matches.js";

/**
 * Yield each resolve step so the UI can animate it before the next change.
 * The first match scores 100 points per tile; each automatic cascade adds
 * another 50 points per tile to that round's rate.
 */
export function* resolveCascadeSteps(board, firstMatches, equipmentCount, random = Math.random) {
  let matches = firstMatches;
  let cascadeDepth = 0;

  while (matches.length > 0) {
    const matchedCells = getUniqueMatchedCells(matches);
    const pointsPerTile = 100 + cascadeDepth * 50;

    // The caller highlights and animates these cells before removal happens.
    yield {
      phase: "clear",
      cascadeDepth,
      matchedCells,
      pointsPerTile,
      pointsEarned: matchedCells.length * pointsPerTile,
    };

    removeMatchedCells(board, matchedCells);
    const fallingTiles = applyGravity(board);
    yield { phase: "gravity", cascadeDepth, fallingTiles };

    const newTiles = refillBoard(board, equipmentCount, random);
    yield { phase: "refill", cascadeDepth, newTiles };

    // Scan the whole board after refill; any runs become the next cascade.
    matches = findMatches(board);
    cascadeDepth += 1;
  }
}
