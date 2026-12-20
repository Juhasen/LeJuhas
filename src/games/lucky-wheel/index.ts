import type { GameDefinition } from '../registry.ts';

export const luckyWheelGame: GameDefinition = {
  slug: 'lucky-wheel',
  name: 'Lucky Wheel Show',
  description: 'Money wheel · 54 segments · Top Multiplier',
  lazy: async () => {
    const { LuckyWheel } = await import('./LuckyWheel.tsx');
    return { Component: LuckyWheel };
  },
};
