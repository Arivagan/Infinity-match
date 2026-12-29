// Small DOM effects keep the visual polish reusable without a game library.
const matchColors = ["#70dfff", "#a68cff", "#ffd479"];
const gameOverColors = ["#ff6d91", "#a77dff", "#d35cff"];
let particleLayer = null;

function motionIsReduced() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

function getParticleLayer() {
  if (particleLayer?.isConnected) return particleLayer;

  particleLayer = document.createElement("div");
  particleLayer.className = "effect-layer";
  particleLayer.setAttribute("aria-hidden", "true");
  document.body.append(particleLayer);
  return particleLayer;
}

function getCellCenter(boardElement, cell) {
  const tile = boardElement.querySelector(
    `[data-row="${cell.row}"][data-column="${cell.column}"]`,
  );
  if (!tile) return null;

  const bounds = tile.getBoundingClientRect();
  return { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 };
}

function getGroupCenter(boardElement, cells) {
  const centers = cells.map((cell) => getCellCenter(boardElement, cell)).filter(Boolean);
  if (centers.length === 0) return null;

  return centers.reduce(
    (center, point) => ({ x: center.x + point.x / centers.length, y: center.y + point.y / centers.length }),
    { x: 0, y: 0 },
  );
}

function removeAfter(element, milliseconds) {
  window.setTimeout(() => element.remove(), milliseconds);
}

/** Clear short-lived particles when a new level replaces the result screen. */
export function clearVisualEffects() {
  particleLayer?.replaceChildren();
}

function addParticle(layer, x, y, colors, className = "") {
  const particle = document.createElement("i");
  const angle = Math.random() * Math.PI * 2;
  const distance = 24 + Math.random() * 58;
  const duration = 360 + Math.random() * 260;

  particle.className = `effect-particle ${className}`.trim();
  particle.style.left = `${x}px`;
  particle.style.top = `${y}px`;
  particle.style.setProperty("--particle-color", colors[Math.floor(Math.random() * colors.length)]);
  particle.style.setProperty("--particle-x", `${Math.cos(angle) * distance}px`);
  particle.style.setProperty("--particle-y", `${Math.sin(angle) * distance}px`);
  particle.style.setProperty("--particle-time", `${duration}ms`);
  layer.append(particle);
  removeAfter(particle, duration + 80);
}

function addScreenGlow(layer, className) {
  const glow = document.createElement("div");
  glow.className = `effect-screen-glow ${className}`;
  layer.append(glow);
  removeAfter(glow, 520);
}

/** Burst a restrained ring and a capped number of sparks over a match. */
export function playMatchExplosion(boardElement, matchedCells) {
  if (matchedCells.length === 0 || motionIsReduced()) return;

  const center = getGroupCenter(boardElement, matchedCells);
  if (!center) return;

  const layer = getParticleLayer();
  const ring = document.createElement("i");
  ring.className = "effect-explosion-ring";
  ring.style.left = `${center.x}px`;
  ring.style.top = `${center.y}px`;
  layer.append(ring);
  removeAfter(ring, 520);

  const sparkCount = Math.min(36, Math.max(14, matchedCells.length * 4));
  for (let index = 0; index < sparkCount; index += 1) {
    addParticle(layer, center.x, center.y, matchColors);
  }

  addScreenGlow(layer, "is-match-glow");
}

/** Expand a blue-violet pulse from each bomb in a bounded chain reaction. */
export function playEnergyBombExplosion(boardElement, detonatedBombs, affectedCells) {
  if (detonatedBombs.length === 0 || motionIsReduced()) return;

  const layer = getParticleLayer();
  const colors = ["#71e4ff", "#a88aff", "#f4d1ff"];
  const centers = detonatedBombs.slice(0, 8)
    .map((bomb) => ({ bomb, center: getCellCenter(boardElement, bomb) }))
    .filter(({ center }) => center);
  if (centers.length === 0) return;

  centers.forEach(({ bomb, center }) => {
    const tile = boardElement.querySelector(
      `[data-row="${bomb.row}"][data-column="${bomb.column}"]`,
    );
    const ring = document.createElement("i");
    ring.className = "effect-energy-bomb-ring";
    ring.style.left = `${center.x}px`;
    ring.style.top = `${center.y}px`;
    ring.style.setProperty("--bomb-ring-size", `${Math.max(64, (tile?.getBoundingClientRect().width ?? 40) * 3.2)}px`);
    layer.append(ring);
    removeAfter(ring, 620);
  });

  const sparkBudget = Math.min(40, Math.max(16, affectedCells.length * 2));
  centers.forEach(({ center }, centerIndex) => {
    const sparksForCenter = Math.ceil(sparkBudget / centers.length);
    for (let index = 0; index < sparksForCenter; index += 1) {
      addParticle(layer, center.x, center.y, colors, "is-bomb-spark");
    }
    // Keep the final chain center visually distinct even on dense boards.
    if (centerIndex === 0 && centers.length > 1) {
      addParticle(layer, center.x, center.y, colors, "is-bomb-spark");
    }
  });

  addScreenGlow(layer, "is-energy-bomb-glow");
}

/** Expand an astral pulse and sparkle across the equipment cleared by Orbs. */
export function playCosmicOrbActivation(boardElement, orbEffects) {
  if (orbEffects.length === 0 || motionIsReduced()) return;

  const layer = getParticleLayer();
  const colors = ["#9ceeff", "#a88aff", "#ffe2a0", "#f4f3ff"];
  const targetPoints = [];
  const visibleOrbs = orbEffects.slice(0, 6);

  visibleOrbs.forEach((orbEffect) => {
    const center = getCellCenter(boardElement, orbEffect);
    if (!center) return;

    const tile = boardElement.querySelector(
      `[data-row="${orbEffect.row}"][data-column="${orbEffect.column}"]`,
    );
    const ringSize = Math.max(58, (tile?.getBoundingClientRect().width ?? 38) * 3.4);
    const ring = document.createElement("i");
    ring.className = "effect-cosmic-orb-ring";
    ring.style.left = `${center.x}px`;
    ring.style.top = `${center.y}px`;
    ring.style.setProperty("--cosmic-ring-size", `${ringSize}px`);
    layer.append(ring);
    removeAfter(ring, 680);

    for (let index = 0; index < 4; index += 1) {
      addParticle(layer, center.x, center.y, colors, "is-cosmic-spark");
    }

    const equipmentCells = orbEffect.cells.filter(
      (cell) => cell.row !== orbEffect.row || cell.column !== orbEffect.column,
    );
    const sampleStep = Math.max(1, Math.ceil(equipmentCells.length / 4));
    equipmentCells.forEach((cell, index) => {
      if (index % sampleStep !== 0) return;
      const point = getCellCenter(boardElement, cell);
      if (point) targetPoints.push(point);
    });
  });

  targetPoints.slice(0, 24).forEach((point) => {
    addParticle(layer, point.x, point.y, colors, "is-cosmic-spark");
  });
  addScreenGlow(layer, "is-cosmic-orb-glow");
}

/** Flash each bounded Lightning beam and add a small set of impact sparks. */
export function playLightningActivation(boardElement, beams) {
  if (beams.length === 0 || motionIsReduced()) return;

  const layer = getParticleLayer();
  const impactPoints = [];
  const sparkPoints = [];

  beams.slice(0, 12).forEach((beam) => {
    const points = beam.cells.map((cell) => getCellCenter(boardElement, cell)).filter(Boolean);
    if (points.length === 0) return;

    const tile = boardElement.querySelector(
      `[data-row="${beam.row}"][data-column="${beam.column}"]`,
    );
    const cellSize = tile?.getBoundingClientRect().width ?? 36;
    const axisPoints = beam.direction === "horizontal"
      ? points.map((point) => point.x)
      : points.map((point) => point.y);
    const start = Math.min(...axisPoints);
    const end = Math.max(...axisPoints);
    const center = {
      x: points.reduce((sum, point) => sum + point.x, 0) / points.length,
      y: points.reduce((sum, point) => sum + point.y, 0) / points.length,
    };
    const bolt = document.createElement("i");
    bolt.className = `effect-lightning-beam is-${beam.direction}`;
    bolt.style.left = `${center.x}px`;
    bolt.style.top = `${center.y}px`;
    bolt.style.width = `${Math.max(cellSize, end - start + cellSize)}px`;
    layer.append(bolt);
    removeAfter(bolt, 440);

    const ends = beam.direction === "horizontal"
      ? points.filter((point) => point.x === start || point.x === end)
      : points.filter((point) => point.y === start || point.y === end);
    ends.slice(0, 2).forEach((point) => impactPoints.push(point));
    points.forEach((point, index) => {
      if (index % Math.max(1, Math.ceil(points.length / 5)) === 0) sparkPoints.push(point);
    });
  });

  impactPoints.slice(0, 18).forEach((point) => {
    const impact = document.createElement("i");
    impact.className = "effect-lightning-impact";
    impact.style.left = `${point.x}px`;
    impact.style.top = `${point.y}px`;
    layer.append(impact);
    removeAfter(impact, 380);
  });

  sparkPoints.slice(0, 18).forEach((point) => {
    addParticle(layer, point.x, point.y, ["#d6fbff", "#68d9ff", "#b28bff"], "is-lightning-spark");
  });
  addScreenGlow(layer, "is-lightning-glow");
}

/** Add quick electric links for a four-tile or crossing match. */
export function playPowerLightning(boardElement, matchedCells) {
  if (matchedCells.length < 4 || motionIsReduced()) return;

  const center = getGroupCenter(boardElement, matchedCells);
  if (!center) return;

  const layer = getParticleLayer();
  matchedCells.slice(0, 5).forEach((cell) => {
    const point = getCellCenter(boardElement, cell);
    if (!point) return;

    const distance = Math.hypot(point.x - center.x, point.y - center.y);
    if (distance < 8) return;

    const bolt = document.createElement("i");
    bolt.className = "effect-lightning";
    bolt.style.left = `${center.x}px`;
    bolt.style.top = `${center.y}px`;
    bolt.style.width = `${distance}px`;
    bolt.style.transform = `rotate(${Math.atan2(point.y - center.y, point.x - center.x)}rad)`;
    layer.append(bolt);
    removeAfter(bolt, 420);
  });

  for (let index = 0; index < 12; index += 1) {
    addParticle(layer, center.x, center.y, matchColors, "is-power-spark");
  }
}

/** Leave short light trails behind a capped sample of falling tiles. */
export function playFallingParticles(boardElement, fallingTiles) {
  if (fallingTiles.length === 0 || motionIsReduced()) return;

  const layer = getParticleLayer();
  fallingTiles.slice(0, 18).forEach(({ from, to }, index) => {
    const source = getCellCenter(boardElement, from);
    const destination = getCellCenter(boardElement, to);
    if (!source || !destination) return;

    const trail = document.createElement("i");
    trail.className = "effect-fall-trail";
    trail.style.left = `${destination.x}px`;
    trail.style.top = `${source.y}px`;
    trail.style.setProperty("--trail-length", `${Math.max(12, destination.y - source.y)}px`);
    trail.style.setProperty("--trail-delay", `${(index % 4) * 18}ms`);
    layer.append(trail);
    removeAfter(trail, 420);
  });
}

/** Ping new equipment as it lands, without spawning a spark for every cell. */
export function playSpawnEffects(boardElement, newTiles) {
  if (newTiles.length === 0 || motionIsReduced()) return;

  const layer = getParticleLayer();
  newTiles.slice(0, 12).forEach((tile, index) => {
    const center = getCellCenter(boardElement, tile);
    if (!center) return;

    const pulse = document.createElement("i");
    pulse.className = "effect-spawn-pulse";
    pulse.style.left = `${center.x}px`;
    pulse.style.top = `${center.y}px`;
    pulse.style.setProperty("--spawn-delay", `${(index % 4) * 28}ms`);
    layer.append(pulse);
    removeAfter(pulse, 480);
  });
}

/** Add a short gold confetti shower to the completed-level dialog. */
export function playLevelCompletedEffects(overlay) {
  overlay.classList.add("is-level-complete");
  if (motionIsReduced()) return;

  const layer = getParticleLayer();
  const colors = ["#ffd36f", "#fff0b3", "#72dcff", "#b69aff"];
  const pieces = 26;
  for (let index = 0; index < pieces; index += 1) {
    const confetti = document.createElement("i");
    confetti.className = "effect-confetti";
    confetti.style.left = `${Math.random() * window.innerWidth}px`;
    confetti.style.top = `${-10 - Math.random() * 100}px`;
    confetti.style.backgroundColor = colors[index % colors.length];
    confetti.style.setProperty("--confetti-drift", `${(Math.random() - 0.5) * 180}px`);
    confetti.style.setProperty("--confetti-drop", `${window.innerHeight * (0.55 + Math.random() * 0.35)}px`);
    confetti.style.setProperty("--confetti-spin", `${360 + Math.random() * 540}deg`);
    confetti.style.setProperty("--confetti-time", `${1100 + Math.random() * 600}ms`);
    confetti.style.setProperty("--confetti-delay", `${Math.random() * 250}ms`);
    layer.append(confetti);
    removeAfter(confetti, 2100);
  }
}

/** Tint and spark the result panel for a brief game-over entrance. */
export function playGameOverEffects(overlay) {
  overlay.classList.add("is-game-over");
  if (motionIsReduced()) return;

  const card = overlay.querySelector(".result-card");
  if (!card) return;
  const bounds = card.getBoundingClientRect();
  const centerX = bounds.left + bounds.width / 2;
  const centerY = bounds.top + bounds.height / 2;
  const layer = getParticleLayer();

  for (let index = 0; index < 14; index += 1) {
    addParticle(layer, centerX, centerY, gameOverColors, "is-gameover-spark");
  }
}
