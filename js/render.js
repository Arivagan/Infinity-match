// Drawing functions only: this file turns game data into visible page elements.
import { getChallengeProgress } from "./challenge-progress.js";
import { ENERGY_BOMB, isEnergyBomb } from "./energy-bomb.js";
import { getLightningDirection, isLightningTile } from "./lightning.js";
import { COSMIC_ORB, isCosmicOrb } from "./cosmic-orb.js";

/** Draw the board and apply optional selection, match, and swap-animation states. */
export function renderGameBoard(boardElement, board, equipment, options = {}) {
  const {
    selectedCell = null,
    markedCells = new Set(),
    obstacles = null,
    damagedObstacleCells = new Set(),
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
      const isBomb = isEnergyBomb(equipmentIndex);
      const isLightning = isLightningTile(equipmentIndex);
      const isCosmic = isCosmicOrb(equipmentIndex);
      const lightningDirection = getLightningDirection(equipmentIndex);
      const item = typeof equipmentIndex === "number" ? equipment[equipmentIndex] : null;
      const tile = document.createElement("button");
      const cellKey = `${rowIndex},${columnIndex}`;
      const isSelected =
        selectedCell?.row === rowIndex && selectedCell?.column === columnIndex;
      const isMarkedTarget = markedCells.has(cellKey);
      const obstacle = obstacles?.[rowIndex]?.[columnIndex];

      tile.type = "button";
      tile.className = "tile";
      tile.setAttribute("role", "gridcell");
      tile.setAttribute("aria-selected", String(isSelected));
      tile.dataset.row = String(rowIndex);
      tile.dataset.column = String(columnIndex);

      if (obstacle) {
        tile.disabled = true;
        tile.dataset.obstacleType = obstacle.type;
        tile.classList.add(
          "is-obstacle",
          obstacle.type === "stone-block" ? "is-stone-block" : "is-energy-barrier",
        );
        if (damagedObstacleCells.has(cellKey)) tile.classList.add("is-damaged");

        if (obstacle.type === "stone-block") {
          tile.setAttribute(
            "aria-label",
            `Stone block, row ${rowIndex + 1}, column ${columnIndex + 1}, fixed obstacle, cannot move`,
          );
          const stoneCore = document.createElement("span");
          stoneCore.className = "stone-block-core";
          stoneCore.setAttribute("aria-hidden", "true");
          tile.append(stoneCore);
        } else {
          tile.setAttribute(
            "aria-label",
            `Energy barrier, row ${rowIndex + 1}, column ${columnIndex + 1}, health ${Math.max(0, obstacle.health)} of ${obstacle.maxHealth}${obstacle.required ? ", required obstacle" : ""}, fixed obstacle, match adjacent equipment to damage it`,
          );
          const barrierCore = document.createElement("span");
          const healthLabel = document.createElement("span");
          barrierCore.className = "energy-barrier-core";
          barrierCore.setAttribute("aria-hidden", "true");
          healthLabel.className = "energy-barrier-health";
          healthLabel.setAttribute("aria-hidden", "true");
          healthLabel.textContent = obstacle.health > 0 ? String(obstacle.health) : "×";
          tile.append(barrierCore, healthLabel);
        }

        cells.append(tile);
        return;
      }

      tile.setAttribute("aria-label", isBomb
        ? `Energy Bomb, row ${rowIndex + 1}, column ${columnIndex + 1}${isMarkedTarget ? ", marked target" : ""}, swap with adjacent equipment to detonate a 3 by 3 blast`
        : isLightning
          ? `${lightningDirection} Lightning tile, row ${rowIndex + 1}, column ${columnIndex + 1}${isMarkedTarget ? ", marked target" : ""}, swap with adjacent equipment to clear its ${lightningDirection === "horizontal" ? "row" : "column"}`
        : isCosmic
          ? `Cosmic Orb, row ${rowIndex + 1}, column ${columnIndex + 1}${isMarkedTarget ? ", marked target" : ""}, swap with adjacent equipment to clear all matching equipment`
        : item
          ? `${item.name}, row ${rowIndex + 1}, column ${columnIndex + 1}${isMarkedTarget ? ", marked target" : ""}`
          : `Empty cell, row ${rowIndex + 1}, column ${columnIndex + 1}`);
      if (isMarkedTarget) tile.dataset.markedTarget = "true";
      if (item) {
        tile.dataset.equipmentType = String(equipmentIndex);
        tile.style.setProperty("--tile-glow", item.glow);
      } else if (isBomb) {
        tile.dataset.specialTile = ENERGY_BOMB;
        tile.classList.add("is-energy-bomb");
      } else if (isLightning) {
        tile.dataset.specialTile = equipmentIndex;
        tile.classList.add("is-lightning-tile", `is-lightning-${lightningDirection}`);
      } else if (isCosmic) {
        tile.dataset.specialTile = COSMIC_ORB;
        tile.classList.add("is-cosmic-orb");
      } else {
        tile.classList.add("is-empty");
      }

      if (isSelected) tile.classList.add("is-selected");
      if (isMarkedTarget) tile.classList.add("is-marked-target");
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
      } else if (isBomb) {
        const orb = document.createElement("span");
        orb.className = "energy-bomb-orb";
        orb.setAttribute("aria-hidden", "true");
        tile.append(orb);
      } else if (isLightning) {
        const bolt = document.createElement("span");
        bolt.className = "lightning-tile-bolt";
        bolt.setAttribute("aria-hidden", "true");
        tile.append(bolt);
      } else if (isCosmic) {
        const orb = document.createElement("span");
        orb.className = "cosmic-orb-icon";
        orb.setAttribute("aria-hidden", "true");
        tile.append(orb);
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
  const challengeProgress = getChallengeProgress(state.levelConfig, state);
  const isMatchCount = challengeProgress.type === "match-count";
  const isClearArea = challengeProgress.type === "clear-area";
  const barrierInstruction = challengeProgress.requiredBarriersRemaining > 0
    ? ` · CLEAR ${challengeProgress.requiredBarriersRemaining} ${challengeProgress.requiredBarriersRemaining === 1 ? "BARRIER" : "BARRIERS"}`
    : "";

  elements.score.textContent = String(state.score).padStart(6, "0");
  elements.moves.textContent = String(state.moves);
  elements.level.textContent = String(state.level).padStart(2, "0");
  elements.target.textContent = isMatchCount || isClearArea
    ? String(challengeProgress.target)
    : String(state.targetScore).padStart(6, "0");
  elements.targetLabel.textContent = isMatchCount
    ? "MATCHES"
    : isClearArea
      ? "AREA TILES"
      : "TARGET SCORE";
  elements.targetCaption.textContent = (isMatchCount
    ? "MATCHES REQUIRED"
    : isClearArea
      ? "MARKED TILES REQUIRED"
      : "MISSION OBJECTIVE") + barrierInstruction;
  elements.levelDifficulty.textContent = `${state.levelConfig.difficulty.toUpperCase()} · ${state.levelConfig.moves} MOVES`;
  elements.pilotLevel.textContent = `LVL ${String(state.level).padStart(2, "0")}`;
  elements.missionHeading.textContent = `Level ${String(state.level).padStart(2, "0")} · ${state.levelConfig.difficulty}`;
  elements.missionNumber.textContent = String(state.level).padStart(2, "0");
  elements.objectiveLabel.textContent = isMatchCount
    ? "MATCHES"
    : isClearArea
      ? "AREA CLEARED"
      : "REACH TARGET SCORE";
  elements.missionTarget.textContent = isMatchCount || isClearArea
    ? `${challengeProgress.displayCurrent} / ${challengeProgress.target}`
    : state.targetScore.toLocaleString("en-US");
  elements.progressCurrent.textContent = isMatchCount
    ? `${challengeProgress.displayCurrent} MATCHES`
    : isClearArea
      ? `${challengeProgress.displayCurrent} CLEARED`
      : `${state.score.toLocaleString("en-US")} POINTS`;
  elements.progressTarget.textContent = isMatchCount
    ? `${challengeProgress.target} MATCHES`
    : isClearArea
      ? `${challengeProgress.target} MARKED`
      : `${state.targetScore.toLocaleString("en-US")} POINTS`;

  elements.progress.style.width = `${challengeProgress.progressPercent}%`;
  elements.progressBar.setAttribute(
    "aria-label",
    isMatchCount
      ? "Match count challenge progress"
      : isClearArea
        ? "Marked area challenge progress"
        : "Level score progress",
  );
  elements.progressBar.setAttribute("aria-valuenow", String(challengeProgress.displayCurrent));
  elements.progressBar.setAttribute("aria-valuemax", String(challengeProgress.target));
}

/** Show a short, screen-reader-friendly status message. */
export function renderStatus(statusElement, message) {
  statusElement.lastChild.textContent = ` ${message}`;
}
