// Drawing functions only: this file turns game data into visible page elements.

/**
 * Draw the equipment preview as an eight-by-eight grid.
 * Each cell is display-only in Phase 1; input and tile rules come later.
 */
export function renderGameBoard(boardElement, board, equipment) {
  const cells = document.createDocumentFragment();

  board.forEach((row, rowIndex) => {
    row.forEach((equipmentIndex, columnIndex) => {
      const item = equipment[equipmentIndex];
      const tile = document.createElement("div");
      const icon = document.createElement("img");

      tile.className = "tile";
      tile.setAttribute("role", "gridcell");
      tile.setAttribute(
        "aria-label",
        `${item.name}, row ${rowIndex + 1}, column ${columnIndex + 1}`,
      );
      tile.style.setProperty("--tile-glow", item.glow);

      icon.src = item.icon;
      icon.alt = "";
      icon.draggable = false;
      icon.width = 72;
      icon.height = 72;

      tile.append(icon);
      cells.append(tile);
    });
  });

  // Replacing all cells keeps this first-phase renderer easy to follow.
  boardElement.replaceChildren(cells);
}

/** Add the six equipment names and icons to the loadout panel. */
export function renderEquipmentLegend(legendElement, equipment) {
  const items = document.createDocumentFragment();

  equipment.forEach((item) => {
    const entry = document.createElement("div");
    const icon = document.createElement("img");
    const name = document.createElement("span");

    entry.className = "legend-item";
    icon.src = item.icon;
    icon.alt = "";
    icon.width = 24;
    icon.height = 24;
    name.textContent = item.name;

    entry.append(icon, name);
    items.append(entry);
  });

  legendElement.replaceChildren(items);
}

/** Update the visible HUD values from the current preview state. */
export function renderStats(elements, state) {
  elements.score.textContent = String(state.score).padStart(6, "0");
  elements.moves.textContent = String(state.moves);
  elements.level.textContent = String(state.level).padStart(2, "0");
  elements.target.textContent = String(state.targetScore).padStart(6, "0");

  const progress = Math.min(state.score / state.targetScore, 1) * 100;
  elements.progress.style.width = `${progress}%`;
  elements.progressBar.setAttribute("aria-valuenow", String(state.score));
}

/** Show a short, screen-reader-friendly status message. */
export function renderStatus(statusElement, message) {
  statusElement.lastChild.textContent = ` ${message}`;
}
