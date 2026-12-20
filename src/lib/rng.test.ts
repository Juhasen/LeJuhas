import { describe, expect, it } from 'vitest';
import { createRandomSeed, createRng } from './rng.ts';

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

describe('createRandomSeed', () => {
  it('generates a valid uint32 seed', () => {
    const seed = createRandomSeed();
    expect(Number.isInteger(seed)).toBe(true);
    expect(seed).toBeGreaterThanOrEqual(0);
    expect(seed).toBeLessThanOrEqual(0xffffffff);
  });
});
