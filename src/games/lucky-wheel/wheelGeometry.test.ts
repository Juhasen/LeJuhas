import { describe, expect, it } from 'vitest';
import { computeTargetRotation, segmentAtRotation } from './wheelGeometry.ts';

describe('wheelGeometry', () => {
  it('lands on every segment from several start rotations, always forward', () => {
    for (const start of [0, 123.4, 3600]) {
      for (let i = 0; i < 54; i++) {
        const target = computeTargetRotation(start, i);
        expect(segmentAtRotation(target)).toBe(i);
        expect(target).toBeGreaterThan(start + 5 * 360);
      }
    }
  });

  it('segmentAtRotation is 0 at rest', () => {
    expect(segmentAtRotation(0)).toBe(0);
  });
});
