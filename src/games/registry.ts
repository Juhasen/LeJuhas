import type { ComponentType } from 'react';
import { luckyWheelGame } from './lucky-wheel/index.ts';
import { blackjackGame } from './blackjack/index.ts';
import { minesGame } from './mines/index.ts';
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
  blackjackGame,
  minesGame,
];
