// Drawing functions only: this file turns game data into visible page elements.

/** Draw the board and apply optional selection, match, and swap-animation states. */
export function renderGameBoard(boardElement, board, equipment, options = {}) {
  const {
    selectedCell = null,
    matchedCells = new Set(),
    clearingCells = new Set(),
    swapOffsets = new Map(),
    fallOffsets = new Map(),
    spawnOffsets = new Map(),
    animateTiles = true,
  } = options;
  const cells = document.createDocumentFragment();

  board.forEach((row, rowIndex) => {
    row.forEach((equipmentIndex, columnIndex) => {
      const item = equipmentIndex == null ? null : equipment[equipmentIndex];
      const tile = document.createElement("button");
      const cellKey = `${rowIndex},${columnIndex}`;
      const isSelected =
        selectedCell?.row === rowIndex && selectedCell?.column === columnIndex;

      tile.type = "button";
      tile.className = "tile";
      tile.setAttribute("role", "gridcell");
      tile.setAttribute("aria-selected", String(isSelected));
      tile.setAttribute(
        "aria-label",
        item
          ? `${item.name}, row ${rowIndex + 1}, column ${columnIndex + 1}`
          : `Empty cell, row ${rowIndex + 1}, column ${columnIndex + 1}`,
      );
      tile.dataset.row = String(rowIndex);
      tile.dataset.column = String(columnIndex);
      if (item) {
        tile.dataset.equipmentType = String(equipmentIndex);
        tile.style.setProperty("--tile-glow", item.glow);
      } else {
        tile.classList.add("is-empty");
      }

      if (isSelected) tile.classList.add("is-selected");
      if (matchedCells.has(cellKey)) tile.classList.add("is-matched");
      if (clearingCells.has(cellKey)) tile.classList.add("is-clearing");
      if (!animateTiles) tile.classList.add("tile-static");

      const offset = swapOffsets.get(cellKey) ?? fallOffsets.get(cellKey) ?? spawnOffsets.get(cellKey);
      if (offset) {
        const isSwap = swapOffsets.has(cellKey);
        tile.classList.add(isSwap ? "is-swapping" : "is-falling");
        const variablePrefix = isSwap ? "swap" : "fall";
        tile.style.setProperty(`--${variablePrefix}-from-x`, `${offset.x}px`);
        tile.style.setProperty(`--${variablePrefix}-from-y`, `${offset.y}px`);
      }

      if (item) {
        const icon = document.createElement("img");
        icon.src = item.icon;
        icon.alt = "";
        icon.draggable = false;
        icon.width = 72;
        icon.height = 72;
        tile.append(icon);
      }

      cells.append(tile);
    });
  });

  // One render keeps the data-to-screen relationship clear for beginners.
  boardElement.replaceChildren(cells);
}

/** Begin the disappearing animation on each uniquely matched tile. */
export function animateTileRemoval(boardElement, matchedCells) {
  boardElement.querySelectorAll(".tile[data-row][data-column]").forEach((tile) => {
    const key = `${tile.dataset.row},${tile.dataset.column}`;
    if (!matchedCells.has(key)) return;

    tile.classList.add("is-clearing");
    tile.disabled = true;
  });
}

/** Update highlights without rebuilding the board or restarting tile animations. */
export function updateBoardHighlights(boardElement, selectedCell, matchedCells = new Set()) {
  boardElement.querySelectorAll(".tile[data-row][data-column]").forEach((tile) => {
    const row = Number(tile.dataset.row);
    const column = Number(tile.dataset.column);
    const isSelected = selectedCell?.row === row && selectedCell?.column === column;
    const isMatched = matchedCells.has(`${row},${column}`);

    tile.classList.toggle("is-selected", isSelected);
    tile.classList.toggle("is-matched", isMatched);
    tile.setAttribute("aria-selected", String(isSelected));
  });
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
  elements.levelDifficulty.textContent = `${state.levelConfig.difficulty.toUpperCase()} · ${state.levelConfig.moves} MOVES`;
  elements.pilotLevel.textContent = `LVL ${String(state.level).padStart(2, "0")}`;
  elements.missionHeading.textContent = `Level ${String(state.level).padStart(2, "0")} · ${state.levelConfig.difficulty}`;
  elements.missionNumber.textContent = String(state.level).padStart(2, "0");
  elements.missionTarget.textContent = state.targetScore.toLocaleString("en-US");
  elements.progressCurrent.textContent = `${state.score.toLocaleString("en-US")} POINTS`;
  elements.progressTarget.textContent = `${state.targetScore.toLocaleString("en-US")} POINTS`;

  const progressValue = Math.min(state.score, state.targetScore);
  const progress = (progressValue / state.targetScore) * 100;
  elements.progress.style.width = `${progress}%`;
  elements.progressBar.setAttribute("aria-valuenow", String(progressValue));
  elements.progressBar.setAttribute("aria-valuemax", String(state.targetScore));
}

/** Show a short, screen-reader-friendly status message. */
export function renderStatus(statusElement, message) {
  statusElement.lastChild.textContent = ` ${message}`;
}
