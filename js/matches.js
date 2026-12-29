// Match functions are pure: they inspect board data and do not change it.
import { isEnergyBomb, isEquipmentTile } from "./energy-bomb.js";
import { isLightningTile } from "./lightning.js";
import { isCosmicOrb } from "./cosmic-orb.js";

/** Return every horizontal and vertical run of three or more equal types. */
export function findMatches(board, obstacles = null) {
  const matches = [];

  // Find horizontal runs one row at a time.
  for (let row = 0; row < board.length; row += 1) {
    let column = 0;

    while (column < board[row].length) {
      if (
        obstacles?.[row]?.[column] ||
        board[row][column] == null ||
        isEnergyBomb(board[row][column]) ||
        isLightningTile(board[row][column]) ||
        isCosmicOrb(board[row][column])
      ) {
        column += 1;
        continue;
      }

      const type = board[row][column];
      let end = column + 1;

      while (
        end < board[row].length &&
        !obstacles?.[row]?.[end] &&
        board[row][end] != null &&
        !isEnergyBomb(board[row][end]) &&
        !isLightningTile(board[row][end]) &&
        !isCosmicOrb(board[row][end]) &&
        board[row][end] === type
      ) {
        end += 1;
      }

      if (end - column >= 3) {
        const cells = [];
        for (let matchColumn = column; matchColumn < end; matchColumn += 1) {
          cells.push({ row, column: matchColumn });
        }
        matches.push({ direction: "horizontal", type, cells });
      }

      column = end;
    }
  }

  // Find vertical runs one column at a time.
  const columnCount = board[0]?.length ?? 0;
  for (let column = 0; column < columnCount; column += 1) {
    let row = 0;

    while (row < board.length) {
      if (
        obstacles?.[row]?.[column] ||
        board[row][column] == null ||
        isEnergyBomb(board[row][column]) ||
        isLightningTile(board[row][column]) ||
        isCosmicOrb(board[row][column])
      ) {
        row += 1;
        continue;
      }

      const type = board[row][column];
      let end = row + 1;

      while (
        end < board.length &&
        !obstacles?.[end]?.[column] &&
        board[end][column] != null &&
        !isEnergyBomb(board[end][column]) &&
        !isLightningTile(board[end][column]) &&
        !isCosmicOrb(board[end][column]) &&
        board[end][column] === type
      ) {
        end += 1;
      }

      if (end - row >= 3) {
        const cells = [];
        for (let matchRow = row; matchRow < end; matchRow += 1) {
          cells.push({ row: matchRow, column });
        }
        matches.push({ direction: "vertical", type, cells });
      }

      row = end;
    }
  }

  return matches;
}

/** Make a stable key so an already-present match is not scored again. */
export function getMatchKey(match) {
  const positions = match.cells
    .map(({ row, column }) => `${row},${column}`)
    .sort()
    .join("|");
  return `${match.type}:${positions}`;
}

/**
 * Merge horizontal and vertical runs that share a tile into one match group.
 * Separate runs remain separate, even when they were made by the same swap.
 */
export function getUniqueMatchGroups(matches) {
  const parents = matches.map((_, index) => index);

  function findRoot(index) {
    if (parents[index] !== index) parents[index] = findRoot(parents[index]);
    return parents[index];
  }

  function join(first, second) {
    const firstRoot = findRoot(first);
    const secondRoot = findRoot(second);
    if (firstRoot !== secondRoot) parents[secondRoot] = firstRoot;
  }

  const matchAtCell = new Map();
  matches.forEach((match, matchIndex) => {
    match.cells.forEach((cell) => {
      const key = `${match.type}:${getCellKey(cell)}`;
      if (matchAtCell.has(key)) {
        join(matchIndex, matchAtCell.get(key));
      } else {
        matchAtCell.set(key, matchIndex);
      }
    });
  });

  const groupsByRoot = new Map();
  matches.forEach((match, matchIndex) => {
    const root = findRoot(matchIndex);
    if (!groupsByRoot.has(root)) {
      groupsByRoot.set(root, {
        type: match.type,
        cells: new Map(),
        directions: new Set(),
      });
    }

    const group = groupsByRoot.get(root);
    group.directions.add(match.direction);
    match.cells.forEach((cell) => group.cells.set(getCellKey(cell), cell));
  });

  return [...groupsByRoot.values()].map((group) => ({
    type: group.type,
    cells: [...group.cells.values()],
    directions: [...group.directions],
  }));
}

/** Count each overlapping match group once. */
export function countUniqueMatchGroups(matches) {
  return getUniqueMatchGroups(matches).length;
}

/** Keep only new matches that touch one of the two moved positions. */
export function findNewMatches(previousMatches, currentMatches, swappedCells) {
  const previousKeys = new Set(previousMatches.map(getMatchKey));
  const swappedPositions = new Set(swappedCells.map(({ row, column }) => `${row},${column}`));

  return currentMatches.filter((match) => {
    const isNew = !previousKeys.has(getMatchKey(match));
    const touchesSwap = match.cells.some(({ row, column }) => swappedPositions.has(`${row},${column}`));
    return isNew && touchesSwap;
  });
}

/** Return every adjacent swap that creates at least one new match. */
export function findValidSwaps(board, obstacles = null) {
  const validSwaps = [];
  const previousMatches = findMatches(board, obstacles);
  const rowCount = board.length;
  const columnCount = board[0]?.length ?? 0;
  const directions = [[0, 1], [1, 0]];

  for (let row = 0; row < rowCount; row += 1) {
    for (let column = 0; column < columnCount; column += 1) {
      if (board[row][column] == null || obstacles?.[row]?.[column]) continue;

      for (const [rowOffset, columnOffset] of directions) {
        const nextRow = row + rowOffset;
        const nextColumn = column + columnOffset;
        if (
          nextRow >= rowCount ||
          nextColumn >= columnCount ||
          board[nextRow][nextColumn] == null ||
          obstacles?.[nextRow]?.[nextColumn]
        ) continue;

        const firstType = board[row][column];
        const secondType = board[nextRow][nextColumn];
        const isBombActivation =
          (isEnergyBomb(firstType) && isEquipmentTile(secondType, 6)) ||
          (isEnergyBomb(secondType) && isEquipmentTile(firstType, 6));
        const isLightningActivation =
          (isLightningTile(firstType) && isEquipmentTile(secondType, 6)) ||
          (isLightningTile(secondType) && isEquipmentTile(firstType, 6));
        const isCosmicOrbActivation =
          (isCosmicOrb(firstType) && isEquipmentTile(secondType, 6)) ||
          (isCosmicOrb(secondType) && isEquipmentTile(firstType, 6));
        board[row][column] = board[nextRow][nextColumn];
        board[nextRow][nextColumn] = firstType;
        const createdMatches = findNewMatches(
          previousMatches,
          findMatches(board, obstacles),
          [{ row, column }, { row: nextRow, column: nextColumn }],
        );
        board[nextRow][nextColumn] = board[row][column];
        board[row][column] = firstType;

        if (isBombActivation || isLightningActivation || isCosmicOrbActivation || createdMatches.length > 0) {
          validSwaps.push({
            first: { row, column },
            second: { row: nextRow, column: nextColumn },
          });
        }
      }
    }
  }

  return validSwaps;
}

/** Check whether a stable board offers at least one legal match-making swap. */
export function hasValidMove(board, obstacles = null) {
  return findValidSwaps(board, obstacles).length > 0;
}

/** Return each matched board position once, including crossing matches. */
export function getUniqueMatchedCells(matches) {
  const uniqueCells = new Map();

  matches.forEach((match) => {
    match.cells.forEach((cell) => {
      uniqueCells.set(`${cell.row},${cell.column}`, cell);
    });
  });

  return [...uniqueCells.values()];
}

export function getCellKey({ row, column }) {
  return `${row},${column}`;
}
