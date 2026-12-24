/** Create isolated runtime obstacle state from one level's configuration. */
export function createObstacleGrid(rows, columns, configuredObstacles = []) {
  const grid = Array.from({ length: rows }, () => Array(columns).fill(null));

  configuredObstacles.forEach((configured) => {
    grid[configured.row][configured.column] = {
      type: configured.type,
      health: configured.type === "energy-barrier" ? configured.health : null,
      maxHealth: configured.type === "energy-barrier" ? configured.health : null,
      required: configured.type === "energy-barrier" && configured.required === true,
    };
  });

  return grid;
}

/** Return the fixed obstacle at a coordinate, or null for an equipment cell. */
export function getObstacleAt(obstacles, row, column) {
  return obstacles?.[row]?.[column] ?? null;
}

/** Find each live energy barrier touching a matched equipment tile once. */
export function getAdjacentBarrierCells(obstacles, matchedCells) {
  const adjacentCells = new Map();
  const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  matchedCells.forEach(({ row, column }) => {
    directions.forEach(([rowOffset, columnOffset]) => {
      const obstacleRow = row + rowOffset;
      const obstacleColumn = column + columnOffset;
      const obstacle = getObstacleAt(obstacles, obstacleRow, obstacleColumn);
      if (obstacle?.type !== "energy-barrier" || obstacle.health <= 0) return;

      const key = `${obstacleRow},${obstacleColumn}`;
      adjacentCells.set(key, { row: obstacleRow, column: obstacleColumn });
    });
  });

  return [...adjacentCells.values()];
}

/** Apply one point of damage per unique barrier for this match round. */
export function damageEnergyBarriers(obstacles, barrierCells) {
  const damagedCells = [];
  const destroyedCells = [];
  const visited = new Set();

  barrierCells.forEach(({ row, column }) => {
    const key = `${row},${column}`;
    const obstacle = getObstacleAt(obstacles, row, column);
    if (
      visited.has(key) ||
      obstacle?.type !== "energy-barrier" ||
      obstacle.health <= 0
    ) return;

    visited.add(key);
    obstacle.health -= 1;
    damagedCells.push({ row, column, health: obstacle.health });
    if (obstacle.health === 0) destroyedCells.push({ row, column });
  });

  return { damagedCells, destroyedCells };
}

/** Remove barriers only after their breaking animation has been shown. */
export function removeDestroyedBarriers(obstacles) {
  const removedCells = [];
  if (!Array.isArray(obstacles)) return removedCells;

  obstacles.forEach((row, rowIndex) => {
    row.forEach((obstacle, columnIndex) => {
      if (obstacle?.type !== "energy-barrier" || obstacle.health > 0) return;

      obstacles[rowIndex][columnIndex] = null;
      removedCells.push({ row: rowIndex, column: columnIndex });
    });
  });

  return removedCells;
}

/** Count required barriers that are still standing. Stone blocks are never required. */
export function countRemainingRequiredBarriers(obstacles) {
  return (obstacles ?? []).reduce(
    (count, row) => count + row.filter(
      (obstacle) => obstacle?.type === "energy-barrier" && obstacle.required && obstacle.health > 0,
    ).length,
    0,
  );
}
