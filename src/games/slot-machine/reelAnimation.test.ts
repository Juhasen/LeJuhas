import { describe, expect, it } from 'vitest';
import {
  PAYLINES,
  SYMBOL_MAP,
  type PaylineWin,
  type SymbolId,
} from './math.ts';
import { createRng } from '../../lib/rng.ts';
import {
  PAYLINE_SVG_COORDS,
  REDUCED_MOTION_SPIN_MS,
  REEL_DURATIONS_MS,
  REEL_BOUNCE_ROWS,
  REEL_FILLER_COUNTS,
  buildReelStrip,
  reelOffsetRows,
  getWinningCellKeys,
} from './reelAnimation.ts';

describe('reelAnimation', () => {
  it('exposes staggered non-uniform reel durations and reduced-motion timing', () => {
    expect(REEL_DURATIONS_MS).toEqual([550, 780, 960]);
    expect(REEL_FILLER_COUNTS).toEqual([6, 9, 12]);
    expect(REDUCED_MOTION_SPIN_MS).toBe(150);
  });

  it('builds a strip starting with nextCol, ending with prevCol, and fillerCount valid symbols between', () => {
    const prevCol: readonly [SymbolId, SymbolId, SymbolId] = [
      'cherry',
      'lemon',
      'grape',
    ];
    const nextCol: readonly [SymbolId, SymbolId, SymbolId] = [
      'seven',
      'diamond',
      'bar',
    ];

    const strip = buildReelStrip(prevCol, nextCol, 9, createRng(42));

    expect(strip).toHaveLength(15);
    expect(strip.slice(0, 3)).toEqual(nextCol);
    expect(strip.slice(-3)).toEqual(prevCol);
    for (const id of strip) {
      expect(SYMBOL_MAP[id]).toBeDefined();
    }
  });

  it('returns exact winning cell keys for single-line, multi-line, and empty wins', () => {
    expect(getWinningCellKeys([]).size).toBe(0);

    const topWin: PaylineWin = {
      paylineId: 'top',
      symbol: 'cherry',
      multiplier: 3,
      payout: 30,
      positions: [
        [0, 0],
        [0, 1],
        [0, 2],
      ],
    };
    const diagWin: PaylineWin = {
      paylineId: 'diag-down',
      symbol: 'cherry',
      multiplier: 3,
      payout: 30,
      positions: [
        [0, 0],
        [1, 1],
        [2, 2],
      ],
    };

    expect([...getWinningCellKeys([topWin])]).toEqual(['0-0', '0-1', '0-2']);
    expect([...getWinningCellKeys([topWin, diagWin])]).toEqual([
      '0-0',
      '0-1',
      '0-2',
      '1-1',
      '2-2',
    ]);
  });

  it('moves a reel strip from -travelRows down to a bounded bounce and lands exactly at 0', () => {
    const duration = 960;
    const travel = 15;
    expect(reelOffsetRows(0, duration, travel)).toBe(-travel);

    let max = -Infinity;
    for (let ms = 0; ms <= duration; ms += 4) {
      max = Math.max(max, reelOffsetRows(ms, duration, travel));
    }
    expect(max).toBeGreaterThan(0);
    expect(max).toBeLessThanOrEqual(REEL_BOUNCE_ROWS);

    expect(reelOffsetRows(duration, duration, travel)).toBe(0);
    expect(reelOffsetRows(duration + 500, duration, travel)).toBe(0);
    expect(reelOffsetRows(100, 0, travel)).toBe(0);
    expect(reelOffsetRows(100, -5, travel)).toBe(0);
  });

  it('defines SVG coordinates for every payline in PAYLINES', () => {
    for (const payline of PAYLINES) {
      const coords = PAYLINE_SVG_COORDS[payline.id];
      expect(coords).toBeDefined();
      expect(coords.x1).toBeGreaterThanOrEqual(0);
      expect(coords.x2).toBeLessThanOrEqual(300);
      expect(coords.y1).toBeGreaterThanOrEqual(0);
      expect(coords.y2).toBeLessThanOrEqual(300);
    }
    expect(PAYLINE_SVG_COORDS.top).toEqual({
      x1: 50,
      y1: 50,
      x2: 250,
      y2: 50,
    });
    expect(PAYLINE_SVG_COORDS['diag-up']).toEqual({
      x1: 50,
      y1: 250,
      x2: 250,
      y2: 50,
    });
  });
});
