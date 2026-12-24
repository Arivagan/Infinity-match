import {
  areAdjacent,
  createBoardWithoutMatches,
  swapCells,
} from "./board.js";
import { resolveCascadeSteps } from "./cascade.js";
import { attachBoardInput } from "./input.js";
import {
  findMatches,
  findNewMatches,
  getCellKey,
} from "./matches.js";
import {
  renderEquipmentLegend,
  renderGameBoard,
  renderStats,
  renderStatus,
  animateTileRemoval,
  updateBoardHighlights,
} from "./render.js";

// The equipment catalog is local to the project; no network calls are needed.
const equipment = [
  { name: "Kinetic Gauntlet", icon: "./assets/equipment/kinetic-gauntlet.png", glow: "rgba(92, 204, 255, 0.35)" },
  { name: "Pulse Shield", icon: "./assets/equipment/pulse-shield.png", glow: "rgba(107, 148, 255, 0.36)" },
  { name: "Plasma Visor", icon: "./assets/equipment/plasma-visor.png", glow: "rgba(184, 112, 255, 0.35)" },
  { name: "Grappling Hook", icon: "./assets/equipment/grappling-hook.png", glow: "rgba(255, 177, 91, 0.34)" },
  { name: "Energy Core", icon: "./assets/equipment/energy-core.png", glow: "rgba(90, 245, 208, 0.34)" },
  { name: "Rocket Boots", icon: "./assets/equipment/rocket-boots.png", glow: "rgba(255, 111, 143, 0.33)" },
];

const boardSize = 8;
const startingMoves = 30;
const swapAnimationTime = 190;
const matchHighlightTime = 360;
const removalAnimationTime = 260;
const fallAnimationTime = 280;
const refillAnimationTime = 280;

const elements = {
  board: document.querySelector("#game-board"),
  legend: document.querySelector("#equipment-legend"),
  score: document.querySelector("#score-value"),
  moves: document.querySelector("#moves-value"),
  level: document.querySelector("#level-value"),
  target: document.querySelector("#target-value"),
  progress: document.querySelector("#score-progress"),
  progressBar: document.querySelector(".progress-track"),
  status: document.querySelector("#game-status"),
  startButton: document.querySelector("#start-game"),
  restartButton: document.querySelector("#restart-game"),
};

const state = {
  board: [],
  score: 0,
  moves: startingMoves,
  level: 1,
  targetScore: 1500,
  started: false,
  isBusy: false,
  selectedCell: null,
};

/** Draw a fresh, match-free board and reset its selection. */
function refreshBoard() {
  state.board = createBoardWithoutMatches(boardSize, equipment.length);
  state.selectedCell = null;
  renderGameBoard(elements.board, state.board, equipment);
  renderStats(elements, state);
}

/** Draw board changes while keeping selection and animation options in one place. */
function drawBoard(options = {}) {
  renderGameBoard(elements.board, state.board, equipment, {
    selectedCell: state.selectedCell,
    animateTiles: false,
    ...options,
  });
}

/** Find how far each swapped tile should travel from its old screen position. */
function getSwapOffsets(first, second) {
  const firstTile = elements.board.querySelector(
    `[data-row="${first.row}"][data-column="${first.column}"]`,
  );
  const secondTile = elements.board.querySelector(
    `[data-row="${second.row}"][data-column="${second.column}"]`,
  );

  if (!firstTile || !secondTile) return new Map();

  return new Map([
    [getCellKey(first), { x: secondTile.offsetLeft - firstTile.offsetLeft, y: secondTile.offsetTop - firstTile.offsetTop }],
    [getCellKey(second), { x: firstTile.offsetLeft - secondTile.offsetLeft, y: firstTile.offsetTop - secondTile.offsetTop }],
  ]);
}

/** Calculate starting positions for tiles that will fall into lower cells. */
function getFallOffsets(fallingTiles) {
  const offsets = new Map();

  fallingTiles.forEach(({ from, to }) => {
    const source = elements.board.querySelector(
      `[data-row="${from.row}"][data-column="${from.column}"]`,
    );
    const destination = elements.board.querySelector(
      `[data-row="${to.row}"][data-column="${to.column}"]`,
    );
    if (!source || !destination) return;

    offsets.set(getCellKey(to), {
      x: source.offsetLeft - destination.offsetLeft,
      y: source.offsetTop - destination.offsetTop,
    });
  });

  return offsets;
}

/** New tiles start just above the board and fall into the top empty cells. */
function getSpawnOffsets(newTiles) {
  const offsets = new Map();

  newTiles.forEach(({ row, column }) => {
    const destination = elements.board.querySelector(
      `[data-row="${row}"][data-column="${column}"]`,
    );
    const firstRowCell = elements.board.querySelector(
      `[data-row="0"][data-column="${column}"]`,
    );
    const secondRowCell = elements.board.querySelector(
      `[data-row="1"][data-column="${column}"]`,
    );
    if (!destination || !firstRowCell || !secondRowCell) return;

    const rowPitch = secondRowCell.offsetTop - firstRowCell.offsetTop;

    offsets.set(getCellKey({ row, column }), {
      x: 0,
      y: -destination.offsetHeight - row * rowPitch,
    });
  });

  return offsets;
}

/** Keep taps from starting another action while the current turn is animating. */
function setBusy(isBusy) {
  state.isBusy = isBusy;
  elements.board.setAttribute("aria-busy", String(isBusy));
  elements.startButton.disabled = isBusy;
  elements.restartButton.disabled = isBusy;
}

function wait(milliseconds) {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

/** Select one tile, reverse a failed swap, or score a newly created match. */
async function trySwap(first, second) {
  setBusy(true);

  const matchesBeforeSwap = findMatches(state.board);
  const swapOffsets = getSwapOffsets(first, second);
  swapCells(state.board, first, second);

  const matchesAfterSwap = findMatches(state.board);
  const newMatches = findNewMatches(matchesBeforeSwap, matchesAfterSwap, [first, second]);

  // The moved icons travel into their new cells before the result is shown.
  drawBoard({ swapOffsets });
  await wait(swapAnimationTime);

  if (newMatches.length === 0) {
    // An invalid swap returns to the exact board arrangement it started from.
    swapCells(state.board, first, second);
    drawBoard({ swapOffsets: getSwapOffsets(first, second) });
    await wait(swapAnimationTime);
    setBusy(false);
    renderStatus(elements.status, "No new match · swap reversed · move not used");
    return;
  }

  // One player swap spends exactly one move, no matter how many cascades follow.
  state.moves -= 1;
  renderStats(elements, state);

  let cascadeCount = 0;
  let cascadeLimitReached = false;
  const cascadeSteps = resolveCascadeSteps(state.board, newMatches, equipment.length);

  for (const step of cascadeSteps) {
    if (step.phase === "clear") {
      const matchedCellKeys = new Set(step.matchedCells.map(getCellKey));
      state.score += step.pointsEarned;
      renderStats(elements, state);

      // Show the match first, then animate each unique tile out of the grid.
      drawBoard({ matchedCells: matchedCellKeys });
      const matchName = step.cascadeDepth === 0 ? "Match" : `Cascade ${step.cascadeDepth}`;
      const bonus = step.cascadeDepth * 50;
      const bonusText = bonus > 0 ? ` · +${bonus} cascade bonus per tile` : "";
      renderStatus(
        elements.status,
        `${matchName} · ${step.matchedCells.length} tiles · +${step.pointsEarned} points${bonusText}`,
      );
      await wait(matchHighlightTime);
      animateTileRemoval(elements.board, matchedCellKeys);
      await wait(removalAnimationTime);
      if (step.cascadeDepth > 0) cascadeCount = step.cascadeDepth;
    }

    if (step.phase === "gravity") {
      drawBoard({ fallOffsets: getFallOffsets(step.fallingTiles) });
      await wait(fallAnimationTime);
    }

    if (step.phase === "refill") {
      drawBoard({ spawnOffsets: getSpawnOffsets(step.newTiles) });
      await wait(refillAnimationTime);
    }

    if (step.phase === "stabilize") {
      cascadeLimitReached = true;
      drawBoard();
    }
  }

  // The generator stops after a stable scan or its safety fallback.
  setBusy(false);
  if (state.moves === 0) {
    renderStatus(elements.status, "No moves remain · restart to play again");
  } else if (cascadeLimitReached) {
    renderStatus(elements.status, "Cascade limit reached · board stabilized");
  } else if (cascadeCount > 0) {
    const cascadeWord = cascadeCount === 1 ? "cascade" : "cascades";
    renderStatus(elements.status, `Board stable · ${cascadeCount} ${cascadeWord} resolved`);
  } else {
    renderStatus(elements.status, "Board stable · match resolved");
  }
}

function selectCell(cell) {
  state.selectedCell = cell;
  updateBoardHighlights(elements.board, state.selectedCell);
  renderStatus(elements.status, `Selected row ${cell.row + 1}, column ${cell.column + 1} · choose a neighbor`);
}

/** A non-neighbor click selects a new tile and never changes the board. */
function handleTileActivation(cell) {
  if (state.isBusy) return;

  // The first tile click starts play and still counts as the first selection.
  if (!state.started) startGame();

  if (state.moves <= 0) {
    renderStatus(elements.status, "No moves remain · restart to play again");
    return;
  }

  if (!state.selectedCell) {
    selectCell(cell);
    return;
  }

  const first = state.selectedCell;
  if (first.row === cell.row && first.column === cell.column) {
    state.selectedCell = null;
    updateBoardHighlights(elements.board, null);
    renderStatus(elements.status, "Selection cleared · choose a tile");
    return;
  }

  if (!areAdjacent(first, cell)) {
    selectCell(cell);
    return;
  }

  state.selectedCell = null;
  updateBoardHighlights(elements.board, null);
  void trySwap(first, cell);
}

function startGame() {
  if (state.isBusy) return;
  state.started = true;
  elements.startButton.setAttribute("aria-pressed", "true");
  renderStatus(elements.status, "Mission active · select a tile to begin");
}

function restartGame() {
  if (state.isBusy) return;

  state.score = 0;
  state.moves = startingMoves;
  state.level = 1;
  state.started = true;
  refreshBoard();
  elements.startButton.setAttribute("aria-pressed", "true");
  renderStatus(elements.status, "Mission reset · select a tile to begin");
}

// Load the board and legend, then listen once on the board for all tile clicks.
renderEquipmentLegend(elements.legend, equipment);
refreshBoard();
attachBoardInput(elements.board, handleTileActivation);

elements.startButton.addEventListener("click", startGame);
elements.restartButton.addEventListener("click", restartGame);
