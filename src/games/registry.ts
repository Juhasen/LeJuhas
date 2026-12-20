import type { ComponentType } from 'react';
import { goldVaultGame } from './gold-vault/index.ts';
import { crownCascadeGame } from './crown-cascade/index.ts';
import { luckyWheelGame } from './lucky-wheel/index.ts';
import { blackjackGame } from './blackjack/index.ts';
import { minesGame } from './mines/index.ts';
import { rocketCrashGame } from './rocket-crash/index.ts';
import { rouletteGame } from './roulette/index.ts';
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
  goldVaultGame,
  crownCascadeGame,
  luckyWheelGame,
  blackjackGame,
  minesGame,
  rocketCrashGame,
  rouletteGame,
];
