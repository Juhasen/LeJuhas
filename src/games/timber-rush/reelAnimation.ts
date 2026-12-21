import {
  pickSymbol,
  type CellPosition,
  type PaylineWin,
  type ScatterWin,
  type SymbolId,
} from './math.ts';

export const REEL_DURATIONS_MS = [480, 620, 760, 900, 1020] as const;
export const REEL_FILLER_COUNTS = [6, 8, 10, 12, 14] as const;
export const REDUCED_MOTION_SPIN_MS = 150;

export function buildReelStrip(
  prevCol: readonly [SymbolId, SymbolId, SymbolId],
  nextCol: readonly [SymbolId, SymbolId, SymbolId],
  fillerCount: number,
  rng: () => number,
): readonly SymbolId[] {
  const fillers: SymbolId[] = [];
  for (let i = 0; i < fillerCount; i++) {
    fillers.push(pickSymbol(rng));
  }
  return [...nextCol, ...fillers, ...prevCol];
}

export function getPaylineSvgPoints(
  positions: readonly CellPosition[],
): string {
  return positions
    .map(([row, col]) => `${col * 100 + 50},${row * 100 + 50}`)
    .join(' ');
}

/** Rows scrolled after `elapsedMs`, eased cubic-out, from 0 to `stripLength - 3`. */
export function getReelOffset(
  elapsedMs: number,
  durationMs: number,
  stripLength: number,
): number {
  const t =
    durationMs > 0 ? Math.min(Math.max(elapsedMs / durationMs, 0), 1) : 1;
  return (1 - (1 - t) ** 3) * (stripLength - 3);
}

/** Flat `[x0, y0, x1, y1, …]` cell centres for `Graphics.poly`. */
export function getPaylinePoints(
  positions: readonly CellPosition[],
  cellSize: number,
): number[] {
  return positions.flatMap(([row, col]) => [
    col * cellSize + cellSize / 2,
    row * cellSize + cellSize / 2,
  ]);
}

export function getWinningCellKeys(
  paylineWins: readonly PaylineWin[],
  scatterWin: ScatterWin | null,
): ReadonlySet<string> {
  const keys = new Set<string>();
  for (const win of paylineWins) {
    for (const [row, col] of win.positions) {
      keys.add(`${row}-${col}`);
    }
  }
  if (scatterWin) {
    for (const [row, col] of scatterWin.positions) {
      keys.add(`${row}-${col}`);
    }
  }
  return keys;
}
