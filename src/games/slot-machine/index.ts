import type { GameDefinition } from '../registry.ts';

export const slotMachineGame: GameDefinition = {
  slug: 'slot-machine',
  name: 'Slot Machine',
  description: '3×3 classic reels · 5 paylines',
  lazy: async () => {
    const { SlotMachine } = await import('./SlotMachine.tsx');
    return { Component: SlotMachine };
  },
};
