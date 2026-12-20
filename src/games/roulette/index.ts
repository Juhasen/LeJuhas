import type { GameDefinition } from '../registry.ts';

export const rouletteGame: GameDefinition = {
  slug: 'roulette',
  name: 'European Roulette',
  description: 'Single zero · 37 pockets · standard payouts',
  lazy: async () => {
    const { Roulette } = await import('./Roulette.tsx');
    return { Component: Roulette };
  },
};
