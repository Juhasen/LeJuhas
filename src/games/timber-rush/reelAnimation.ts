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
