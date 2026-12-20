import type { ComponentType } from 'react';
import { goldVaultGame } from './gold-vault/index.ts';
import { crownCascadeGame } from './crown-cascade/index.ts';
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
  goldVaultGame,
  crownCascadeGame,
  luckyWheelGame,
  blackjackGame,
  minesGame,
];
