import { describe, expect, it } from 'vitest';
import { createRng } from '../../lib/rng.ts';
import {
  BET_PRESETS,
  DEFAULT_BET,
  FREE_SPINS_AWARDED,
  FREE_SPINS_RETRIGGER_COUNT,
  GRID_COLS,
  GRID_ROWS,
  MAX_FEATURE_MULTIPLIER,
  PAYLINES,
  SCATTER_PAYOUTS,
  SYMBOLS,
  evaluatePaylines,
  evaluateScatters,
  generateGrid,
  spin,
  type Grid,
  type SymbolId,
} from './math.ts';

function makeGrid(
  row0: readonly [SymbolId, SymbolId, SymbolId, SymbolId, SymbolId],
  row1: readonly [SymbolId, SymbolId, SymbolId, SymbolId, SymbolId],
  row2: readonly [SymbolId, SymbolId, SymbolId, SymbolId, SymbolId],
): Grid {
  return [row0, row1, row2];
}

/**
 * Create an RNG that maps each of the 15 column-major cells (col 0 row 0..2, col 1 row 0..2, ...)
 * to the exact target symbol from a 3x5 grid.
 */
function createRngForGrid(target: Grid): () => number {
  const weights: Record<SymbolId, number> = {
    j: 16,
    q: 16,
    k: 15,
    a: 15,
    pine: 12,
    saw: 11,
    axe: 9,
    bear: 7,
    wild: 4,
    scatter: 4,
  };
  const order: readonly SymbolId[] = [
    'j',
    'q',
    'k',
    'a',
    'pine',
    'saw',
    'axe',
    'bear',
    'wild',
    'scatter',
  ];

  const values: number[] = [];
  for (let col = 0; col < GRID_COLS; col++) {
    let seenScatter = false;
    for (let row = 0; row < GRID_ROWS; row++) {
      const id = target[row][col];
      const pool = seenScatter ? order.filter((s) => s !== 'scatter') : order;
      const total = pool.reduce((sum, s) => sum + weights[s], 0);
      let acc = 0;
      for (const s of pool) {
        if (s === id) {
          values.push((acc + 0.5) / total);
          break;
        }
        acc += weights[s];
      }
      if (id === 'scatter') seenScatter = true;
    }
  }

  let index = 0;
  return () => values[index++ % values.length];
}

describe('timber-rush math', () => {
  describe('constants and grid generation', () => {
    it('defines 5x3 grid, 10 symbols, 10 paylines, and standard bet presets', () => {
      expect(GRID_ROWS).toBe(3);
      expect(GRID_COLS).toBe(5);
      expect(SYMBOLS).toHaveLength(10);
      expect(PAYLINES).toHaveLength(10);
      expect(BET_PRESETS).toEqual([1, 5, 10, 25, 50]);
      expect(DEFAULT_BET).toBe(10);
      expect(FREE_SPINS_AWARDED).toEqual({ 3: 8, 4: 12, 5: 15 });
      expect(FREE_SPINS_RETRIGGER_COUNT).toBe(5);
      expect(SCATTER_PAYOUTS).toEqual({ 3: 2, 4: 10, 5: 50 });
      expect(MAX_FEATURE_MULTIPLIER).toBe(10);
    });

    it('generates a 3x5 grid with at most 1 scatter per column', () => {
      const rng = createRng(777);
      for (let i = 0; i < 500; i++) {
        const grid = generateGrid(rng);
        expect(grid).toHaveLength(3);
        for (const row of grid) {
          expect(row).toHaveLength(5);
        }
        for (let col = 0; col < GRID_COLS; col++) {
          let scattersInCol = 0;
          for (let row = 0; row < GRID_ROWS; row++) {
            if (grid[row][col] === 'scatter') scattersInCol++;
          }
          expect(scattersInCol).toBeLessThanOrEqual(1);
        }
      }
    });
  });

  describe('evaluatePaylines', () => {
    it('returns no wins on a losing grid', () => {
      const grid = makeGrid(
        ['j', 'q', 'k', 'a', 'pine'],
        ['saw', 'axe', 'bear', 'j', 'q'],
        ['k', 'a', 'pine', 'saw', 'axe'],
      );
      expect(evaluatePaylines(grid, 10)).toEqual([]);
    });

    it('awards 3x, 4x, and 5x regular symbol wins with sliced positions', () => {
      const grid3 = makeGrid(
        ['j', 'q', 'k', 'a', 'pine'],
        ['bear', 'bear', 'bear', 'j', 'q'],
        ['k', 'a', 'pine', 'saw', 'axe'],
      );
      const wins3 = evaluatePaylines(grid3, 10);
      expect(wins3).toEqual([
        {
          paylineId: 'middle',
          symbol: 'bear',
          count: 3,
          multiplier: 6,
          payout: 60,
          positions: [
            [1, 0],
            [1, 1],
            [1, 2],
          ],
        },
      ]);

      const grid4 = makeGrid(
        ['axe', 'axe', 'axe', 'axe', 'pine'],
        ['j', 'q', 'k', 'a', 'saw'],
        ['k', 'a', 'pine', 'saw', 'bear'],
      );
      const wins4 = evaluatePaylines(grid4, 5);
      expect(wins4).toEqual([
        {
          paylineId: 'top',
          symbol: 'axe',
          count: 4,
          multiplier: 12,
          payout: 60,
          positions: [
            [0, 0],
            [0, 1],
            [0, 2],
            [0, 3],
          ],
        },
      ]);

      const grid5 = makeGrid(
        ['j', 'q', 'k', 'a', 'pine'],
        ['saw', 'axe', 'bear', 'j', 'q'],
        ['pine', 'pine', 'pine', 'pine', 'pine'],
      );
      const wins5 = evaluatePaylines(grid5, 10);
      expect(wins5).toEqual([
        {
          paylineId: 'bottom',
          symbol: 'pine',
          count: 5,
          multiplier: 18,
          payout: 180,
          positions: [
            [2, 0],
            [2, 1],
            [2, 2],
            [2, 3],
            [2, 4],
          ],
        },
      ]);
    });

    it('awards multiple winning paylines simultaneously', () => {
      const grid = makeGrid(
        ['j', 'j', 'j', 'a', 'pine'],
        ['q', 'q', 'q', 'k', 'saw'],
        ['k', 'a', 'pine', 'saw', 'axe'],
      );
      const wins = evaluatePaylines(grid, 10);
      const ids = wins.map((w) => w.paylineId);
      expect(ids).toContain('top');
      expect(ids).toContain('middle');
      expect(wins.find((w) => w.paylineId === 'top')?.payout).toBe(10);
      expect(wins.find((w) => w.paylineId === 'middle')?.payout).toBe(10);
    });

    it('substitutes wilds for regular symbols and applies best-win-per-line rule', () => {
      // 3x wild (8x) beats 4x j (2x)
      const gridWildWins = makeGrid(
        ['q', 'k', 'a', 'pine', 'saw'],
        ['wild', 'wild', 'wild', 'j', 'pine'],
        ['k', 'a', 'pine', 'saw', 'axe'],
      );
      const winsWild = evaluatePaylines(gridWildWins, 10);
      const middleWild = winsWild.find((w) => w.paylineId === 'middle');
      expect(middleWild).toEqual({
        paylineId: 'middle',
        symbol: 'wild',
        count: 3,
        multiplier: 8,
        payout: 80,
        positions: [
          [1, 0],
          [1, 1],
          [1, 2],
        ],
      });

      // 4x bear (18x) beats 3x wild (8x)
      const gridBearWins = makeGrid(
        ['q', 'k', 'a', 'pine', 'saw'],
        ['wild', 'wild', 'wild', 'bear', 'pine'],
        ['k', 'a', 'pine', 'saw', 'axe'],
      );
      const winsBear = evaluatePaylines(gridBearWins, 10);
      const middleBear = winsBear.find((w) => w.paylineId === 'middle');
      expect(middleBear).toEqual({
        paylineId: 'middle',
        symbol: 'bear',
        count: 4,
        multiplier: 18,
        payout: 180,
        positions: [
          [1, 0],
          [1, 1],
          [1, 2],
          [1, 3],
        ],
      });
    });

    it('awards pure all-wild lines for 3x, 4x, and 5x', () => {
      const grid5Wild = makeGrid(
        ['q', 'k', 'a', 'pine', 'saw'],
        ['wild', 'wild', 'wild', 'wild', 'wild'],
        ['k', 'a', 'pine', 'saw', 'axe'],
      );
      const wins = evaluatePaylines(grid5Wild, 10);
      expect(wins.find((w) => w.paylineId === 'middle')).toEqual({
        paylineId: 'middle',
        symbol: 'wild',
        count: 5,
        multiplier: 100,
        payout: 1000,
        positions: [
          [1, 0],
          [1, 1],
          [1, 2],
          [1, 3],
          [1, 4],
        ],
      });
    });

    it('does not allow wild to substitute for scatter', () => {
      const grid = makeGrid(
        ['j', 'q', 'a', 'saw', 'pine'],
        ['wild', 'wild', 'scatter', 'j', 'q'],
        ['k', 'bear', 'pine', 'saw', 'axe'],
      );
      expect(evaluatePaylines(grid, 10)).toEqual([]);
    });

    it('throws RangeError on invalid bet', () => {
      const grid = makeGrid(
        ['j', 'q', 'k', 'a', 'pine'],
        ['saw', 'axe', 'bear', 'j', 'q'],
        ['k', 'a', 'pine', 'saw', 'axe'],
      );
      expect(() => evaluatePaylines(grid, 0)).toThrow(RangeError);
      expect(() => evaluatePaylines(grid, -5)).toThrow(RangeError);
      expect(() => evaluatePaylines(grid, 1.5)).toThrow(RangeError);
    });
  });

  describe('evaluateScatters', () => {
    it('returns null when fewer than 3 scatters land', () => {
      const grid = makeGrid(
        ['scatter', 'q', 'k', 'a', 'pine'],
        ['saw', 'scatter', 'bear', 'j', 'q'],
        ['k', 'a', 'pine', 'saw', 'axe'],
      );
      expect(evaluateScatters(grid, 10)).toBeNull();
    });

    it('pays 2x/10x/50x bet and awards 8/12/15 free spins for 3/4/5 scatters anywhere', () => {
      const grid3 = makeGrid(
        ['scatter', 'q', 'k', 'a', 'pine'],
        ['saw', 'axe', 'scatter', 'j', 'q'],
        ['k', 'a', 'pine', 'saw', 'scatter'],
      );
      expect(evaluateScatters(grid3, 10)).toEqual({
        count: 3,
        positions: [
          [0, 0],
          [1, 2],
          [2, 4],
        ],
        multiplier: 2,
        payout: 20,
        freeSpinsAwarded: 8,
      });

      const grid4 = makeGrid(
        ['scatter', 'q', 'k', 'scatter', 'pine'],
        ['saw', 'scatter', 'bear', 'j', 'q'],
        ['k', 'a', 'pine', 'saw', 'scatter'],
      );
      expect(evaluateScatters(grid4, 10)).toEqual({
        count: 4,
        positions: [
          [0, 0],
          [0, 3],
          [1, 1],
          [2, 4],
        ],
        multiplier: 10,
        payout: 100,
        freeSpinsAwarded: 12,
      });

      const grid5 = makeGrid(
        ['scatter', 'q', 'scatter', 'a', 'scatter'],
        ['saw', 'scatter', 'bear', 'scatter', 'q'],
        ['k', 'a', 'pine', 'saw', 'axe'],
      );
      expect(evaluateScatters(grid5, 10)).toEqual({
        count: 5,
        positions: [
          [0, 0],
          [0, 2],
          [0, 4],
          [1, 1],
          [1, 3],
        ],
        multiplier: 50,
        payout: 500,
        freeSpinsAwarded: 15,
      });
    });
  });

  describe('spin and Free Spins mechanics', () => {
    it('resolves base-game spin with appliedMultiplier=1 and awards free spins on 3+ scatters', () => {
      const grid = makeGrid(
        ['scatter', 'q', 'k', 'a', 'pine'],
        ['bear', 'bear', 'bear', 'j', 'q'],
        ['k', 'a', 'scatter', 'saw', 'scatter'],
      );
      const result = spin(10, createRngForGrid(grid));
      expect(result.appliedMultiplier).toBe(1);
      expect(result.isFreeSpin).toBe(false);
      expect(result.paylineWins).toHaveLength(1);
      expect(result.scatterWin?.count).toBe(3);
      expect(result.totalPayout).toBe(60 + 20);
      expect(result.freeSpinsAwarded).toBe(8);
    });

    it('increments progressive multiplier by +1 per wild during Free Spins, caps at 10x, and multiplies wins', () => {
      // 2 wilds on grid, starting multiplier 2 -> appliedMultiplier = 4
      const grid = makeGrid(
        ['wild', 'q', 'k', 'a', 'pine'],
        ['bear', 'bear', 'bear', 'j', 'q'],
        ['k', 'a', 'pine', 'wild', 'axe'],
      );
      const result = spin(10, createRngForGrid(grid), {
        isFreeSpin: true,
        multiplier: 2,
      });
      expect(result.wildCount).toBe(2);
      expect(result.appliedMultiplier).toBe(4);
      // 3x bear base payout = 60, multiplied by 4 = 240
      expect(result.paylineWins[0].payout).toBe(240);
      expect(result.totalPayout).toBe(240);

      // Cap at 10x when starting at 9 with 2 wilds
      const capped = spin(10, createRngForGrid(grid), {
        isFreeSpin: true,
        multiplier: 9,
      });
      expect(capped.appliedMultiplier).toBe(10);
      expect(capped.totalPayout).toBe(600);
    });

    it('retriggers +5 free spins on 3+ scatters during Free Spins and multiplies scatter win', () => {
      const grid = makeGrid(
        ['scatter', 'q', 'k', 'a', 'pine'],
        ['saw', 'scatter', 'bear', 'j', 'q'],
        ['k', 'a', 'pine', 'saw', 'scatter'],
      );
      const result = spin(10, createRngForGrid(grid), {
        isFreeSpin: true,
        multiplier: 3,
      });
      expect(result.freeSpinsAwarded).toBe(FREE_SPINS_RETRIGGER_COUNT);
      expect(result.scatterWin?.payout).toBe(60); // 10 * 2 * 3
      expect(result.totalPayout).toBe(60);
    });

    it('throws RangeError for invalid bet or multiplier', () => {
      const rng = createRng(1);
      expect(() => spin(0, rng)).toThrow(RangeError);
      expect(() =>
        spin(10, rng, { isFreeSpin: true, multiplier: 0 }),
      ).toThrow(RangeError);
      expect(() =>
        spin(10, rng, { isFreeSpin: true, multiplier: 11 }),
      ).toThrow(RangeError);
      expect(() =>
        spin(10, rng, { isFreeSpin: true, multiplier: 2.5 }),
      ).toThrow(RangeError);
    });
  });

  describe('theoretical RTP', () => {
    it(
      'stays within 94%-97% over 1,000,000 seeded base rounds including Free Spins and retriggers',
      () => {
        const rng = createRng(42);
        const rounds = 1_000_000;
        const bet = 10;
        let totalReturned = 0;

        for (let i = 0; i < rounds; i++) {
          const base = spin(bet, rng);
          totalReturned += base.totalPayout;

          let remaining = base.freeSpinsAwarded;
          let multiplier = 1;
          while (remaining > 0) {
            remaining--;
            const free = spin(bet, rng, { isFreeSpin: true, multiplier });
            multiplier = free.appliedMultiplier;
            totalReturned += free.totalPayout;
            remaining += free.freeSpinsAwarded;
          }
        }

        const rtp = totalReturned / (rounds * bet);
        expect(rtp).toBeGreaterThanOrEqual(0.94);
        expect(rtp).toBeLessThanOrEqual(0.97);
      },
      30_000,
    );
  });
});
