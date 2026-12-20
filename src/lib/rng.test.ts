import { describe, expect, it } from 'vitest';
import { createRandomSeed, createRng } from './rng.ts';

describe('rng', () => {
  it('produces a deterministic sequence for the same seed', () => {
    const rngA = createRng(12345);
    const rngB = createRng(12345);

    const seqA = Array.from({ length: 10 }, () => rngA());
    const seqB = Array.from({ length: 10 }, () => rngB());

    expect(seqA).toEqual(seqB);
  });

  it('diverges for different seeds', () => {
    const rngA = createRng(1);
    const rngB = createRng(2);

    const seqA = Array.from({ length: 10 }, () => rngA());
    const seqB = Array.from({ length: 10 }, () => rngB());

    expect(seqA).not.toEqual(seqB);
  });

  it('produces floats strictly within [0, 1)', () => {
    const rng = createRng(987654321);
    for (let i = 0; i < 1000; i++) {
      const value = rng();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('creates a valid uint32 random seed', () => {
    const seed = createRandomSeed();
    expect(Number.isInteger(seed)).toBe(true);
    expect(seed).toBeGreaterThanOrEqual(0);
    expect(seed).toBeLessThanOrEqual(0xffffffff);
  });
});
