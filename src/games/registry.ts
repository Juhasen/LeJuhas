import type { ComponentType } from 'react';
import { luckyWheelGame } from './lucky-wheel/index.ts';
import { slotMachineGame } from './slot-machine/index.ts';

export interface GameDefinition {
  readonly slug: string;
  readonly name: string;
  readonly description: string;
  readonly lazy: () => Promise<{ Component: ComponentType }>;
}

export const GAMES: readonly GameDefinition[] = [
  slotMachineGame,
  luckyWheelGame,
];
