import type { GameDefinition } from '../registry.ts';

export const goldVaultGame: GameDefinition = {
  slug: 'gold-vault',
  name: 'Gold Vault',
  description: '5×3 hold-and-win · 20 paylines · 4 fixed jackpots',
  lazy: async () => {
    const { GoldVault } = await import('./GoldVault.tsx');
    return { Component: GoldVault };
  },
};
