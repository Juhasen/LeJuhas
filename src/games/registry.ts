import type { ComponentType } from 'react';
import { goldVaultGame } from './gold-vault/index.ts';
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
];
