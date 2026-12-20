import { describe, expect, it } from 'vitest';
import { createRng } from '../../lib/rng.ts';
import {
  BET_PRESETS,
  DEFAULT_BET,
  DEFAULT_MINES,
  MAX_MINES,
  MIN_MINES,
  TILE_COUNT,
  combinations,
  isMine,
  maxGems,
  multiplier,
  payout,
  placeMines,
  revealTile,
  safePickProbability,
  type Round,
} from './math.ts';

describe('constants', () => {
  it('matches the spec', () => {
    expect(TILE_COUNT).toBe(25);
    expect([MIN_MINES, MAX_MINES, DEFAULT_MINES]).toEqual([1, 24, 3]);
    expect(BET_PRESETS).toEqual([1, 5, 10, 25, 50]);
    expect(DEFAULT_BET).toBe(10);
    expect(maxGems(3)).toBe(22);
  });
});

describe('combinations', () => {
  it('is exact', () => {
    expect(combinations(5, 2)).toBe(10);
    expect(combinations(25, 0)).toBe(1);
    expect(combinations(25, 12)).toBe(5_200_300);
    expect(combinations(3, 5)).toBe(0);
  });
});

describe('multiplier', () => {
  it('has known values', () => {
    expect(multiplier(3, 0)).toBeCloseTo(0.97, 12);
    expect(multiplier(3, 1)).toBeCloseTo((0.97 * 25) / 22, 12);
    expect(multiplier(1, 24)).toBeCloseTo(0.97 * 25, 12);
    expect(multiplier(24, 1)).toBeCloseTo(24.25, 12);
    expect(multiplier(24, 0)).toBeCloseTo(0.97, 12);
  });

  it('gives exactly 97% RTP for every mine count and gem count', () => {
    for (let m = 1; m <= 24; m++) {
      for (let k = 0; k <= 25 - m; k++) {
        const p = safePickProbability(m, k);
        expect(Math.abs(p * multiplier(m, k) - 0.97)).toBeLessThan(1e-12);
        let seq = 1;
        for (let i = 0; i < k; i++) seq *= (25 - m - i) / (25 - i);
        expect(Math.abs(p - seq)).toBeLessThan(1e-12);
      }
    }
  });

  it.each([
    [0, 1],
    [25, 1],
    [1.5, 1],
    [3, -1],
    [3, 23],
    [3, 1.5],
  ])('throws RangeError for mines %s gems %s', (m, k) => {
    expect(() => multiplier(m, k)).toThrow(RangeError);
    expect(() => safePickProbability(m, k)).toThrow(RangeError);
    expect(() => payout(10, m, k)).toThrow(RangeError);
  });
});

describe('payout', () => {
  it('floors the exact value', () => {
    expect(payout(10, 3, 1)).toBe(Math.floor((10 * 0.97 * 25) / 22)); // 11
    expect(payout(10, 3, 1)).toBe(11);
    expect(payout(1, 24, 1)).toBe(24);
    expect(payout(10, 24, 1)).toBe(242);
  });

  it('is at least the bet for k >= 1', () => {
    for (let m = 1; m <= 24; m++) {
      for (let k = 1; k <= 25 - m; k++) {
        expect(payout(1, m, k)).toBeGreaterThanOrEqual(1);
      }
    }
  });
});

describe('placeMines', () => {
  it('is deterministic and yields distinct sorted indices in range', () => {
    for (let m = 1; m <= 24; m++) {
      const a = placeMines(m, createRng(m));
      expect(a).toEqual(placeMines(m, createRng(m)));
      expect(a).toHaveLength(m);
      expect(new Set(a).size).toBe(m);
      expect([...a].sort((x, y) => x - y)).toEqual(a);
      for (const i of a) {
        expect(Number.isInteger(i) && i >= 0 && i <= 24).toBe(true);
      }
    }
  });

  it('differs between seeds', () => {
    expect(placeMines(5, createRng(1))).not.toEqual(
      placeMines(5, createRng(2)),
    );
  });
});

describe('revealTile', () => {
  const round: Round = {
    bet: 10,
    mines: 2,
    minePositions: [3, 7],
    revealed: [0],
  };

  it('returns gem or mine without touching minePositions', () => {
    expect(isMine(round, 3)).toBe(true);
    expect(isMine(round, 4)).toBe(false);
    const g = revealTile(round, 4);
    expect(g.outcome).toBe('gem');
    expect(g.round.revealed).toEqual([0, 4]);
    expect(g.round.minePositions).toBe(round.minePositions);
    const m = revealTile(round, 7);
    expect(m.outcome).toBe('mine');
    expect(m.round.minePositions).toBe(round.minePositions);
    expect(round.revealed).toEqual([0]);
  });
});
