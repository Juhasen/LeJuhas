import { SEGMENT_TYPES, sumBets, type Bets, type SegmentType } from './math.ts';

export interface Placement {
  readonly type: SegmentType;
  readonly amount: number;
}

/** Undo stack of chips placed this Betting phase. */
export type Board = readonly Placement[];

export function toBets(board: Board): Bets {
  const bets: Bets = {};
  for (const { type, amount } of board) bets[type] = (bets[type] ?? 0) + amount;
  return bets;
}

export function totalPlaced(board: Board): number {
  return board.reduce((sum, p) => sum + p.amount, 0);
}

export function placeChip(
  board: Board,
  type: SegmentType,
  chip: number,
  balance: number,
): Board {
  if (totalPlaced(board) + chip > balance) return board;
  return [...board, { type, amount: chip }];
}

export function undoLast(board: Board): Board {
  return board.slice(0, -1);
}

export function clearBets(): Board {
  return [];
}

export function canRepeat(lastBets: Bets, balance: number): boolean {
  const total = sumBets(lastBets);
  return total > 0 && total <= balance;
}

export function repeatBets(
  board: Board,
  lastBets: Bets,
  balance: number,
): Board {
  if (!canRepeat(lastBets, balance)) return board;
  return SEGMENT_TYPES.flatMap((type) => {
    const amount = lastBets[type] ?? 0;
    return amount > 0 ? [{ type, amount }] : [];
  });
}
