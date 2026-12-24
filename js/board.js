// Board helpers keep tile data and grid rules separate from the page.
import { findMatches, hasValidMove } from "./matches.js";

/** Create a board that has no horizontal or vertical matches at the start. */
export function createBoardWithoutMatches(size, equipmentCount, random = Math.random, obstacles = null) {
  function createCandidate() {
    const board = [];

    for (let row = 0; row < size; row += 1) {
      board[row] = [];

      for (let column = 0; column < size; column += 1) {
        if (obstacles?.[row]?.[column]) {
          board[row][column] = null;
          continue;
        }

        const safeTypes = [];

        for (let type = 0; type < equipmentCount; type += 1) {
          const makesHorizontalMatch =
            column >= 2 && board[row][column - 1] === type && board[row][column - 2] === type;
          const makesVerticalMatch =
            row >= 2 && board[row - 1][column] === type && board[row - 2][column] === type;

          if (!makesHorizontalMatch && !makesVerticalMatch) {
            safeTypes.push(type);
          }
        }

        // With six equipment types there are always several safe choices here.
        const choices = safeTypes.length > 0 ? safeTypes : Array.from({ length: equipmentCount }, (_, type) => type);
        board[row][column] = choices[Math.floor(random() * choices.length)];
      }
    }

    return board;
  }

  // A board can be match-free yet still have no useful swap, so retry those layouts.
  let candidate = null;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    candidate = createCandidate();
    if (findMatches(candidate, obstacles).length === 0 && hasValidMove(candidate, obstacles)) {
      return candidate;
    }
  }

  // Try rearranging the last generated equipment before giving up. Returning a
  // match-free board without a legal swap would leave the player stuck.
  const recovered = candidate
    ? shuffleBoard(candidate, obstacles, new Set(), random)
    : null;
  if (recovered) return recovered.board;

  throw new Error("Unable to create a playable board for this obstacle layout.");
}

/**
 * Shuffle equipment and its marked-tile identity until the board is playable.
 * Obstacle cells stay fixed and are never included in the shuffle.
 */
export function shuffleBoard(board, obstacles = null, markedCells = new Set(), random = Math.random, maxAttempts = 500) {
  const tokens = [];
  const rowCount = board.length;
  const columnCount = board[0]?.length ?? 0;

  for (let row = 0; row < rowCount; row += 1) {
    for (let column = 0; column < columnCount; column += 1) {
      if (obstacles?.[row]?.[column]) continue;
      const type = board[row][column];
      if (type == null) return null;

      tokens.push({
        type,
        marked: markedCells.has(`${row},${column}`),
      });
    }
  }

  if (tokens.length < 3) return null;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const shuffledTokens = [...tokens];
    for (let index = shuffledTokens.length - 1; index > 0; index -= 1) {
      const randomIndex = Math.max(0, Math.min(index, Math.floor(random() * (index + 1))));
      [shuffledTokens[index], shuffledTokens[randomIndex]] = [
        shuffledTokens[randomIndex],
        shuffledTokens[index],
      ];
    }

    const nextBoard = board.map((row) => [...row]);
    const nextMarkedCells = new Set();
    let tokenIndex = 0;

    for (let row = 0; row < rowCount; row += 1) {
      for (let column = 0; column < columnCount; column += 1) {
        if (obstacles?.[row]?.[column]) {
          nextBoard[row][column] = null;
          continue;
        }

        const token = shuffledTokens[tokenIndex];
        nextBoard[row][column] = token.type;
        if (token.marked) nextMarkedCells.add(`${row},${column}`);
        tokenIndex += 1;
      }
    }

    if (findMatches(nextBoard, obstacles).length === 0 && hasValidMove(nextBoard, obstacles)) {
      return { board: nextBoard, markedCells: nextMarkedCells };
    }
  }

  return null;
}

/** Two tiles are neighbors only when they share an edge. */
export function areAdjacent(first, second) {
  const rowDistance = Math.abs(first.row - second.row);
  const columnDistance = Math.abs(first.column - second.column);
  return rowDistance + columnDistance === 1;
}

/** Exchange the equipment types at two board positions. */
export function swapCells(board, first, second, obstacles = null) {
  if (obstacles?.[first.row]?.[first.column] || obstacles?.[second.row]?.[second.column]) {
    return false;
  }

  const firstType = board[first.row][first.column];
  board[first.row][first.column] = board[second.row][second.column];
  board[second.row][second.column] = firstType;
  return true;
}

/** Remove every requested position once and leave an empty cell behind. */
export function removeMatchedCells(board, matchedCells, obstacles = null) {
  const removed = [];
  const visited = new Set();

  matchedCells.forEach(({ row, column }) => {
    const key = `${row},${column}`;
    if (visited.has(key) || obstacles?.[row]?.[column] || board[row]?.[column] == null) return;

    visited.add(key);
    board[row][column] = null;
    removed.push({ row, column });
  });

  return removed;
}

/** Pack each column downward while keeping the remaining tile order intact. */
export function applyGravity(board, obstacles = null) {
  const fallingTiles = [];
  const rowCount = board.length;
  const columnCount = board[0]?.length ?? 0;

  for (let column = 0; column < columnCount; column += 1) {
    let segmentBottom = rowCount - 1;

    while (segmentBottom >= 0) {
      while (segmentBottom >= 0 && obstacles?.[segmentBottom]?.[column]) {
        segmentBottom -= 1;
      }
      if (segmentBottom < 0) break;

      let segmentTop = segmentBottom;
      while (segmentTop >= 0 && !obstacles?.[segmentTop]?.[column]) segmentTop -= 1;
      segmentTop += 1;

      let destinationRow = segmentBottom;
      for (let sourceRow = segmentBottom; sourceRow >= segmentTop; sourceRow -= 1) {
        const type = board[sourceRow][column];
        if (type == null) continue;

        if (sourceRow !== destinationRow) {
          board[destinationRow][column] = type;
          board[sourceRow][column] = null;
          fallingTiles.push({
            type,
            from: { row: sourceRow, column },
            to: { row: destinationRow, column },
          });
        }

        destinationRow -= 1;
      }

      for (let emptyRow = segmentTop; emptyRow <= destinationRow; emptyRow += 1) {
        board[emptyRow][column] = null;
      }

      segmentBottom = segmentTop - 1;
    }
  }

  return fallingTiles;
}

/** Fill empty cells with random equipment from the complete equipment catalog. */
export function refillBoard(board, equipmentCount, random = Math.random, obstacles = null) {
  const newTiles = [];

  board.forEach((row, rowIndex) => {
    row.forEach((type, columnIndex) => {
      if (type != null || obstacles?.[rowIndex]?.[columnIndex]) return;

      const newType = Math.floor(random() * equipmentCount);
      board[rowIndex][columnIndex] = newType;
      newTiles.push({ row: rowIndex, column: columnIndex, type: newType });
    });
  });

  return newTiles;
}
