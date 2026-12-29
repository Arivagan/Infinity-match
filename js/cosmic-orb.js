import { isEquipmentTile } from "./energy-bomb.js";

export const COSMIC_ORB = "cosmic-orb";

export function isCosmicOrb(tile) {
  return tile === COSMIC_ORB;
}

/** Pick the most common equipment type when a chain activates an Orb indirectly. */
export function getMostCommonEquipmentType(board, equipmentCount, obstacles = null) {
  const counts = Array(equipmentCount).fill(0);

  board.forEach((row, rowIndex) => {
    row.forEach((tile, columnIndex) => {
      if (!obstacles?.[rowIndex]?.[columnIndex] && isEquipmentTile(tile, equipmentCount)) {
        counts[tile] += 1;
      }
    });
  });

  let mostCommonType = 0;
  for (let type = 1; type < counts.length; type += 1) {
    if (counts[type] > counts[mostCommonType]) mostCommonType = type;
  }

  return mostCommonType;
}

/** Clear all normal equipment of one type and consume the Orb coordinate. */
export function collectCosmicOrbClear(
  board,
  orb,
  selectedType,
  equipmentCount,
  obstacles = null,
) {
  if (!isCosmicOrb(board[orb.row]?.[orb.column]) || obstacles?.[orb.row]?.[orb.column]) {
    return { selectedType: null, cells: [] };
  }

  const targetType = Number.isInteger(selectedType) && selectedType >= 0 && selectedType < equipmentCount
    ? selectedType
    : getMostCommonEquipmentType(board, equipmentCount, obstacles);
  const cells = new Map();

  board.forEach((row, rowIndex) => {
    row.forEach((tile, columnIndex) => {
      if (obstacles?.[rowIndex]?.[columnIndex] || tile !== targetType) return;
      cells.set(`${rowIndex},${columnIndex}`, { row: rowIndex, column: columnIndex });
    });
  });
  cells.set(`${orb.row},${orb.column}`, { row: orb.row, column: orb.column });

  return { selectedType: targetType, cells: [...cells.values()] };
}
