const difficultyGroups = [
  { name: "Easy", first: 1, last: 10, note: "Operations 01–10" },
  { name: "Normal", first: 11, last: 25, note: "Operations 11–25" },
  { name: "Medium", first: 26, last: 45, note: "Operations 26–45" },
  { name: "Hard", first: 46, last: 65, note: "Operations 46–65" },
  { name: "Expert", first: 66, last: 85, note: "Operations 66–85" },
  { name: "Master", first: 86, last: 100, note: "Operations 86–100" },
];

const levelNumberFormatter = new Intl.NumberFormat("en-US", {
  minimumIntegerDigits: 2,
  useGrouping: false,
});

/** Build and control the level selection screen without owning game progress. */
export function createLevelSelector({
  overlay,
  dialog,
  content,
  groupsContainer,
  summary,
  openButton,
  closeButton,
  openButtonCount,
  levels,
  getProgress,
  onSelect,
  canOpen = () => true,
}) {
  let invokingButton = openButton;
  let closeTimer = null;

  function render() {
    const progress = getProgress();
    const unlockedLevel = Number.isInteger(progress.unlockedLevel)
      ? progress.unlockedLevel
      : 1;
    const completedLevels = new Set(
      Array.isArray(progress.completedLevels) ? progress.completedLevels : [],
    );
    const completedCount = completedLevels.size;

    summary.textContent = `${unlockedLevel} of ${levels.length} levels unlocked · ${completedCount} completed`;
    openButtonCount.textContent = `UNLOCKED ${levelNumberFormatter.format(unlockedLevel)} / ${levelNumberFormatter.format(levels.length)}`;
    groupsContainer.replaceChildren();

    difficultyGroups.forEach((group) => {
      const groupLevels = levels.filter(
        (level) => level.id >= group.first && level.id <= group.last,
      );
      const section = document.createElement("section");
      section.className = `level-select-group level-group-${group.name.toLowerCase()}`;
      section.setAttribute("aria-labelledby", `level-group-${group.name.toLowerCase()}-title`);

      const heading = document.createElement("div");
      heading.className = "level-select-group-heading";

      const titleWrap = document.createElement("div");
      titleWrap.className = "level-select-group-title-wrap";

      const title = document.createElement("h3");
      title.id = `level-group-${group.name.toLowerCase()}-title`;
      title.textContent = group.name;

      const note = document.createElement("span");
      note.className = "level-select-group-range";
      note.textContent = group.note;
      titleWrap.append(title, note);

      const groupCount = document.createElement("span");
      groupCount.className = "level-select-group-count";
      groupCount.textContent = `${groupLevels.length} LEVELS`;
      heading.append(titleWrap, groupCount);

      const grid = document.createElement("div");
      grid.className = "level-select-grid";
      grid.setAttribute("role", "group");
      grid.setAttribute("aria-label", `${group.name} levels ${group.first} through ${group.last}`);

      groupLevels.forEach((level) => {
        const isCompleted = completedLevels.has(level.id);
        const isUnlocked = level.id <= unlockedLevel;
        const isCurrent = level.id === progress.level;
        const stateLabel = isCompleted ? "Completed" : isUnlocked ? "Unlocked" : "Locked";
        const tile = document.createElement("button");
        tile.type = "button";
        tile.className = "level-select-tile";
        tile.dataset.levelId = String(level.id);
        tile.disabled = !isUnlocked;
        tile.setAttribute(
          "aria-label",
          `Level ${level.id}, ${level.difficulty}, ${stateLabel}${isUnlocked ? ". Select to start." : ". Complete earlier levels to unlock."}`,
        );

        if (isCompleted) tile.classList.add("is-completed");
        if (isCurrent) {
          tile.classList.add("is-current");
          tile.setAttribute("aria-current", "step");
        }
        if (!isUnlocked) tile.classList.add("is-locked");

        const topLine = document.createElement("span");
        topLine.className = "level-select-tile-topline";

        const levelLabel = document.createElement("span");
        levelLabel.className = "level-select-tile-label";
        levelLabel.textContent = "LEVEL";

        const marker = document.createElement("span");
        marker.className = "level-select-tile-marker";
        marker.setAttribute("aria-hidden", "true");
        if (!isUnlocked) {
          marker.classList.add("is-lock");
          const lockBody = document.createElement("span");
          lockBody.className = "level-lock-icon";
          marker.append(lockBody);
        } else if (isCompleted) {
          marker.classList.add("is-check");
          marker.textContent = "✓";
        } else {
          marker.textContent = "↗";
        }
        topLine.append(levelLabel, marker);

        const number = document.createElement("strong");
        number.className = "level-select-tile-number";
        number.textContent = levelNumberFormatter.format(level.id);

        const difficulty = document.createElement("span");
        difficulty.className = "level-select-tile-difficulty";
        difficulty.textContent = level.difficulty;

        const stateText = document.createElement("span");
        stateText.className = "level-select-tile-state";
        stateText.textContent = stateLabel;

        tile.append(topLine, number, difficulty, stateText);
        grid.append(tile);
      });

      section.append(heading, grid);
      groupsContainer.append(section);
    });
  }

  function open() {
    if (!canOpen()) return;

    if (closeTimer !== null) {
      window.clearTimeout(closeTimer);
      closeTimer = null;
    }

    invokingButton = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : openButton;
    render();
    overlay.hidden = false;
    overlay.inert = false;
    overlay.setAttribute("aria-hidden", "false");
    document.body.classList.add("level-select-is-open");
    content.scrollTop = 0;
    window.requestAnimationFrame(() => overlay.classList.add("is-open"));
    closeButton.focus();
  }

  function close({ restoreFocus = true } = {}) {
    if (overlay.hidden) return;

    overlay.classList.remove("is-open");
    overlay.setAttribute("aria-hidden", "true");
    overlay.inert = true;
    document.body.classList.remove("level-select-is-open");

    if (closeTimer !== null) window.clearTimeout(closeTimer);
    closeTimer = window.setTimeout(() => {
      overlay.hidden = true;
      closeTimer = null;
    }, 220);

    if (restoreFocus && invokingButton?.isConnected && !invokingButton.disabled) {
      invokingButton.focus();
    }
  }

  function handleTileClick(event) {
    const tile = event.target.closest("button[data-level-id]");
    if (!tile || !groupsContainer.contains(tile) || tile.disabled) return;

    const levelId = Number(tile.dataset.levelId);
    const level = levels.find((item) => item.id === levelId);
    if (!level || levelId > getProgress().unlockedLevel) return;

    close({ restoreFocus: false });
    onSelect(level);
  }

  function handleKeydown(event) {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }

    if (event.key !== "Tab") return;
    const focusable = [...dialog.querySelectorAll(
      "button:not(:disabled), [href], [tabindex]:not([tabindex='-1'])",
    )];
    if (focusable.length === 0) {
      event.preventDefault();
      dialog.focus();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  openButton.addEventListener("click", open);
  closeButton.addEventListener("click", () => close());
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) close();
  });
  overlay.addEventListener("keydown", handleKeydown);
  groupsContainer.addEventListener("click", handleTileClick);

  render();

  return { open, close, refresh: render };
}
