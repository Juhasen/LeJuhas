import { GRID_COLS, GRID_ROWS } from './math.ts';

/**
 * Rows each cell of the post-Tumble grid fell to reach its slot, indexed by
 * its new position. Mirrors the gravity in math.ts: per column, survivors keep
 * order and sink; the k refilled top cells fall k rows from above the board.
 */
export function computeFallRows(removed: ReadonlySet<string>): number[][] {
  const fallRows = Array.from({ length: GRID_ROWS }, () =>
    new Array<number>(GRID_COLS).fill(0),
  );
  for (let c = 0; c < GRID_COLS; c++) {
    let writeRow = GRID_ROWS - 1;
    for (let r = GRID_ROWS - 1; r >= 0; r--) {
      if (!removed.has(`${r}-${c}`)) {
        fallRows[writeRow][c] = writeRow - r;
        writeRow--;
      }
    }
    const refills = writeRow + 1;
    for (let r = writeRow; r >= 0; r--) fallRows[r][c] = refills;
  }
  return fallRows;
}
