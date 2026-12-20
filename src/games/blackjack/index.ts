import type { GameDefinition } from '../registry.ts';

export const blackjackGame: GameDefinition = {
  slug: 'blackjack',
  name: 'Blackjack',
  description: '6 decks · blackjack pays 3:2',
  lazy: async () => {
    const { Blackjack } = await import('./Blackjack.tsx');
    return { Component: Blackjack };
  },
};
