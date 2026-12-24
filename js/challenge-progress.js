import { countRemainingRequiredBarriers } from "./obstacles.js";

/** Return the active objective's progress in a shape shared by HUD and game flow. */
export function getChallengeProgress(levelConfig, state = {}) {
  const objective = levelConfig?.challenge?.objective;
  const isMatchCount = objective?.type === "match-count";
  const isClearArea = objective?.type === "clear-area";
  const type = isMatchCount ? "match-count" : isClearArea ? "clear-area" : "score";
  const target = isMatchCount
    ? objective.targetMatches
    : isClearArea
      ? objective.targetTiles
      : objective?.targetScore ?? levelConfig?.targetScore ?? 0;
  const currentValue = isMatchCount
    ? state.matchesCompleted
    : isClearArea
      ? state.clearedMarkedTiles
      : state.score;
  const current = Number.isFinite(currentValue) ? Math.max(0, currentValue) : 0;
  const displayCurrent = Math.min(current, target);
  const requiredBarriersRemaining = countRemainingRequiredBarriers(state.obstacles);
  const objectiveComplete = target > 0 && current >= target;

  return {
    type,
    current,
    displayCurrent,
    target,
    objectiveComplete,
    requiredBarriersRemaining,
    complete: objectiveComplete && requiredBarriersRemaining === 0,
    progressPercent: target > 0 ? (displayCurrent / target) * 100 : 0,
  };
}

/** A completed objective wins on the last move; otherwise zero moves is game over. */
export function getChallengeOutcome(levelConfig, state = {}) {
  if (getChallengeProgress(levelConfig, state).complete) return "complete";
  return state.moves <= 0 ? "game-over" : "playing";
}
