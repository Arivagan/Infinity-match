// Keep level tuning here so moves and targets are easy to adjust later.
export const levels = [
  { number: 1, difficulty: "Easy", moves: 15, targetScore: 1500 },
  { number: 2, difficulty: "Medium", moves: 10, targetScore: 2000 },
  { number: 3, difficulty: "Hard", moves: 8, targetScore: 2500 },
];

/** Return one level's settings, or null when that level does not exist. */
export function getLevelConfig(levelNumber) {
  return levels.find((level) => level.number === levelNumber) ?? null;
}
