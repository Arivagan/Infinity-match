import { areAdjacent, createBoardWithoutMatches, swapCells } from "./board.js";
import { attachBoardInput } from "./input.js";
import {
  findMatches,
  findNewMatches,
  getCellKey,
  getUniqueMatchedCells,
} from "./matches.js";
import {
  renderEquipmentLegend,
  renderGameBoard,
  renderStats,
  renderStatus,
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
const matchHighlightTime = 700;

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

  const firstRect = firstTile.getBoundingClientRect();
  const secondRect = secondTile.getBoundingClientRect();

  return new Map([
    [getCellKey(first), { x: secondRect.left - firstRect.left, y: secondRect.top - firstRect.top }],
    [getCellKey(second), { x: firstRect.left - secondRect.left, y: firstRect.top - secondRect.top }],
  ]);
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

  const matchedCells = getUniqueMatchedCells(newMatches);
  const matchedCellKeys = new Set(matchedCells.map(getCellKey));
  const pointsEarned = matchedCells.length * 100;

  state.moves -= 1;
  state.score += pointsEarned;
  renderStats(elements, state);

  // Matched equipment stays on the board in Phase 2; it is only highlighted.
  drawBoard({ matchedCells: matchedCellKeys });
  const tileWord = matchedCells.length === 1 ? "tile" : "tiles";
  renderStatus(elements.status, `${matchedCells.length} matched ${tileWord} · +${pointsEarned} points`);
  await wait(matchHighlightTime);

  updateBoardHighlights(elements.board, null);
  setBusy(false);
  if (state.moves === 0) {
    renderStatus(elements.status, "No moves remain · restart to play again");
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

  if (!state.started) {
    renderStatus(elements.status, "Press Start Game to activate the board");
    return;
  }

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
