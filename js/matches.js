// Match functions are pure: they inspect board data and do not change it.

/** Return every horizontal and vertical run of three or more equal types. */
export function findMatches(board) {
  const matches = [];

  // Find horizontal runs one row at a time.
  for (let row = 0; row < board.length; row += 1) {
    let column = 0;

    while (column < board[row].length) {
      const type = board[row][column];
      let end = column + 1;

      while (end < board[row].length && board[row][end] === type) {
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
      const type = board[row][column];
      let end = row + 1;

      while (end < board.length && board[end][column] === type) {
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
