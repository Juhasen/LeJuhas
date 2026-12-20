import type { ComponentType } from 'react';
import { slotMachineGame } from './slot-machine/index.ts';
import { timberRushGame } from './timber-rush/index.ts';

export interface GameDefinition {
  readonly slug: string;
  readonly name: string;
  readonly description: string;
  readonly lazy: () => Promise<{ Component: ComponentType }>;
}

export const GAMES: readonly GameDefinition[] = [
  slotMachineGame,
  timberRushGame,
];
