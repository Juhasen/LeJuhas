import { describe, expect, it } from 'vitest';
import {
  CHIP_VALUES,
  DEFAULT_CHIP,
  HISTORY_LIMIT,
  TABLE_LIMIT,
  canRebet,
  clearBets,
  placeChip,
  rebet,
  toBets,
  totalPlaced,
  undoLast,
} from './bets.ts';

describe('roulette bets helpers', () => {
  it('exports expected chip and table constants', () => {
    expect(CHIP_VALUES).toEqual([1, 5, 10, 25, 50, 100]);
    expect(DEFAULT_CHIP).toBe(5);
    expect(TABLE_LIMIT).toBe(10_000);
    expect(HISTORY_LIMIT).toBe(20);
  });

  it('places chips on valid spots and aggregates totals', () => {
    let board = placeChip([], 'straight-17', 5, 100);
    board = placeChip(board, 'split-17-20', 10, 100);
    board = placeChip(board, 'straight-17', 25, 100);
    expect(totalPlaced(board)).toBe(40);
    expect(toBets(board)).toEqual({
      'straight-17': 30,
      'split-17-20': 10,
    });
  });

  it('rejects unknown spots, non-positive chips, insufficient balance, and over table limit', () => {
    const start = placeChip([], 'red', 100, 1000);
    expect(placeChip(start, 'does-not-exist', 5, 1000)).toBe(start);
    expect(placeChip(start, 'red', 0, 1000)).toBe(start);
    expect(placeChip(start, 'red', -5, 1000)).toBe(start);
    expect(placeChip(start, 'black', 901, 1000)).toBe(start);

    const nearLimit = placeChip([], 'red', TABLE_LIMIT - 5, 50_000);
    expect(placeChip(nearLimit, 'black', 10, 50_000)).toBe(nearLimit);
    expect(totalPlaced(placeChip(nearLimit, 'black', 5, 50_000))).toBe(
      TABLE_LIMIT,
    );
  });

  it('undoes placements in LIFO order and clears the board', () => {
    let board = placeChip([], 'red', 5, 100);
    board = placeChip(board, 'black', 10, 100);
    board = undoLast(board);
    expect(toBets(board)).toEqual({ red: 5 });
    board = clearBets();
    expect(board).toEqual([]);
    expect(totalPlaced(board)).toBe(0);
    expect(undoLast([])).toEqual([]);
  });

  it('rebets only when lastBets fit within balance and table limit', () => {
    const lastBets = { 'straight-17': 25, red: 50 };
    expect(canRebet({}, 1000)).toBe(false);
    expect(canRebet(lastBets, 74)).toBe(false);
    expect(canRebet(lastBets, 75)).toBe(true);
    expect(canRebet(lastBets, 1000, 74)).toBe(false);

    const rebetBoard = rebet(lastBets, 100);
    expect(toBets(rebetBoard)).toEqual(lastBets);
    expect(totalPlaced(rebetBoard)).toBe(75);
    expect(rebet(lastBets, 50)).toEqual([]);
  });
});
