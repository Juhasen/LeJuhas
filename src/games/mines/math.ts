export const GRID_SIZE = 5;
export const TILE_COUNT = 25;
export const MIN_MINES = 1;
export const MAX_MINES = 24;
export const DEFAULT_MINES = 3;
export const RTP = 0.97;

// Deliberately duplicated from the Slot Machine: each Game owns its Bet options.
export const BET_PRESETS = [1, 5, 10, 25, 50] as const;
export const DEFAULT_BET = 10;

export interface Round {
  readonly bet: number;
  readonly mines: number;
  readonly minePositions: readonly number[];
  readonly revealed: readonly number[];
}

export type RevealOutcome = 'gem' | 'mine';

/** Exact for n <= 25 (max C(25,12) is far below 2^53). */
export function combinations(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  const j = Math.min(k, n - k);
  let result = 1;
  for (let i = 1; i <= j; i++) result = (result * (n - j + i)) / i;
  return Math.round(result);
}

export function maxGems(mines: number): number {
  return TILE_COUNT - mines;
}

function check(mines: number, gems: number): void {
  if (!Number.isInteger(mines) || mines < MIN_MINES || mines > MAX_MINES) {
    throw new RangeError(`mines must be an integer in 1..24, got ${mines}`);
  }
  if (!Number.isInteger(gems) || gems < 0 || gems > maxGems(mines)) {
    throw new RangeError(
      `gems must be an integer in 0..${maxGems(mines)}, got ${gems}`,
    );
  }
}

export function safePickProbability(mines: number, gems: number): number {
  check(mines, gems);
  return (
    combinations(TILE_COUNT - mines, gems) / combinations(TILE_COUNT, gems)
  );
}

export function multiplier(mines: number, gems: number): number {
  check(mines, gems);
  return (
    (97 * combinations(TILE_COUNT, gems)) /
    (100 * combinations(TILE_COUNT - mines, gems))
  );
}

/** Integer arithmetic until the final division keeps the floor exact. */
export function payout(bet: number, mines: number, gems: number): number {
  check(mines, gems);
  return Math.floor(
    (bet * 97 * combinations(TILE_COUNT, gems)) /
      (100 * combinations(TILE_COUNT - mines, gems)),
  );
}

/** Partial Fisher-Yates; called once at Round start. */
export function placeMines(mines: number, rng: () => number): number[] {
  check(mines, 0);
  const indices = Array.from({ length: TILE_COUNT }, (_, i) => i);
  for (let i = 0; i < mines; i++) {
    const j =
      i + Math.min(TILE_COUNT - i - 1, Math.floor(rng() * (TILE_COUNT - i)));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  return indices.slice(0, mines).sort((a, b) => a - b);
}

export function isMine(round: Round, index: number): boolean {
  return round.minePositions.includes(index);
}

export function revealTile(
  round: Round,
  index: number,
): { round: Round; outcome: RevealOutcome } {
  return {
    round: { ...round, revealed: [...round.revealed, index] },
    outcome: isMine(round, index) ? 'mine' : 'gem',
  };
}
