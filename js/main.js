import { renderEquipmentLegend, renderGameBoard, renderStats, renderStatus } from "./render.js";

// The equipment catalog is local to the project; no network calls are needed.
const equipment = [
  { name: "Kinetic Gauntlet", icon: "./assets/equipment/kinetic-gauntlet.svg", glow: "rgba(92, 204, 255, 0.35)" },
  { name: "Pulse Shield", icon: "./assets/equipment/pulse-shield.svg", glow: "rgba(107, 148, 255, 0.36)" },
  { name: "Plasma Visor", icon: "./assets/equipment/plasma-visor.svg", glow: "rgba(184, 112, 255, 0.35)" },
  { name: "Grappling Hook", icon: "./assets/equipment/grappling-hook.svg", glow: "rgba(255, 177, 91, 0.34)" },
  { name: "Energy Core", icon: "./assets/equipment/energy-core.svg", glow: "rgba(90, 245, 208, 0.34)" },
  { name: "Rocket Boots", icon: "./assets/equipment/rocket-boots.svg", glow: "rgba(255, 111, 143, 0.33)" },
];

const boardSize = 8;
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
  moves: 30,
  level: 1,
  targetScore: 1500,
  started: false,
};

/** Build a new board by randomly choosing one of the six equipment types. */
function createRandomBoard() {
  return Array.from({ length: boardSize }, () =>
    Array.from({ length: boardSize }, () => Math.floor(Math.random() * equipment.length)),
  );
}

/** Draw the whole preview and its HUD after a board reset. */
function refreshBoard() {
  state.board = createRandomBoard();
  renderGameBoard(elements.board, state.board, equipment);
  renderStats(elements, state);
}

/** Start the preview session without enabling puzzle interactions yet. */
function startGame() {
  state.started = true;
  renderStatus(elements.status, "Mission started · board controls arrive in Phase 2");
  elements.startButton.setAttribute("aria-pressed", "true");
}

/** Reset the visible stats and make a fresh randomized equipment layout. */
function restartGame() {
  state.score = 0;
  state.moves = 30;
  state.level = 1;
  state.started = false;
  refreshBoard();
  renderStatus(elements.status, "Mission reset · a fresh board is ready");
  elements.startButton.setAttribute("aria-pressed", "false");
}

// Draw the first board as soon as the browser has loaded this module.
renderEquipmentLegend(elements.legend, equipment);
refreshBoard();

elements.startButton.addEventListener("click", startGame);
elements.restartButton.addEventListener("click", restartGame);
