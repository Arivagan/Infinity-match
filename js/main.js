import {
  areAdjacent,
  createBoardWithoutMatches,
  shuffleBoard,
  swapCells,
} from "./board.js";
import { resolveCascadeSteps } from "./cascade.js";
import {
  clearVisualEffects,
  playFallingParticles,
  playGameOverEffects,
  playLevelCompletedEffects,
  playEnergyBombExplosion,
  playCosmicOrbActivation,
  playLightningActivation,
  playMatchExplosion,
  playPowerLightning,
  playSpawnEffects,
} from "./effects.js";
import { isEnergyBomb, isEquipmentTile } from "./energy-bomb.js";
import { isLightningTile } from "./lightning.js";
import { isCosmicOrb } from "./cosmic-orb.js";
import { attachBoardInput } from "./input.js";
import { createLevelSelector } from "./level-select.js";
import { getChallengeOutcome, getChallengeProgress } from "./challenge-progress.js";
import {
  clearMarkedCells,
  createMarkedCellSet,
  moveMarkedCellsWithGravity,
  swapMarkedCells,
} from "./marked-area.js";
import { getLevelConfig, levels } from "./levels.js";
import {
  countRemainingRequiredBarriers,
  createObstacleGrid,
  getObstacleAt,
} from "./obstacles.js";
import {
  normalizePlayerProgress,
  savePlayerProgress,
} from "./player-data.js";
import {
  findMatches,
  findNewMatches,
  hasValidMove,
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
const swapAnimationTime = 190;
const matchHighlightTime = 360;
const removalAnimationTime = 260;
const fallAnimationTime = 280;
const refillAnimationTime = 280;
const progressSaveDelay = 500;
const resultSaveDelay = 2300;

const elements = {
  board: document.querySelector("#game-board"),
  legend: document.querySelector("#equipment-legend"),
  score: document.querySelector("#score-value"),
  moves: document.querySelector("#moves-value"),
  level: document.querySelector("#level-value"),
  levelDifficulty: document.querySelector("#level-difficulty"),
  pilotLevel: document.querySelector("#pilot-level"),
  missionHeading: document.querySelector("#mission-heading"),
  missionNumber: document.querySelector("#mission-number"),
  missionTarget: document.querySelector("#mission-target"),
  objectiveLabel: document.querySelector("#objective-label"),
  targetLabel: document.querySelector("#target-label"),
  targetCaption: document.querySelector("#target-caption"),
  target: document.querySelector("#target-value"),
  progress: document.querySelector("#score-progress"),
  progressBar: document.querySelector(".progress-track"),
  progressCurrent: document.querySelector("#progress-current"),
  progressTarget: document.querySelector("#progress-target"),
  status: document.querySelector("#game-status"),
  startButton: document.querySelector("#start-game"),
  restartButton: document.querySelector("#restart-game"),
  levelSelectOpen: document.querySelector("#level-select-open"),
  resultOverlay: document.querySelector("#result-overlay"),
  resultKicker: document.querySelector("#result-kicker"),
  resultTitle: document.querySelector("#result-title"),
  resultMessage: document.querySelector("#result-message"),
  resultLevel: document.querySelector("#result-level"),
  resultScore: document.querySelector("#result-score"),
  resultRetry: document.querySelector("#result-retry"),
  resultNext: document.querySelector("#result-next"),
};

const firstLevel = getLevelConfig(1);
const numberFormatter = new Intl.NumberFormat("en-US");
const state = {
  board: [],
  score: 0,
  matchesCompleted: 0,
  clearedMarkedTiles: 0,
  markedCells: createMarkedCellSet(firstLevel),
  obstacles: createObstacleGrid(boardSize, boardSize, firstLevel.challenge.board.obstacles),
  moves: firstLevel.moves,
  level: firstLevel.number,
  targetScore: firstLevel.targetScore,
  levelConfig: firstLevel,
  unlockedLevel: 1,
  highestScore: 0,
  completedLevels: [],
  started: false,
  isFinished: false,
  isBusy: false,
  selectedCell: null,
};

let cloudPlayerUid = null;
let pendingPlayerProfile = null;
let pendingProgressSave = null;
let progressSaveTimer = null;
let progressSaveInFlight = false;
let levelSelector = null;

function refreshLevelSelector() {
  levelSelector?.refresh();
}

/** Start a new attempt with this level's original challenge targets. */
function resetChallengeState(levelConfig) {
  state.matchesCompleted = 0;
  state.clearedMarkedTiles = 0;
  state.markedCells = createMarkedCellSet(levelConfig);
  state.obstacles = createObstacleGrid(boardSize, boardSize, levelConfig.challenge.board.obstacles);
}

/** Draw a fresh, match-free board and reset its selection. */
function refreshBoard() {
  state.board = createBoardWithoutMatches(boardSize, equipment.length, Math.random, state.obstacles);
  state.selectedCell = null;
  renderGameBoard(elements.board, state.board, equipment, {
    markedCells: state.markedCells,
    obstacles: state.obstacles,
  });
  renderStats(elements, state);
}

function publishCloudSaveStatus(uid, status) {
  window.dispatchEvent(new CustomEvent("infinity:cloud-save-status", {
    detail: { uid, status },
  }));
}

function getProgressSnapshot() {
  state.highestScore = Math.max(state.highestScore, state.score);
  const completedLevels = [...new Set(state.completedLevels)]
    .sort((first, second) => first - second);
  const completedAndUnlockedLevel =
    state.isFinished && getChallengeProgress(state.levelConfig, state).complete
    ? Math.min(levels.length, state.level + 1)
    : state.level;

  return {
    currentLevel: completedAndUnlockedLevel,
    highestScore: state.highestScore,
    completedLevels,
    unlockedLevel: state.unlockedLevel,
  };
}

function scheduleProgressSave() {
  if (!cloudPlayerUid || !pendingProgressSave || state.isBusy) return;
  window.clearTimeout(progressSaveTimer);
  progressSaveTimer = window.setTimeout(() => {
    progressSaveTimer = null;
    void flushProgressSave();
  }, state.isFinished ? resultSaveDelay : progressSaveDelay);
}

function queueProgressSave() {
  if (!cloudPlayerUid || state.isBusy) return;

  pendingProgressSave = {
    uid: cloudPlayerUid,
    progress: getProgressSnapshot(),
  };
  scheduleProgressSave();
}

async function flushProgressSave() {
  if (
    !pendingProgressSave ||
    !cloudPlayerUid ||
    pendingProgressSave.uid !== cloudPlayerUid ||
    state.isBusy ||
    progressSaveInFlight
  ) return;

  const request = pendingProgressSave;
  pendingProgressSave = null;
  progressSaveInFlight = true;
  let waitForReconnect = false;
  publishCloudSaveStatus(request.uid, "saving");

  try {
    const savedProgress = await savePlayerProgress(request.uid, request.progress);
    if (cloudPlayerUid === request.uid) {
      state.highestScore = Math.max(state.highestScore, savedProgress.highestScore);
      state.unlockedLevel = Math.max(state.unlockedLevel, savedProgress.unlockedLevel);
      state.completedLevels = [...new Set([
        ...state.completedLevels,
        ...savedProgress.completedLevels,
      ])].sort((first, second) => first - second);
      refreshLevelSelector();
      publishCloudSaveStatus(request.uid, "saved");
    }
  } catch (error) {
    if (cloudPlayerUid === request.uid) {
      const isOffline = !navigator.onLine ||
        error?.code === "unavailable" ||
        error?.code === "deadline-exceeded";

      if (isOffline) {
        // Keep only the newest stable snapshot in memory until the network returns.
        if (!pendingProgressSave || pendingProgressSave.uid !== request.uid) {
          pendingProgressSave = request;
        }
        waitForReconnect = true;
        publishCloudSaveStatus(request.uid, "offline");
      } else if (error?.code === "player/not-found") {
        cloudPlayerUid = null;
        pendingProgressSave = null;
        publishCloudSaveStatus(request.uid, "error");
      } else {
        publishCloudSaveStatus(request.uid, "error");
      }
    }
  } finally {
    progressSaveInFlight = false;
    if (pendingProgressSave && navigator.onLine && !waitForReconnect) scheduleProgressSave();
  }
}

function clearPendingProgressSave() {
  window.clearTimeout(progressSaveTimer);
  progressSaveTimer = null;
  pendingProgressSave = null;
}

/** Apply a loaded account save only when the board is not resolving a turn. */
function applyPendingPlayerProfile() {
  if (!pendingPlayerProfile || state.isBusy) return false;

  const { uid, progress } = pendingPlayerProfile;
  pendingPlayerProfile = null;
  clearPendingProgressSave();
  cloudPlayerUid = uid;

  const restored = normalizePlayerProgress(progress);
  const levelConfig = getLevelConfig(restored.currentLevel) ?? getLevelConfig(1);
  state.level = levelConfig.number;
  state.levelConfig = levelConfig;
  state.targetScore = levelConfig.targetScore;
  state.score = 0;
  resetChallengeState(levelConfig);
  state.moves = levelConfig.moves;
  state.highestScore = restored.highestScore;
  state.completedLevels = restored.completedLevels;
  state.unlockedLevel = restored.unlockedLevel;
  state.started = false;
  state.isFinished = false;
  state.selectedCell = null;
  refreshLevelSelector();

  elements.startButton.setAttribute("aria-pressed", "false");
  hideResult();
  refreshBoard();
  renderStatus(
    elements.status,
    `Saved progress restored · Level ${levelConfig.number} · ${levelConfig.difficulty}`,
  );
  return true;
}

window.addEventListener("infinity:player-profile-ready", (event) => {
  const { uid, progress } = event.detail ?? {};
  if (!uid || !progress) return;

  pendingPlayerProfile = { uid, progress };
  applyPendingPlayerProfile();
});

window.addEventListener("infinity:player-profile-unavailable", (event) => {
  if (event.detail?.loading) return;

  cloudPlayerUid = null;
  pendingPlayerProfile = null;
  clearPendingProgressSave();
});

window.addEventListener("infinity:player-signed-out", () => {
  cloudPlayerUid = null;
  pendingPlayerProfile = null;
  clearPendingProgressSave();
});

window.addEventListener("online", () => {
  if (pendingProgressSave) scheduleProgressSave();
});

function hideResult() {
  clearVisualEffects();
  elements.resultOverlay.hidden = true;
  elements.resultOverlay.setAttribute("aria-hidden", "true");
  elements.resultOverlay.classList.remove("is-visible", "is-level-complete", "is-game-over");
}

/** Load a level's settings and create a fresh board for that attempt. */
function startLevel(levelNumber) {
  const levelConfig = getLevelConfig(levelNumber);
  if (!levelConfig || levelNumber > state.unlockedLevel) return false;

  state.level = levelConfig.number;
  state.levelConfig = levelConfig;
  state.targetScore = levelConfig.targetScore;
  state.score = 0;
  resetChallengeState(levelConfig);
  state.moves = levelConfig.moves;
  state.started = true;
  state.isFinished = false;
  state.selectedCell = null;
  refreshLevelSelector();

  elements.startButton.setAttribute("aria-pressed", "true");
  hideResult();
  refreshBoard();
  renderStatus(
    elements.status,
    `Level ${levelConfig.number} · ${levelConfig.difficulty} · ${levelConfig.moves} moves`,
  );
  elements.board.querySelector(".tile")?.focus();
  queueProgressSave();
  return true;
}

/** Show the result after the board has finished resolving all cascades. */
function showLevelResult(completed) {
  if (state.isFinished) return;
  state.isFinished = true;
  elements.resultLevel.textContent = `${String(state.level).padStart(2, "0")} · ${state.levelConfig.difficulty}`;
  elements.resultScore.textContent = String(state.score).padStart(6, "0");
  elements.resultRetry.textContent = state.level === levels.length ? "Replay level" : "Retry level";
  elements.resultNext.hidden = !completed || state.level >= levels.length;

  if (completed) {
    state.completedLevels = [...new Set([...state.completedLevels, state.level])]
      .sort((first, second) => first - second);
    state.highestScore = Math.max(state.highestScore, state.score);
    state.unlockedLevel = Math.max(state.unlockedLevel, Math.min(state.level + 1, levels.length));
    refreshLevelSelector();
    elements.resultKicker.textContent = state.level === levels.length ? "ALL OPERATIONS COMPLETE" : "MISSION COMPLETE";
    elements.resultTitle.textContent = state.level === levels.length ? "All Levels Complete" : "Level Completed";
    elements.resultMessage.textContent = state.level === levels.length
      ? `You cleared all ${levels.length} levels. Replay this level whenever you are ready.`
      : `Level ${state.levelConfig.number} · ${state.levelConfig.difficulty} is complete. Level ${state.level + 1} is now unlocked.`;
  } else {
    elements.resultKicker.textContent = "MISSION ENDED";
    elements.resultTitle.textContent = "Game Over";
    const challengeProgress = getChallengeProgress(state.levelConfig, state);
    const barrierMessage = challengeProgress.requiredBarriersRemaining > 0
      ? ` Clear ${challengeProgress.requiredBarriersRemaining} required energy ${challengeProgress.requiredBarriersRemaining === 1 ? "barrier" : "barriers"} as well.`
      : "";
    elements.resultMessage.textContent = challengeProgress.type === "match-count"
      ? `You completed ${challengeProgress.current} of ${challengeProgress.target} matches.${barrierMessage} Retry Level ${state.level} with ${state.levelConfig.moves} moves.`
      : challengeProgress.type === "clear-area"
        ? `You cleared ${challengeProgress.current} of ${challengeProgress.target} marked tiles.${barrierMessage} Retry Level ${state.level} with ${state.levelConfig.moves} moves.`
        : `You reached ${numberFormatter.format(state.score)} of ${numberFormatter.format(state.targetScore)} points.${barrierMessage} Retry Level ${state.level} with ${state.levelConfig.moves} moves.`;
  }

  elements.resultOverlay.hidden = false;
  elements.resultOverlay.setAttribute("aria-hidden", "false");
  if (completed) {
    playLevelCompletedEffects(elements.resultOverlay);
  } else {
    playGameOverEffects(elements.resultOverlay);
  }
  window.requestAnimationFrame(() => elements.resultOverlay.classList.add("is-visible"));
  (elements.resultNext.hidden ? elements.resultRetry : elements.resultNext).focus();
}

/** Draw board changes while keeping selection and animation options in one place. */
function drawBoard(options = {}) {
  renderGameBoard(elements.board, state.board, equipment, {
    selectedCell: state.selectedCell,
    markedCells: state.markedCells,
    obstacles: state.obstacles,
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
    let segmentTop = 0;
    for (let boardRow = 0; boardRow < row; boardRow += 1) {
      if (getObstacleAt(state.obstacles, boardRow, column)) segmentTop = boardRow + 1;
    }

    offsets.set(getCellKey({ row, column }), {
      x: 0,
      y: -destination.offsetHeight - (row - segmentTop) * rowPitch,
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
  elements.levelSelectOpen.disabled = isBusy;
  if (!isBusy && pendingProgressSave) scheduleProgressSave();
}

function wait(milliseconds) {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

/** Select one tile, reverse a failed swap, or score a newly created match. */
async function trySwap(first, second) {
  setBusy(true);

  const matchesBeforeSwap = findMatches(state.board, state.obstacles);
  const swapOffsets = getSwapOffsets(first, second);
  const firstTile = state.board[first.row][first.column];
  const secondTile = state.board[second.row][second.column];
  const firstIsSpecial = isEnergyBomb(firstTile) || isLightningTile(firstTile) || isCosmicOrb(firstTile);
  const secondIsSpecial = isEnergyBomb(secondTile) || isLightningTile(secondTile) || isCosmicOrb(secondTile);
  const activatedSpecial = firstIsSpecial && isEquipmentTile(secondTile, equipment.length)
    ? {
      row: second.row,
      column: second.column,
      selectedType: isCosmicOrb(firstTile) ? secondTile : undefined,
    }
    : secondIsSpecial && isEquipmentTile(firstTile, equipment.length)
      ? {
        row: first.row,
        column: first.column,
        selectedType: isCosmicOrb(secondTile) ? firstTile : undefined,
      }
      : null;
  if (!swapCells(state.board, first, second, state.obstacles)) {
    setBusy(false);
    return;
  }
  state.markedCells = swapMarkedCells(state.markedCells, first, second);

  const matchesAfterSwap = findMatches(state.board, state.obstacles);
  const newMatches = findNewMatches(matchesBeforeSwap, matchesAfterSwap, [first, second]);

  // The moved icons travel into their new cells before the result is shown.
  drawBoard({ swapOffsets });
  await wait(swapAnimationTime);

  if (newMatches.length === 0 && !activatedSpecial) {
    // An invalid swap returns to the exact board arrangement it started from.
    swapCells(state.board, first, second, state.obstacles);
    state.markedCells = swapMarkedCells(state.markedCells, first, second);
    drawBoard({ swapOffsets: getSwapOffsets(first, second) });
    await wait(swapAnimationTime);
    setBusy(false);
    if (applyPendingPlayerProfile()) return;
    renderStatus(elements.status, "No new match · swap reversed · move not used");
    return;
  }

  // One player swap spends exactly one move, no matter how many cascades follow.
  state.moves -= 1;
  renderStats(elements, state);

  let cascadeCount = 0;
  let cascadeLimitReached = false;
  const cascadeSteps = resolveCascadeSteps(
    state.board,
    newMatches,
    equipment.length,
    Math.random,
    state.obstacles,
    {
      activatedSpecials: activatedSpecial ? [activatedSpecial] : [],
      preferredSpecialPosition: second,
    },
  );

  for (const step of cascadeSteps) {
    if (step.phase === "clear") {
      const matchedCellKeys = new Set(step.matchedCells.map(getCellKey));
      state.score += step.pointsEarned;
      state.matchesCompleted += step.matchCountEarned;
      let markedTilesClearedThisRound = 0;
      if (state.levelConfig.challenge.objective.type === "clear-area") {
        const markedClear = clearMarkedCells(state.markedCells, step.matchedCells);
        state.markedCells = markedClear.markedCells;
        markedTilesClearedThisRound = markedClear.clearedCount;
        state.clearedMarkedTiles += markedTilesClearedThisRound;
      }
      const barrierDamageText = step.damagedBarriers.length > 0
        ? ` · ${step.damagedBarriers.length} ${step.damagedBarriers.length === 1 ? "barrier" : "barriers"} damaged${step.destroyedBarriers.length > 0 ? ` · ${step.destroyedBarriers.length} destroyed` : ""}`
        : "";
      renderStats(elements, state);

      // Show the match first, then animate each unique tile out of the grid.
      drawBoard({
        matchedCells: matchedCellKeys,
        damagedObstacleCells: new Set(step.damagedBarriers.map(getCellKey)),
      });
      const hasCosmicOrbEffect = step.cosmicOrbEffects.length > 0;
      const hasOtherPowerEffect = step.detonatedBombs.length > 0 || step.triggeredLightnings.length > 0;
      const matchName = hasCosmicOrbEffect && hasOtherPowerEffect
        ? "Cosmic Chain"
        : hasCosmicOrbEffect
          ? "Cosmic Orb"
          : step.detonatedBombs.length > 0 && step.triggeredLightnings.length > 0
            ? "Power Chain"
        : step.detonatedBombs.length > 0
          ? "Energy Bomb"
          : step.triggeredLightnings.length > 0
            ? "Lightning"
            : step.cascadeDepth === 0
              ? "Match"
              : `Cascade ${step.cascadeDepth}`;
      const bonus = step.cascadeDepth * 50;
      const bonusText = bonus > 0 ? ` · +${bonus} cascade bonus per tile` : "";
      const countText = state.levelConfig.challenge.objective.type === "match-count"
        ? ` · +${step.matchCountEarned} ${step.matchCountEarned === 1 ? "match" : "matches"}`
        : "";
      const areaText = markedTilesClearedThisRound > 0
        ? ` · +${markedTilesClearedThisRound} marked ${markedTilesClearedThisRound === 1 ? "tile" : "tiles"}`
        : "";
      renderStatus(
        elements.status,
        `${matchName} · ${step.matchedCells.length} tiles · +${step.pointsEarned} points${bonusText}${countText}${areaText}${barrierDamageText}`,
      );
      if (step.detonatedBombs.length > 0) {
        playEnergyBombExplosion(elements.board, step.detonatedBombs, step.explosionCells);
      }
      if (step.triggeredLightnings.length > 0) {
        playLightningActivation(elements.board, step.lightningBeams);
      }
      if (step.cosmicOrbEffects.length > 0) {
        playCosmicOrbActivation(elements.board, step.cosmicOrbEffects);
      }
      if (
        step.detonatedBombs.length === 0 &&
        step.triggeredLightnings.length === 0 &&
        step.cosmicOrbEffects.length === 0
      ) {
        playMatchExplosion(elements.board, step.matchedCells);
      }
      if (step.powerfulMatch && step.matchedGroupCells.length > 0) {
        playPowerLightning(elements.board, step.matchedGroupCells);
      }
      await wait(matchHighlightTime);
      animateTileRemoval(elements.board, matchedCellKeys);
      await wait(removalAnimationTime);
      if (step.cascadeDepth > 0) cascadeCount = step.cascadeDepth;
    }

    if (step.phase === "gravity") {
      state.markedCells = moveMarkedCellsWithGravity(state.markedCells, step.fallingTiles);
      drawBoard({ fallOffsets: getFallOffsets(step.fallingTiles) });
      playFallingParticles(elements.board, step.fallingTiles);
      await wait(fallAnimationTime);
    }

    if (step.phase === "refill") {
      drawBoard({ spawnOffsets: getSpawnOffsets(step.newTiles) });
      playSpawnEffects(elements.board, step.newTiles);
      await wait(refillAnimationTime);
    }

    if (step.phase === "stabilize") {
      cascadeLimitReached = true;
      drawBoard();
    }
  }

  // The generator stops after a stable scan or its safety fallback.
  const challengeOutcome = getChallengeOutcome(state.levelConfig, state);
  let boardWasRecovered = false;
  if (challengeOutcome === "playing" && !hasValidMove(state.board, state.obstacles)) {
    const shuffled = shuffleBoard(state.board, state.obstacles, state.markedCells);
    if (shuffled) {
      state.board = shuffled.board;
      state.markedCells = shuffled.markedCells;
      drawBoard();
      boardWasRecovered = true;
    }
  }

  setBusy(false);
  if (applyPendingPlayerProfile()) return;
  if (challengeOutcome === "complete") {
    showLevelResult(true);
    queueProgressSave();
    return;
  }

  if (challengeOutcome === "game-over") {
    showLevelResult(false);
  } else if (cascadeLimitReached) {
    renderStatus(elements.status, "Cascade limit reached · board stabilized");
  } else if (boardWasRecovered) {
    renderStatus(elements.status, "Board stable · no valid swaps · equipment reshuffled");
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
  if (state.isBusy || state.isFinished || getObstacleAt(state.obstacles, cell.row, cell.column)) return;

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
  if (state.isBusy || state.isFinished) return;
  state.started = true;
  elements.startButton.setAttribute("aria-pressed", "true");
  renderStatus(
    elements.status,
    `Level ${state.level} active · ${state.levelConfig.difficulty} · ${state.moves} moves`,
  );
  queueProgressSave();
}

function restartGame() {
  if (state.isBusy) return;
  startLevel(state.level);
}

function nextLevel() {
  if (state.isBusy) return;
  startLevel(state.level + 1);
}

// Load the board and legend, then listen once on the board for all tile clicks.
renderEquipmentLegend(elements.legend, equipment);
refreshBoard();
attachBoardInput(elements.board, handleTileActivation);

levelSelector = createLevelSelector({
  overlay: document.querySelector("#level-select-overlay"),
  dialog: document.querySelector(".level-select-dialog"),
  content: document.querySelector("#level-select-content"),
  groupsContainer: document.querySelector("#level-select-groups"),
  summary: document.querySelector("#level-select-summary"),
  openButton: elements.levelSelectOpen,
  closeButton: document.querySelector("#level-select-close"),
  openButtonCount: document.querySelector("#level-select-open-count"),
  levels,
  getProgress: () => state,
  canOpen: () => !state.isBusy && !state.isFinished,
  onSelect: (level) => startLevel(level.id),
});

elements.startButton.addEventListener("click", startGame);
elements.restartButton.addEventListener("click", restartGame);
elements.resultRetry.addEventListener("click", restartGame);
elements.resultNext.addEventListener("click", nextLevel);
