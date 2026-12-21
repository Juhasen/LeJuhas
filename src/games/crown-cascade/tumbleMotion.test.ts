import { describe, expect, it } from 'vitest';
import {
  GRID_COLS,
  GRID_ROWS,
  SYMBOLS,
  applyTumble,
  type CascadeGrid,
} from './math.ts';
import { computeFallRows } from './tumbleMotion.ts';

function column(fallRows: number[][], c: number): number[] {
  return fallRows.map((row) => row[c]);
}

describe('computeFallRows', () => {
  it('drops the four cells above one removed bottom cell by one row and refills the top', () => {
    const fallRows = computeFallRows(new Set(['4-2']));
    expect(column(fallRows, 2)).toEqual([1, 1, 1, 1, 1]);
    for (let c = 0; c < GRID_COLS; c++) {
      if (c !== 2) expect(column(fallRows, c)).toEqual([0, 0, 0, 0, 0]);
    }
  });

  it('handles two separated removed cells in one column', () => {
    // Rows 1 and 3 removed: row 4 stays, row 2 falls 1, row 0 falls 2, two refills fall 2.
    const fallRows = computeFallRows(new Set(['1-0', '3-0']));
    expect(column(fallRows, 0)).toEqual([2, 2, 2, 1, 0]);
  });

  it('drops the whole board from above when every cell is removed', () => {
    const all = new Set<string>();
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) all.add(`${r}-${c}`);
    }
    const fallRows = computeFallRows(all);
    expect(fallRows.flat()).toEqual(
      Array.from({ length: GRID_ROWS * GRID_COLS }, () => GRID_ROWS),
    );
  });

  it('matches applyTumble gravity for every surviving cell', () => {
    const gridBefore: CascadeGrid = Array.from({ length: GRID_ROWS }, (_, r) =>
      Array.from(
        { length: GRID_COLS },
        (_, c) => SYMBOLS[(r + c) % SYMBOLS.length].id,
      ),
    );
    const removedKeys = ['4-0', '2-0', '0-1', '3-3', '4-3', '1-5', '2-5'];
    const removed = new Set(removedKeys);
    const mask = Array.from({ length: GRID_ROWS }, (_, r) =>
      Array.from({ length: GRID_COLS }, (_, c) => removed.has(`${r}-${c}`)),
    );
    const gridAfter = applyTumble(gridBefore, mask, () => 0);
    const fallRows = computeFallRows(removed);

    for (let c = 0; c < GRID_COLS; c++) {
      const refills = removedKeys.filter((k) => k.endsWith(`-${c}`)).length;
      for (let r = refills; r < GRID_ROWS; r++) {
        expect(gridAfter[r][c]).toBe(gridBefore[r - fallRows[r][c]][c]);
      }
      for (let r = 0; r < refills; r++) {
        expect(fallRows[r][c]).toBe(refills);
      }
    }
  });
});
