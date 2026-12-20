import { describe, expect, it } from 'vitest';
import { createRng } from '../../lib/rng.ts';
import {
  BET_PRESETS,
  DEFAULT_BET,
  FREE_SPINS_AWARDED,
  GRID_COLS,
  GRID_ROWS,
  MAX_SPOT_MULTIPLIER,
  MAX_WIN_MULTIPLIER,
  MIN_CLUSTER_SIZE,
  PAYING_SYMBOLS,
  SCATTER_TRIGGER_COUNT,
  SYMBOL_MAP,
  SYMBOLS,
  applyTumble,
  emptySpotGrid,
  findClusters,
  getClusterBaseMultiplier,
  resolveCascade,
  simulateRound,
  spinCrownCascade,
  spotMultiplierFromHits,
  type CascadeGrid,
  type CascadeSymbolId,
  type SpotGrid,
} from './math.ts';

function makeGrid(rows: readonly (readonly CascadeSymbolId[])[]): CascadeGrid {
  return rows.map((row) => [...row]);
}

function makeNonWinningGrid(): CascadeGrid {
  const cycle: CascadeSymbolId[] = [
    'sapphire',
    'emerald',
    'ruby',
    'amethyst',
    'goblet',
    'ring',
    'scepter',
  ];
  return Array.from({ length: GRID_ROWS }, (_, r) =>
    Array.from(
      { length: GRID_COLS },
      (_, c) => cycle[(r * 3 + c) % cycle.length],
    ),
  );
}

describe('Crown Cascade constants and validation', () => {
  it('exposes the 6x5 grid, 7 paying symbols + 1 crown scatter, and game limits', () => {
    expect(GRID_COLS).toBe(6);
    expect(GRID_ROWS).toBe(5);
    expect(MIN_CLUSTER_SIZE).toBe(5);
    expect(MAX_SPOT_MULTIPLIER).toBe(128);
    expect(SCATTER_TRIGGER_COUNT).toBe(4);
    expect(FREE_SPINS_AWARDED).toBe(10);
    expect(MAX_WIN_MULTIPLIER).toBe(5000);
    expect(BET_PRESETS).toEqual([1, 5, 10, 25, 50]);
    expect(DEFAULT_BET).toBe(10);
    expect(PAYING_SYMBOLS).toHaveLength(7);
    expect(SYMBOLS).toHaveLength(8);
    expect(SYMBOL_MAP.crown.isScatter).toBe(true);
  });

  it('rejects non-positive or non-integer bets', () => {
    const rng = createRng(1);
    expect(() => spinCrownCascade(0, rng)).toThrow(RangeError);
    expect(() => spinCrownCascade(-5, rng)).toThrow(RangeError);
    expect(() => spinCrownCascade(2.5, rng)).toThrow(RangeError);
    expect(() => spinCrownCascade(Number.NaN, rng)).toThrow(RangeError);
  });
});

describe('findClusters', () => {
  it('detects an L-shaped orthogonal cluster of 5+ symbols', () => {
    const grid = makeNonWinningGrid();
    // L-shape of 5 sapphires: (0,0), (1,0), (2,0), (2,1), (2,2)
    grid[0][0] = 'sapphire';
    grid[1][0] = 'sapphire';
    grid[2][0] = 'sapphire';
    grid[2][1] = 'sapphire';
    grid[2][2] = 'sapphire';
    // Ensure neighbors aren't sapphire
    grid[0][1] = 'emerald';
    grid[1][1] = 'emerald';
    grid[3][0] = 'ruby';
    grid[3][1] = 'ruby';
    grid[3][2] = 'ruby';
    grid[1][2] = 'ruby';
    grid[2][3] = 'ruby';

    const clusters = findClusters(grid);
    expect(clusters).toHaveLength(1);
    expect(clusters[0].symbol).toBe('sapphire');
    expect(clusters[0].cells).toHaveLength(5);
    expect(clusters[0].cells).toEqual(
      expect.arrayContaining([
        [0, 0],
        [1, 0],
        [2, 0],
        [2, 1],
        [2, 2],
      ]),
    );
  });

  it('detects two separate clusters of the same symbol independently', () => {
    const grid = makeNonWinningGrid();
    // Top-left 5 rubies
    const first: [number, number][] = [
      [0, 0],
      [0, 1],
      [0, 2],
      [1, 0],
      [1, 1],
    ];
    // Bottom-right 5 rubies
    const second: [number, number][] = [
      [3, 4],
      [3, 5],
      [4, 3],
      [4, 4],
      [4, 5],
    ];
    for (const [r, c] of [...first, ...second]) {
      grid[r][c] = 'ruby';
    }
    // Separate with non-ruby
    grid[1][2] = 'emerald';
    grid[2][0] = 'emerald';
    grid[2][1] = 'emerald';
    grid[2][4] = 'emerald';
    grid[2][5] = 'emerald';
    grid[3][3] = 'emerald';
    grid[4][2] = 'emerald';

    const clusters = findClusters(grid);
    expect(clusters).toHaveLength(2);
    expect(clusters.every((c) => c.symbol === 'ruby')).toBe(true);
    expect(clusters.map((c) => c.cells.length)).toEqual([5, 5]);
  });

  it('ignores clusters of 4, diagonal-only adjacency, and Crown Scatters', () => {
    const grid = makeNonWinningGrid();
    // 4 orthogonally connected emeralds (too small)
    grid[0][0] = 'emerald';
    grid[0][1] = 'emerald';
    grid[1][0] = 'emerald';
    grid[1][1] = 'emerald';
    grid[0][2] = 'sapphire';
    grid[1][2] = 'sapphire';
    grid[2][0] = 'sapphire';
    grid[2][1] = 'sapphire';

    // 5 diagonally touching amethysts (diagonal does not connect)
    grid[0][5] = 'amethyst';
    grid[1][4] = 'amethyst';
    grid[2][3] = 'amethyst';
    grid[3][2] = 'amethyst';
    grid[4][1] = 'amethyst';

    // 6 orthogonally connected crowns (scatter never forms paying cluster)
    grid[3][4] = 'crown';
    grid[3][5] = 'crown';
    grid[4][3] = 'crown';
    grid[4][4] = 'crown';
    grid[4][5] = 'crown';
    grid[2][5] = 'crown';

    expect(findClusters(grid)).toEqual([]);
  });
});

describe('spotMultiplierFromHits', () => {
  it('returns 0 for 0-1 hits, doubles from 2x at 2 hits, and caps at 128x', () => {
    expect(spotMultiplierFromHits(0)).toBe(0);
    expect(spotMultiplierFromHits(1)).toBe(0);
    expect(spotMultiplierFromHits(2)).toBe(2);
    expect(spotMultiplierFromHits(3)).toBe(4);
    expect(spotMultiplierFromHits(4)).toBe(8);
    expect(spotMultiplierFromHits(5)).toBe(16);
    expect(spotMultiplierFromHits(6)).toBe(32);
    expect(spotMultiplierFromHits(7)).toBe(64);
    expect(spotMultiplierFromHits(8)).toBe(128);
    expect(spotMultiplierFromHits(9)).toBe(128);
    expect(spotMultiplierFromHits(15)).toBe(128);
  });
});

describe('applyTumble', () => {
  it('removes marked cells, drops surviving symbols down each column, and refills top cells from rng', () => {
    const grid = makeGrid([
      ['sapphire', 'emerald', 'ruby', 'amethyst', 'goblet', 'ring'],
      ['ruby', 'sapphire', 'emerald', 'ruby', 'amethyst', 'goblet'],
      ['emerald', 'ruby', 'sapphire', 'emerald', 'ruby', 'amethyst'],
      ['amethyst', 'goblet', 'ring', 'scepter', 'sapphire', 'emerald'],
      ['goblet', 'ring', 'scepter', 'sapphire', 'emerald', 'ruby'],
    ]);
    const removedMask = Array.from({ length: GRID_ROWS }, () =>
      Array.from({ length: GRID_COLS }, () => false),
    );
    // Remove bottom two cells in column 0 and middle cell in column 1
    removedMask[3][0] = true;
    removedMask[4][0] = true;
    removedMask[2][1] = true;

    // rng = () => 0 always picks first symbol ('sapphire')
    const next = applyTumble(grid, removedMask, () => 0);

    // Column 0: rows 0..2 shift down to rows 2..4, rows 0..1 refilled with sapphire
    expect([
      next[0][0],
      next[1][0],
      next[2][0],
      next[3][0],
      next[4][0],
    ]).toEqual(['sapphire', 'sapphire', 'sapphire', 'ruby', 'emerald']);
    // Column 1: rows 0..1 shift down to 1..2, rows 3..4 stay, row 0 refilled
    expect([
      next[0][1],
      next[1][1],
      next[2][1],
      next[3][1],
      next[4][1],
    ]).toEqual(['sapphire', 'emerald', 'sapphire', 'goblet', 'ring']);
    // Untouched column 5 stays identical
    expect([
      next[0][5],
      next[1][5],
      next[2][5],
      next[3][5],
      next[4][5],
    ]).toEqual(['ring', 'goblet', 'amethyst', 'emerald', 'ruby']);
  });
});

describe('resolveCascade', () => {
  it('records every tumble step, marks spots on 1st hit (1x), doubles on 2nd hit (2x), and sums multiple spots', () => {
    const initial = makeNonWinningGrid();
    // Create a 5-cell sapphire cluster in bottom row col 0..4
    for (let c = 0; c < 5; c++) {
      initial[4][c] = 'sapphire';
      initial[3][c] = c % 2 === 0 ? 'emerald' : 'ruby';
    }
    initial[4][5] = 'ruby';

    // Pre-mark two cells under that cluster: (4,0) with 1 hit -> becomes 2 hits (2x),
    // and (4,1) with 2 hits -> becomes 3 hits (4x). Sum = 6x!
    const spots: SpotGrid = emptySpotGrid();
    spots[4][0] = 1;
    spots[4][1] = 2;

    // Refill with cycling non-winning symbols so cascade ends after 1 tumble
    let pickIdx = 0;
    const nonWinCycle = [0.45, 0.65, 0.78, 0.88, 0.94];
    const rng = () => nonWinCycle[pickIdx++ % nonWinCycle.length];

    const bet = 10;
    const result = resolveCascade(initial, bet, rng, { initialSpots: spots });

    expect(result.steps).toHaveLength(1);
    const step = result.steps[0];
    const baseMult = getClusterBaseMultiplier('sapphire', 5);
    expect(step.clusters).toHaveLength(1);
    expect(step.clusters[0].baseMultiplier).toBe(baseMult);
    expect(step.clusters[0].spotMultiplier).toBe(6);
    expect(step.clusters[0].payout).toBe(bet * baseMult * 6);
    expect(step.stepPayout).toBe(bet * baseMult * 6);
    expect(step.runningTotal).toBe(bet * baseMult * 6);
    expect(step.capped).toBe(false);

    // Spot counts incremented on all 5 winning cells
    expect(result.finalSpots[4][0]).toBe(2);
    expect(result.finalSpots[4][1]).toBe(3);
    expect(result.finalSpots[4][2]).toBe(1);
    expect(result.finalSpots[4][3]).toBe(1);
    expect(result.finalSpots[4][4]).toBe(1);
    expect(result.finalSpots[4][5]).toBe(0);
  });

  it('applies 1x effective multiplier when all winning cells are on their first hit', () => {
    const initial = makeNonWinningGrid();
    for (let c = 0; c < 5; c++) {
      initial[4][c] = 'sapphire';
      initial[3][c] = c % 2 === 0 ? 'emerald' : 'ruby';
    }
    initial[4][5] = 'ruby';

    let pickIdx = 0;
    const nonWinCycle = [0.45, 0.65, 0.78, 0.88, 0.94];
    const result = resolveCascade(
      initial,
      5,
      () => nonWinCycle[pickIdx++ % nonWinCycle.length],
    );

    expect(result.steps).toHaveLength(1);
    expect(result.steps[0].clusters[0].spotMultiplier).toBe(1);
    expect(result.totalPayout).toBe(
      5 * getClusterBaseMultiplier('sapphire', 5),
    );
    expect(result.finalSpots[4][0]).toBe(1);
  });

  it('chains multiple tumbles in a single spin and upgrades spots from marked (1x) to 2x on the second hit', () => {
    const initial = makeNonWinningGrid();
    // Row 4 cols 0..4: sapphire (wins step 1)
    // Row 3 cols 0..4: emerald (falls to row 4 cols 0..4 and wins step 2!)
    for (let c = 0; c < 5; c++) {
      initial[4][c] = 'sapphire';
      initial[3][c] = 'emerald';
      initial[2][c] = c % 2 === 0 ? 'ruby' : 'amethyst';
    }
    initial[4][5] = 'goblet';
    initial[3][5] = 'ring';

    // Wait: row 3 already has 5 emeralds on step 1, so instead put 4 emeralds on row 3
    // and 1 emerald at (2, 0) only after tumble? Even simpler: put emerald at (3,0..3) and (2,4)
    // so row 3 cols 0..3 aren't a 5-cluster initially, then col 4 drops (2,4) into (3,4) to complete
    // 5 emeralds on step 2!
    initial[3][4] = 'sapphire';
    initial[2][4] = 'emerald';
    initial[1][4] = 'ruby';
    // Now step 1 has 6 sapphires: (4,0..4) + (3,4).
    // When they clear, (2,4) emerald drops 2 cells into (4,4) and (3,0..3) emeralds drop 1 cell into (4,0..3),
    // forming a 5-emerald cluster on row 4 cols 0..4 where ALL 5 cells now hit for the 2nd time (5 * 2x = 10x)!
    let pickIdx = 0;
    const nonWinCycle = [0.65, 0.78, 0.88, 0.94, 0.45];
    const result = resolveCascade(
      initial,
      10,
      () => nonWinCycle[pickIdx++ % nonWinCycle.length],
    );

    expect(result.steps).toHaveLength(2);
    // Step 1: 6 sapphires, all first hits -> 1x spot multiplier
    expect(result.steps[0].clusters).toHaveLength(1);
    expect(result.steps[0].clusters[0].symbol).toBe('sapphire');
    expect(result.steps[0].clusters[0].spotMultiplier).toBe(1);
    expect(result.steps[0].spotsAfter[4][0]).toBe(1);

    // Step 2: 5 emeralds on row 4 cols 0..4, each now at 2 hits (2x each -> sum 10x)
    expect(result.steps[1].clusters).toHaveLength(1);
    expect(result.steps[1].clusters[0].symbol).toBe('emerald');
    expect(result.steps[1].clusters[0].spotMultiplier).toBe(10);
    expect(result.steps[1].spotsAfter[4][0]).toBe(2);
    expect(result.totalPayout).toBe(
      10 * getClusterBaseMultiplier('sapphire', 6) +
        10 * getClusterBaseMultiplier('emerald', 5) * 10,
    );
  });

  it('awards 10 Free Spins for 4+ Crown Scatters on finalGrid and 0 for 3 Scatters', () => {
    const threeCrowns = makeNonWinningGrid();
    threeCrowns[0][0] = 'crown';
    threeCrowns[1][2] = 'crown';
    threeCrowns[4][5] = 'crown';
    const res3 = resolveCascade(threeCrowns, 10, createRng(1));
    expect(res3.scatterCount).toBe(3);
    expect(res3.freeSpinsAwarded).toBe(0);

    const fourCrowns = makeNonWinningGrid();
    fourCrowns[0][0] = 'crown';
    fourCrowns[1][2] = 'crown';
    fourCrowns[3][1] = 'crown';
    fourCrowns[4][5] = 'crown';
    const res4 = resolveCascade(fourCrowns, 10, createRng(1));
    expect(res4.scatterCount).toBe(4);
    expect(res4.freeSpinsAwarded).toBe(FREE_SPINS_AWARDED);
  });

  it('clamps payout at max win cap, stops tumbling early with gridAfter === gridBefore, and awards 0 Free Spins', () => {
    const initial = makeNonWinningGrid();
    // 15 scepters + 4 crowns, with 128x spots -> easily exceeds 5000x bet
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 5; c++) {
        initial[r][c] = 'scepter';
      }
    }
    initial[4][0] = 'crown';
    initial[4][1] = 'crown';
    initial[4][2] = 'crown';
    initial[4][3] = 'crown';

    const hotSpots = emptySpotGrid();
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 5; c++) {
        hotSpots[r][c] = 8;
      }
    }

    const bet = 10;
    const result = resolveCascade(initial, bet, createRng(7), {
      initialSpots: hotSpots,
    });

    expect(result.maxWinCapped).toBe(true);
    expect(result.totalPayout).toBe(bet * MAX_WIN_MULTIPLIER);
    expect(result.steps).toHaveLength(1);
    expect(result.steps[0].capped).toBe(true);
    expect(result.steps[0].gridAfter).toBe(result.steps[0].gridBefore);
    expect(result.finalGrid).toBe(result.steps[0].gridBefore);
    expect(result.freeSpinsAwarded).toBe(0);
  });
});

describe('Monte Carlo RTP calibration', () => {
  it('achieves 94%-97% RTP across 1,000,000 seeded rounds including Free Spins and 5,000x cap', () => {
    const rounds = 1_000_000;
    const bet = 10;
    const rng = createRng(20260419);
    let totalWon = 0;
    let maxPayout = 0;

    for (let i = 0; i < rounds; i++) {
      const payout = simulateRound(bet, rng);
      if (payout > maxPayout) maxPayout = payout;
      totalWon += payout;
    }

    expect(maxPayout).toBeLessThanOrEqual(bet * MAX_WIN_MULTIPLIER);
    const rtp = totalWon / (rounds * bet);
    expect(rtp).toBeGreaterThanOrEqual(0.94);
    expect(rtp).toBeLessThanOrEqual(0.97);
  }, 30_000);
});
