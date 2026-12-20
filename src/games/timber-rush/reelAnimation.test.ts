import { describe, expect, it } from 'vitest';
import { createRng } from '../../lib/rng.ts';
import {
  REDUCED_MOTION_SPIN_MS,
  REEL_DURATIONS_MS,
  REEL_FILLER_COUNTS,
  buildReelStrip,
  getPaylineSvgPoints,
  getWinningCellKeys,
} from './reelAnimation.ts';

describe('timber-rush reelAnimation', () => {
  it('exposes 5-reel durations, filler counts, and reduced-motion timing', () => {
    expect(REEL_DURATIONS_MS).toEqual([480, 620, 760, 900, 1020]);
    expect(REEL_FILLER_COUNTS).toEqual([6, 8, 10, 12, 14]);
    expect(REDUCED_MOTION_SPIN_MS).toBe(150);
  });

  it('builds a reel strip starting with nextCol, fillers in the middle, and ending with prevCol', () => {
    const prevCol = ['j', 'q', 'k'] as const;
    const nextCol = ['bear', 'wild', 'axe'] as const;
    const strip = buildReelStrip(prevCol, nextCol, 6, createRng(1));

    expect(strip).toHaveLength(12);
    expect(strip.slice(0, 3)).toEqual(['bear', 'wild', 'axe']);
    expect(strip.slice(-3)).toEqual(['j', 'q', 'k']);
  });

  it('computes exact viewBox 500x300 polyline points for 3x, 4x, and 5x winning positions', () => {
    expect(
      getPaylineSvgPoints([
        [1, 0],
        [1, 1],
        [1, 2],
      ]),
    ).toBe('50,150 150,150 250,150');

    expect(
      getPaylineSvgPoints([
        [0, 0],
        [1, 1],
        [2, 2],
        [1, 3],
      ]),
    ).toBe('50,50 150,150 250,250 350,150');

    expect(
      getPaylineSvgPoints([
        [2, 0],
        [1, 1],
        [0, 2],
        [1, 3],
        [2, 4],
      ]),
    ).toBe('50,250 150,150 250,50 350,150 450,250');
  });

  it('combines payline winning positions and scatter winning positions into cell keys', () => {
    const keys = getWinningCellKeys(
      [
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
      ],
      {
        count: 3,
        positions: [
          [0, 0],
          [2, 2],
          [0, 4],
        ],
        multiplier: 2,
        payout: 20,
        freeSpinsAwarded: 8,
      },
    );

    expect(keys).toEqual(
      new Set(['1-0', '1-1', '1-2', '0-0', '2-2', '0-4']),
    );
  });
});
