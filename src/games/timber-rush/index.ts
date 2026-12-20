import type { GameDefinition } from '../registry.ts';

export const timberRushGame: GameDefinition = {
  slug: 'timber-rush',
  name: 'Timber Rush',
  description: '5×3 forest reels · 10 paylines · Free Spins',
  lazy: async () => {
    const { TimberRush } = await import('./TimberRush.tsx');
    return { Component: TimberRush };
  },
};
