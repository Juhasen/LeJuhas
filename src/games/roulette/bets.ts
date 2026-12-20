import { BET_SPOT_BY_ID, type Bets } from './math.ts';

export const CHIP_VALUES = [1, 5, 10, 25, 50, 100] as const;
export const DEFAULT_CHIP = 5;
export const TABLE_LIMIT = 10_000;
export const HISTORY_LIMIT = 20;

export interface Placement {
  readonly spotId: string;
  readonly amount: number;
}

/** Immutable undo stack of chips placed this Round. */
export type Board = readonly Placement[];

export function toBets(board: Board): Bets {
  const bets: Record<string, number> = {};
  for (const { spotId, amount } of board) {
    bets[spotId] = (bets[spotId] ?? 0) + amount;
  }
  return bets;
}

export function totalPlaced(board: Board): number {
  return board.reduce((sum, p) => sum + p.amount, 0);
}

export function sumBets(bets: Bets): number {
  return Object.values(bets).reduce(
    (sum, amount) => (amount > 0 ? sum + amount : sum),
    0,
  );
}

export function placeChip(
  board: Board,
  spotId: string,
  chip: number,
  balance: number,
  limit = TABLE_LIMIT,
): Board {
  if (chip <= 0 || !BET_SPOT_BY_ID.has(spotId)) return board;
  if (totalPlaced(board) + chip > Math.min(balance, limit)) return board;
  return [...board, { spotId, amount: chip }];
}

export function undoLast(board: Board): Board {
  return board.slice(0, -1);
}

export function clearBets(): Board {
  return [];
}

export function canRebet(
  lastBets: Bets,
  balance: number,
  limit = TABLE_LIMIT,
): boolean {
  const total = sumBets(lastBets);
  return total > 0 && total <= Math.min(balance, limit);
}

export function rebet(
  lastBets: Bets,
  balance: number,
  limit = TABLE_LIMIT,
): Board {
  if (!canRebet(lastBets, balance, limit)) return [];
  const entries: Placement[] = [];
  for (const [spotId, amount] of Object.entries(lastBets)) {
    if (amount > 0 && BET_SPOT_BY_ID.has(spotId)) {
      entries.push({ spotId, amount });
    }
  }
  return entries;
}
