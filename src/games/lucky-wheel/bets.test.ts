import { describe, expect, it } from 'vitest';
import {
  canRepeat,
  clearBets,
  placeChip,
  repeatBets,
  toBets,
  totalPlaced,
  undoLast,
} from './bets.ts';

describe('bets', () => {
  it('places, undoes and clears chips', () => {
    let board = placeChip([], '5', 10, 1000);
    board = placeChip(board, '5', 10, 1000);
    board = placeChip(board, '1', 10, 1000);
    expect(toBets(board)).toEqual({ '5': 20, '1': 10 });
    expect(totalPlaced(board)).toBe(30);
    board = undoLast(board);
    expect(toBets(board)).toEqual({ '5': 20 });
    expect(clearBets()).toEqual([]);
  });

  it('rejects a chip that would exceed the balance', () => {
    const board = placeChip([], '2', 25, 30);
    expect(placeChip(board, '2', 10, 30)).toBe(board);
    expect(placeChip(board, '2', 5, 30)).toHaveLength(2);
  });

  it('repeats last bets only when affordable', () => {
    const last = { '1': 10, '10': 5, crateHunt: 10 };
    expect(canRepeat(last, 25)).toBe(true);
    expect(canRepeat(last, 24)).toBe(false);
    expect(canRepeat({}, 100)).toBe(false);
    expect(toBets(repeatBets([], last, 25))).toEqual(last);
    const board = placeChip([], '2', 1, 100);
    expect(repeatBets(board, last, 24)).toBe(board);
  });
});
