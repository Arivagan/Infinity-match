// One delegated click handler supports mouse clicks, touch taps, and keyboard activation.
export function attachBoardInput(boardElement, onTileActivate) {
  function handleBoardClick(event) {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const tile = target.closest(".tile[data-row][data-column]");
    if (!tile || !boardElement.contains(tile)) return;

    onTileActivate({
      row: Number(tile.dataset.row),
      column: Number(tile.dataset.column),
    });
  }

  boardElement.addEventListener("click", handleBoardClick);

  // Returning cleanup keeps this helper easy to reuse in later phases.
  return () => boardElement.removeEventListener("click", handleBoardClick);
}
