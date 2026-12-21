import { describe, expect, it } from 'vitest';
import { createRng } from '../../lib/rng.ts';
import {
  REDUCED_MOTION_SPIN_MS,
  REEL_DURATIONS_MS,
  REEL_FILLER_COUNTS,
  buildReelStrip,
  getPaylinePoints,
  getReelOffset,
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

  it('computes flat cell-centre points for 3x, 4x, and 5x winning positions', () => {
    expect(
      getPaylinePoints(
        [
          [1, 0],
          [1, 1],
          [1, 2],
        ],
        150,
      ),
    ).toEqual([75, 225, 225, 225, 375, 225]);

    expect(
      getPaylinePoints(
        [
          [0, 0],
          [1, 1],
          [2, 2],
          [1, 3],
        ],
        150,
      ),
    ).toEqual([75, 75, 225, 225, 375, 375, 525, 225]);

    expect(
      getPaylinePoints(
        [
          [2, 0],
          [1, 1],
          [0, 2],
          [1, 3],
          [2, 4],
        ],
        100,
      ),
    ).toEqual([50, 250, 150, 150, 250, 50, 350, 150, 450, 250]);
  });

  it('scrolls a reel from 0 to stripLength - 3 with eased, clamped, monotonic offsets', () => {
    expect(getReelOffset(0, 480, 12)).toBe(0);
    expect(getReelOffset(-50, 480, 12)).toBe(0);
    expect(getReelOffset(480, 480, 12)).toBe(9);
    expect(getReelOffset(5000, 480, 12)).toBe(9);

    let previous = 0;
    for (let t = 0; t <= 480; t += 10) {
      const offset = getReelOffset(t, 480, 12);
      expect(offset).toBeGreaterThanOrEqual(previous);
      previous = offset;
    }
    // cubic-out runs ahead of linear
    expect(getReelOffset(240, 480, 12)).toBeGreaterThan(4.5);
  });

  it('maps offset 0 to prevCol on top and the final offset to nextCol on top', () => {
    const prevCol = ['j', 'q', 'k'] as const;
    const nextCol = ['bear', 'wild', 'axe'] as const;
    const strip = buildReelStrip(prevCol, nextCol, 6, createRng(1));
    const topRow = (offset: number) => strip.length - 3 - offset;

    const start = topRow(getReelOffset(0, 480, strip.length));
    expect(start).toBe(9);
    expect(strip.slice(start, start + 3)).toEqual(prevCol);

    const end = topRow(getReelOffset(480, 480, strip.length));
    expect(end).toBe(0);
    expect(strip.slice(end, end + 3)).toEqual(nextCol);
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

    expect(keys).toEqual(new Set(['1-0', '1-1', '1-2', '0-0', '2-2', '0-4']));
  });
});
