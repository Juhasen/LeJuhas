import type { GameDefinition } from '../registry.ts';

export const crownCascadeGame: GameDefinition = {
  slug: 'crown-cascade',
  name: 'Crown Cascade',
  description: '6×5 cluster pays · tumbles & multiplier spots',
  lazy: async () => {
    const { CrownCascade } = await import('./CrownCascade.tsx');
    return { Component: CrownCascade };
  },
};
