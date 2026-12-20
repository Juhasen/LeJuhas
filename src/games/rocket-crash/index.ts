import type { GameDefinition } from '../registry.ts';

export const rocketCrashGame: GameDefinition = {
  slug: 'rocket-crash',
  name: 'Rocket Crash',
  description: 'Rising multiplier · cash out before the crash',
  lazy: async () => ({
    Component: (await import('./RocketCrash.tsx')).RocketCrash,
  }),
};
