// Board helpers keep tile data and grid rules separate from the page.

/** Create a board that has no horizontal or vertical matches at the start. */
export function createBoardWithoutMatches(size, equipmentCount, random = Math.random) {
  const board = [];

  for (let row = 0; row < size; row += 1) {
    board[row] = [];

    for (let column = 0; column < size; column += 1) {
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

/** Two tiles are neighbors only when they share an edge. */
export function areAdjacent(first, second) {
  const rowDistance = Math.abs(first.row - second.row);
  const columnDistance = Math.abs(first.column - second.column);
  return rowDistance + columnDistance === 1;
}

/** Exchange the equipment types at two board positions. */
export function swapCells(board, first, second) {
  const firstType = board[first.row][first.column];
  board[first.row][first.column] = board[second.row][second.column];
  board[second.row][second.column] = firstType;
}
