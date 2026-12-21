import {
  pickSymbol,
  type PaylineDefinition,
  type PaylineWin,
  type SymbolId,
} from './math.ts';

export const REEL_DURATIONS_MS = [550, 780, 960] as const;
export const REDUCED_MOTION_SPIN_MS = 150;
export const REEL_FILLER_COUNTS = [6, 9, 12] as const;

export interface PaylineSvgCoords {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

export const PAYLINE_SVG_COORDS: Readonly<
  Record<PaylineDefinition['id'], PaylineSvgCoords>
> = {
  top: { x1: 50, y1: 50, x2: 250, y2: 50 },
  middle: { x1: 50, y1: 150, x2: 250, y2: 150 },
  bottom: { x1: 50, y1: 250, x2: 250, y2: 250 },
  'diag-down': { x1: 50, y1: 50, x2: 250, y2: 250 },
  'diag-up': { x1: 50, y1: 250, x2: 250, y2: 50 },
};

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

export const REEL_BOUNCE_ROWS = 0.25;
const BOUNCE_START = 0.85;

/**
 * Offset in rows of strip index 0 from the top of the reel window
 * (negative = above the window). Eases out to a small overshoot, then
 * settles back to exactly 0 at `durationMs`.
 */
export function reelOffsetRows(
  elapsedMs: number,
  durationMs: number,
  travelRows: number,
): number {
  if (durationMs <= 0 || elapsedMs >= durationMs) return 0;
  const t = Math.min(Math.max(elapsedMs / durationMs, 0), 1);
  if (t <= BOUNCE_START) {
    const eased = 1 - (1 - t / BOUNCE_START) ** 3;
    return -travelRows + (travelRows + REEL_BOUNCE_ROWS) * eased;
  }
  const u = (t - BOUNCE_START) / (1 - BOUNCE_START);
  return REEL_BOUNCE_ROWS * (1 - u * u * (3 - 2 * u));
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
