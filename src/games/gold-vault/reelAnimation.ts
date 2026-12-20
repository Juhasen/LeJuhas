import {
  pickCell,
  type Cell,
  type GridPosition,
  type PaylineWin,
} from './math.ts';

export const REEL_DURATIONS_MS = [500, 620, 740, 860, 980] as const;
export const RESPIN_DURATION_MS = 420;
export const REDUCED_MOTION_SPIN_MS = 150;
export const REEL_FILLER_COUNTS = [5, 7, 9, 11, 13] as const;

export function buildReelStrip(
  prevCol: readonly [Cell, Cell, Cell],
  nextCol: readonly [Cell, Cell, Cell],
  fillerCount: number,
  rng: () => number,
): readonly Cell[] {
  const fillers: Cell[] = [];
  for (let i = 0; i < fillerCount; i++) {
    fillers.push(pickCell(rng));
  }
  return [...nextCol, ...fillers, ...prevCol];
}

export function getWinningCellKeys(
  wins: readonly PaylineWin[],
): ReadonlySet<string> {
  const keys = new Set<string>();
  for (const win of wins) {
    for (const [row, col] of win.positions) {
      keys.add(`${row}-${col}`);
    }
  }
  return keys;
}

export function getPaylineSvgPoints(
  positions: readonly GridPosition[],
): string {
  return positions
    .map(([row, col]) => `${col * 100 + 50},${row * 100 + 50}`)
    .join(' ');
}
