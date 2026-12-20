import { describe, expect, it } from 'vitest';
import {
  BET_PRESETS,
  DEFAULT_BET,
  GRID_COLS,
  GRID_ROWS,
  PAYLINES,
  SYMBOL_MAP,
  SYMBOLS,
  calculateTotalPayout,
  evaluatePaylines,
  generateGrid,
  pickSymbol,
  spin,
  type Grid,
  type SymbolId,
} from './math.ts';
import { createRandomSeed, createRng } from '../../lib/rng.ts';

describe('slot math constants', () => {
  it('defines a 3x3 grid, 5 bet presets with default 10, 7 symbols, and 5 paylines', () => {
    expect(GRID_ROWS).toBe(3);
    expect(GRID_COLS).toBe(3);
    expect(BET_PRESETS).toEqual([1, 5, 10, 25, 50]);
    expect(DEFAULT_BET).toBe(10);
    expect(SYMBOLS).toHaveLength(7);
    expect(PAYLINES).toHaveLength(5);
    expect(SYMBOL_MAP.seven.multiplier).toBe(100);
  });
});

describe('createRng', () => {
  it('produces identical sequences for the same seed and diverges for different seeds', () => {
    const a = createRng(42);
    const b = createRng(42);
    const c = createRng(43);

    const seqA = Array.from({ length: 10 }, () => a());
    const seqB = Array.from({ length: 10 }, () => b());
    const seqC = Array.from({ length: 10 }, () => c());

    expect(seqA).toEqual(seqB);
    expect(seqA).not.toEqual(seqC);
    for (const v of seqA) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('pickSymbol', () => {
  it('handles boundary values and clamps out-of-range inputs', () => {
    expect(pickSymbol(() => 0)).toBe('cherry');
    expect(pickSymbol(() => 0.999999)).toBe('seven');
    expect(pickSymbol(() => -0.1)).toBe('cherry');
    expect(pickSymbol(() => 1)).toBe('seven');
    expect(pickSymbol(() => 1.5)).toBe('seven');
  });

  it('respects cumulative symbol weights', () => {
    // Total weight = 40. Cherry: [0, 10), Lemon: [10, 19), Seven: [38, 40)
    expect(pickSymbol(() => 9 / 40)).toBe('cherry');
    expect(pickSymbol(() => 10 / 40)).toBe('lemon');
    expect(pickSymbol(() => 38 / 40)).toBe('seven');
  });
});

describe('generateGrid', () => {
  it('returns a 3x3 grid of valid SymbolIds deterministically for a fixed seed', () => {
    const validIds = new Set<SymbolId>(SYMBOLS.map((s) => s.id));
    const gridA = generateGrid(createRng(123));
    const gridB = generateGrid(createRng(123));

    expect(gridA).toEqual(gridB);
    expect(gridA).toHaveLength(3);
    for (const row of gridA) {
      expect(row).toHaveLength(3);
      for (const cell of row) {
        expect(validIds.has(cell)).toBe(true);
      }
    }
  });
});

describe('evaluatePaylines and calculateTotalPayout', () => {
  const lossGrid: Grid = [
    ['cherry', 'lemon', 'grape'],
    ['bell', 'bar', 'diamond'],
    ['seven', 'cherry', 'lemon'],
  ];

  it('returns no wins and 0 payout for a losing grid', () => {
    const wins = evaluatePaylines(lossGrid, 10);
    expect(wins).toEqual([]);
    expect(calculateTotalPayout(wins)).toBe(0);
  });

  it.each<[string, Grid, SymbolId, number]>([
    [
      'top',
      [
        ['cherry', 'cherry', 'cherry'],
        ['lemon', 'grape', 'bell'],
        ['bar', 'diamond', 'seven'],
      ],
      'cherry',
      30,
    ],
    [
      'middle',
      [
        ['cherry', 'lemon', 'grape'],
        ['bell', 'bell', 'bell'],
        ['bar', 'diamond', 'seven'],
      ],
      'bell',
      100,
    ],
    [
      'bottom',
      [
        ['cherry', 'lemon', 'grape'],
        ['bell', 'bar', 'diamond'],
        ['bar', 'bar', 'bar'],
      ],
      'bar',
      150,
    ],
    [
      'diag-down',
      [
        ['diamond', 'lemon', 'grape'],
        ['bell', 'diamond', 'bar'],
        ['seven', 'cherry', 'diamond'],
      ],
      'diamond',
      300,
    ],
    [
      'diag-up',
      [
        ['cherry', 'lemon', 'seven'],
        ['bell', 'seven', 'bar'],
        ['seven', 'cherry', 'diamond'],
      ],
      'seven',
      1000,
    ],
  ])(
    'evaluates single-line win on %s payline',
    (paylineId, grid, symbol, expectedPayout) => {
      const wins = evaluatePaylines(grid, 10);
      expect(wins).toHaveLength(1);
      expect(wins[0].paylineId).toBe(paylineId);
      expect(wins[0].symbol).toBe(symbol);
      expect(wins[0].payout).toBe(expectedPayout);
      expect(calculateTotalPayout(wins)).toBe(expectedPayout);
    },
  );

  it('evaluates multi-line intersections (middle row + diagonal)', () => {
    const grid: Grid = [
      ['grape', 'lemon', 'cherry'],
      ['grape', 'grape', 'grape'],
      ['bell', 'bar', 'grape'],
    ];
    const wins = evaluatePaylines(grid, 10);
    expect(wins.map((w) => w.paylineId)).toEqual(['middle', 'diag-down']);
    expect(calculateTotalPayout(wins)).toBe(120);
  });

  it('evaluates an all-same 3x3 grid hitting all 5 paylines', () => {
    const allSevens: Grid = [
      ['seven', 'seven', 'seven'],
      ['seven', 'seven', 'seven'],
      ['seven', 'seven', 'seven'],
    ];
    const wins = evaluatePaylines(allSevens, 5);
    expect(wins).toHaveLength(5);
    expect(calculateTotalPayout(wins)).toBe(2500);
  });

  it('scales payouts linearly across bet presets', () => {
    const grid: Grid = [
      ['lemon', 'lemon', 'lemon'],
      ['cherry', 'grape', 'bell'],
      ['bar', 'diamond', 'seven'],
    ];
    expect(calculateTotalPayout(evaluatePaylines(grid, 1))).toBe(4);
    expect(calculateTotalPayout(evaluatePaylines(grid, 10))).toBe(40);
    expect(calculateTotalPayout(evaluatePaylines(grid, 50))).toBe(200);
  });

  it.each([0, -1, 1.5, Number.NaN])(
    'throws RangeError for invalid bet %s',
    (bet) => {
      expect(() => evaluatePaylines(lossGrid, bet)).toThrow(RangeError);
    },
  );
});

describe('spin and createRandomSeed', () => {
  it('returns deterministic SpinResult from a seeded rng', () => {
    const resultA = spin(10, createRng(7));
    const resultB = spin(10, createRng(7));
    expect(resultA).toEqual(resultB);
    expect(resultA.bet).toBe(10);
    expect(resultA.totalPayout).toBe(calculateTotalPayout(resultA.wins));
  });

  it('throws RangeError for invalid bet in spin', () => {
    expect(() => spin(0, createRng(1))).toThrow(RangeError);
  });

  it('generates a valid uint32 seed from createRandomSeed', () => {
    const seed = createRandomSeed();
    expect(Number.isInteger(seed)).toBe(true);
    expect(seed).toBeGreaterThanOrEqual(0);
    expect(seed).toBeLessThanOrEqual(0xffffffff);
  });
});
