import type { PixiAssetEntry } from '../../pixi/PixiStage.tsx';
import amethystUrl from './assets/sprites/amethyst.svg?no-inline';
import crownUrl from './assets/sprites/crown.svg?no-inline';
import emeraldUrl from './assets/sprites/emerald.svg?no-inline';
import gobletUrl from './assets/sprites/goblet.svg?no-inline';
import palaceBackgroundUrl from './assets/sprites/palace-background.svg?no-inline';
import ringUrl from './assets/sprites/ring.svg?no-inline';
import rubyUrl from './assets/sprites/ruby.svg?no-inline';
import sapphireUrl from './assets/sprites/sapphire.svg?no-inline';
import scepterUrl from './assets/sprites/scepter.svg?no-inline';
import sparkleUrl from './assets/sprites/sparkle.svg?no-inline';
import type { CascadeSymbolId } from './math.ts';

export const SYMBOL_ART_URL: Record<CascadeSymbolId, string> = {
  sapphire: sapphireUrl,
  emerald: emeraldUrl,
  ruby: rubyUrl,
  amethyst: amethystUrl,
  goblet: gobletUrl,
  ring: ringUrl,
  scepter: scepterUrl,
  crown: crownUrl,
};

export const SYMBOL_TEXTURE: Record<CascadeSymbolId, string> = {
  sapphire: 'sapphire',
  emerald: 'emerald',
  ruby: 'ruby',
  amethyst: 'amethyst',
  goblet: 'goblet',
  ring: 'ring',
  scepter: 'scepter',
  crown: 'crown',
};

export const BACKGROUND_TEXTURE = 'palace-background';
export const SPARKLE_TEXTURE = 'sparkle';

export const CASCADE_ASSETS: readonly PixiAssetEntry[] = [
  ...Object.entries(SYMBOL_ART_URL).map(([alias, src]) => ({ alias, src })),
  { alias: BACKGROUND_TEXTURE, src: palaceBackgroundUrl },
  { alias: SPARKLE_TEXTURE, src: sparkleUrl },
];
