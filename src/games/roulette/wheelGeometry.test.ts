import { describe, expect, it } from 'vitest';
import { WHEEL_ORDER } from './math.ts';
import {
  POCKET_ANGLE,
  computeBallTargetRotation,
  computeTargetRotation,
  pocketAtRotation,
  pocketIndex,
} from './wheelGeometry.ts';

describe('wheelGeometry', () => {
  it('defines POCKET_ANGLE as 360/37 and looks up pocket indices', () => {
    expect(POCKET_ANGLE).toBeCloseTo(360 / 37, 10);
    expect(pocketIndex(0)).toBe(0);
    expect(pocketIndex(32)).toBe(1);
    expect(pocketIndex(26)).toBe(36);
  });

  it('lands every pocket 0..36 at 12 o clock from multiple starting angles', () => {
    const starts = [0, 37.5, 180, 720, 1450.25];
    for (const start of starts) {
      for (const pocket of WHEEL_ORDER) {
        const target = computeTargetRotation(start, pocket);
        expect(target).toBeGreaterThanOrEqual(start + 5 * 360);
        expect(pocketAtRotation(target)).toBe(pocket);
      }
    }
  });

  it('handles negative starting angles', () => {
    const target = computeTargetRotation(-90, 17, 3);
    expect(target).toBeGreaterThanOrEqual(-90 + 3 * 360);
    expect(pocketAtRotation(target)).toBe(17);
  });

  it('counter-rotates the ball to 0 deg mod 360 (12 o clock)', () => {
    const starts = [0, -1800, -365, 90];
    for (const start of starts) {
      const target = computeBallTargetRotation(start, 5);
      expect(target).toBeLessThanOrEqual(start - 5 * 360);
      expect(((target % 360) + 360) % 360).toBe(0);
    }
  });
});
