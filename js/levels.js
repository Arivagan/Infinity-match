// Keep level tuning here so moves, targets, and future challenges are easy to adjust.
// Each row is [id, difficulty, moves, targetScore]. The first three rows preserve
// the move and target values used by the original three-level game.
const levelSettings = [
  [1, "Easy", 15, 1500],
  [2, "Easy", 10, 2000],
  [3, "Easy", 8, 2500],
  [4, "Easy", 9, 2600],
  [5, "Easy", 9, 2700],
  [6, "Easy", 9, 2800],
  [7, "Easy", 9, 2900],
  [8, "Easy", 9, 3000],
  [9, "Easy", 9, 3100],
  [10, "Easy", 9, 3200],
  [11, "Normal", 10, 3300],
  [12, "Normal", 10, 3350],
  [13, "Normal", 10, 3400],
  [14, "Normal", 10, 3450],
  [15, "Normal", 10, 3500],
  [16, "Normal", 10, 3550],
  [17, "Normal", 10, 3600],
  [18, "Normal", 10, 3650],
  [19, "Normal", 10, 3700],
  [20, "Normal", 10, 3750],
  [21, "Normal", 10, 3800],
  [22, "Normal", 10, 3850],
  [23, "Normal", 10, 3900],
  [24, "Normal", 10, 3950],
  [25, "Normal", 10, 4000],
  [26, "Medium", 11, 4050],
  [27, "Medium", 11, 4100],
  [28, "Medium", 11, 4150],
  [29, "Medium", 11, 4200],
  [30, "Medium", 11, 4250],
  [31, "Medium", 11, 4300],
  [32, "Medium", 11, 4350],
  [33, "Medium", 11, 4400],
  [34, "Medium", 11, 4450],
  [35, "Medium", 11, 4500],
  [36, "Medium", 11, 4550],
  [37, "Medium", 11, 4600],
  [38, "Medium", 11, 4650],
  [39, "Medium", 11, 4700],
  [40, "Medium", 11, 4750],
  [41, "Medium", 11, 4800],
  [42, "Medium", 11, 4850],
  [43, "Medium", 11, 4900],
  [44, "Medium", 11, 4950],
  [45, "Medium", 11, 5000],
  [46, "Hard", 12, 5050],
  [47, "Hard", 12, 5100],
  [48, "Hard", 12, 5150],
  [49, "Hard", 12, 5200],
  [50, "Hard", 12, 5250],
  [51, "Hard", 12, 5300],
  [52, "Hard", 12, 5350],
  [53, "Hard", 12, 5400],
  [54, "Hard", 12, 5450],
  [55, "Hard", 12, 5500],
  [56, "Hard", 12, 5550],
  [57, "Hard", 12, 5600],
  [58, "Hard", 12, 5650],
  [59, "Hard", 12, 5700],
  [60, "Hard", 12, 5750],
  [61, "Hard", 12, 5800],
  [62, "Hard", 12, 5850],
  [63, "Hard", 12, 5900],
  [64, "Hard", 12, 5950],
  [65, "Hard", 12, 6000],
  [66, "Expert", 13, 6050],
  [67, "Expert", 13, 6100],
  [68, "Expert", 13, 6150],
  [69, "Expert", 13, 6200],
  [70, "Expert", 13, 6250],
  [71, "Expert", 13, 6300],
  [72, "Expert", 13, 6350],
  [73, "Expert", 13, 6400],
  [74, "Expert", 13, 6450],
  [75, "Expert", 13, 6500],
  [76, "Expert", 13, 6550],
  [77, "Expert", 13, 6600],
  [78, "Expert", 13, 6650],
  [79, "Expert", 13, 6700],
  [80, "Expert", 13, 6750],
  [81, "Expert", 13, 6800],
  [82, "Expert", 13, 6850],
  [83, "Expert", 13, 6900],
  [84, "Expert", 13, 6950],
  [85, "Expert", 13, 7000],
  [86, "Master", 14, 7050],
  [87, "Master", 14, 7100],
  [88, "Master", 14, 7150],
  [89, "Master", 14, 7200],
  [90, "Master", 14, 7250],
  [91, "Master", 14, 7300],
  [92, "Master", 14, 7350],
  [93, "Master", 14, 7400],
  [94, "Master", 14, 7450],
  [95, "Master", 14, 7500],
  [96, "Master", 14, 7550],
  [97, "Master", 14, 7600],
  [98, "Master", 14, 7650],
  [99, "Master", 14, 7700],
  [100, "Master", 14, 7750],
];

const difficultyRanges = [
  { first: 1, last: 10, difficulty: "Easy" },
  { first: 11, last: 25, difficulty: "Normal" },
  { first: 26, last: 45, difficulty: "Medium" },
  { first: 46, last: 65, difficulty: "Hard" },
  { first: 66, last: 85, difficulty: "Expert" },
  { first: 86, last: 100, difficulty: "Master" },
];

// These are configuration-only placeholders. Later phases can add mechanics
// while the current game continues to use its score target as before.
function createChallenge(targetScore) {
  return {
    objective: {
      type: "score",
      targetScore,
    },
    board: {
      obstacles: [],
    },
  };
}

export const levels = levelSettings.map(([id, difficulty, moves, targetScore]) => ({
  id,
  // Keep the old property available for current game and save code.
  number: id,
  name: `Level ${id}`,
  difficulty,
  moves,
  targetScore,
  challenge: createChallenge(targetScore),
}));

/**
 * Validate the level catalog and throw when a configuration is inconsistent.
 * This also runs once when this module loads so bad level data fails early.
 */
export function validateLevelCatalog(catalog = levels) {
  if (!Array.isArray(catalog) || catalog.length !== 100) {
    throw new Error("The level catalog must contain exactly 100 levels.");
  }

  const ids = new Set();

  for (const level of catalog) {
    if (!level || !Number.isInteger(level.id) || level.id < 1 || level.id > 100) {
      throw new Error("Every level must have a numeric ID from 1 through 100.");
    }
    if (ids.has(level.id)) {
      throw new Error(`Duplicate level ID: ${level.id}.`);
    }
    ids.add(level.id);

    const expectedDifficulty = difficultyRanges.find(
      ({ first, last }) => level.id >= first && level.id <= last,
    )?.difficulty;

    if (level.difficulty !== expectedDifficulty) {
      throw new Error(`Level ${level.id} must use the ${expectedDifficulty} difficulty group.`);
    }
    if (level.number !== level.id) {
      throw new Error(`Level ${level.id} must preserve its number compatibility alias.`);
    }
    if (typeof level.name !== "string" || level.name.trim() === "") {
      throw new Error(`Level ${level.id} must have a non-empty name.`);
    }
    if (!Number.isInteger(level.moves) || level.moves <= 0) {
      throw new Error(`Level ${level.id} must have a positive integer move limit.`);
    }
    if (!Number.isInteger(level.targetScore) || level.targetScore <= 0) {
      throw new Error(`Level ${level.id} must have a positive integer target score.`);
    }

    const challenge = level.challenge;
    if (
      !challenge ||
      typeof challenge !== "object" ||
      challenge.objective?.type !== "score" ||
      challenge.objective.targetScore !== level.targetScore ||
      !challenge.board ||
      !Array.isArray(challenge.board.obstacles) ||
      challenge.board.obstacles.length !== 0
    ) {
      throw new Error(`Level ${level.id} has an invalid basic challenge configuration.`);
    }
  }

  for (let expectedId = 1; expectedId <= 100; expectedId += 1) {
    if (!ids.has(expectedId)) {
      throw new Error(`The level catalog is missing ID ${expectedId}.`);
    }
  }

  return true;
}

/** Return one level's settings, or null when that level does not exist. */
export function getLevelConfig(levelNumber) {
  return levels.find((level) => level.number === levelNumber) ?? null;
}

validateLevelCatalog();
