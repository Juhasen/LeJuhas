import type { GameDefinition } from '../registry.ts';

export const minesGame: GameDefinition = {
  slug: 'mines',
  name: 'Mines',
  description: '5×5 grid · reveal gems, cash out any time',
  lazy: async () => {
    const { Mines } = await import('./Mines.tsx');
    return { Component: Mines };
  },
};
