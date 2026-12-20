import { describe, expect, it } from 'vitest';
import { createRandomSeed, createRng } from './rng.ts';

describe('createRng', () => {
  it('produces identical sequences in [0, 1) for the same seed and diverges for different seeds', () => {
    const a = createRng(42);
    const b = createRng(42);
    const c = createRng(43);

    const seqA = Array.from({ length: 10 }, () => a());
    const seqB = Array.from({ length: 10 }, () => b());
    const seqC = Array.from({ length: 10 }, () => c());

    expect(seqA).toEqual(seqB);
    expect(seqA).not.toEqual(seqC);
    for (const value of seqA) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

describe('createRandomSeed', () => {
  it('returns an unsigned 32-bit integer', () => {
    const seed = createRandomSeed();
    expect(Number.isInteger(seed)).toBe(true);
    expect(seed).toBeGreaterThanOrEqual(0);
    expect(seed).toBeLessThanOrEqual(0xffffffff);
  });
});
