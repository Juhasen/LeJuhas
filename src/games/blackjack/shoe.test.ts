import { describe, expect, it } from 'vitest';
import { createRng } from '../../lib/rng.ts';
import { RANKS, createShoe, needsReshuffle } from './shoe.ts';

describe('shoe', () => {
  it('has 312 cards, 24 of each rank', () => {
    const shoe = createShoe(createRng(1));
    expect(shoe).toHaveLength(312);
    for (const rank of RANKS) {
      expect(shoe.filter((c) => c.rank === rank)).toHaveLength(24);
    }
  });

  it('is deterministic per seed and differs across seeds', () => {
    expect(createShoe(createRng(5))).toEqual(createShoe(createRng(5)));
    expect(createShoe(createRng(5))).not.toEqual(createShoe(createRng(6)));
  });

  it('reshuffles at the cut card', () => {
    expect(needsReshuffle(233)).toBe(false);
    expect(needsReshuffle(234)).toBe(true);
  });
});
