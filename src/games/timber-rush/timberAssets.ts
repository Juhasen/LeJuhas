import type { SoundDef } from '../../audio/soundManager.ts';
import type { PixiAssetEntry } from '../../pixi/PixiStage.tsx';
import ambienceMp3 from './assets/audio/ambience.mp3?no-inline';
import ambienceWebm from './assets/audio/ambience.webm?no-inline';
import freeSpinsEndMp3 from './assets/audio/free-spins-end.mp3?no-inline';
import freeSpinsEndWebm from './assets/audio/free-spins-end.webm?no-inline';
import freeSpinsStartMp3 from './assets/audio/free-spins-start.mp3?no-inline';
import freeSpinsStartWebm from './assets/audio/free-spins-start.webm?no-inline';
import reelStopMp3 from './assets/audio/reel-stop.mp3?no-inline';
import reelStopWebm from './assets/audio/reel-stop.webm?no-inline';
import spinStartMp3 from './assets/audio/spin-start.mp3?no-inline';
import spinStartWebm from './assets/audio/spin-start.webm?no-inline';
import wildChopMp3 from './assets/audio/wild-chop.mp3?no-inline';
import wildChopWebm from './assets/audio/wild-chop.webm?no-inline';
import winMp3 from './assets/audio/win.mp3?no-inline';
import winWebm from './assets/audio/win.webm?no-inline';
import forestDay from './assets/sprites/forest-day.svg?no-inline';
import forestDusk from './assets/sprites/forest-dusk.svg?no-inline';
import leaf from './assets/sprites/leaf.svg?no-inline';
import reelFrame from './assets/sprites/reel-frame.svg?no-inline';
import symbolA from './assets/sprites/symbol-a.svg?no-inline';
import symbolAxe from './assets/sprites/symbol-axe.svg?no-inline';
import symbolBear from './assets/sprites/symbol-bear.svg?no-inline';
import symbolJ from './assets/sprites/symbol-j.svg?no-inline';
import symbolK from './assets/sprites/symbol-k.svg?no-inline';
import symbolPine from './assets/sprites/symbol-pine.svg?no-inline';
import symbolQ from './assets/sprites/symbol-q.svg?no-inline';
import symbolSaw from './assets/sprites/symbol-saw.svg?no-inline';
import symbolScatter from './assets/sprites/symbol-scatter.svg?no-inline';
import symbolWild from './assets/sprites/symbol-wild.svg?no-inline';
import woodChip from './assets/sprites/wood-chip.svg?no-inline';
import type { SymbolId } from './math.ts';

export const SYMBOL_ART: Record<SymbolId, string> = {
  j: symbolJ,
  q: symbolQ,
  k: symbolK,
  a: symbolA,
  pine: symbolPine,
  saw: symbolSaw,
  axe: symbolAxe,
  bear: symbolBear,
  wild: symbolWild,
  scatter: symbolScatter,
};

/** Pixi `Assets` aliases are global across Games, so every alias is prefixed. */
export const symbolAlias = (id: SymbolId) => `timber-symbol-${id}`;

export const TIMBER_ASSETS: readonly PixiAssetEntry[] = [
  ...(Object.entries(SYMBOL_ART) as [SymbolId, string][]).map(([id, src]) => ({
    alias: symbolAlias(id),
    src,
  })),
  { alias: 'timber-forest-day', src: forestDay },
  { alias: 'timber-forest-dusk', src: forestDusk },
  { alias: 'timber-reel-frame', src: reelFrame },
  { alias: 'timber-leaf', src: leaf },
  { alias: 'timber-wood-chip', src: woodChip },
];

export type TimberSound =
  | 'ambience'
  | 'spinStart'
  | 'reelStop'
  | 'wildChop'
  | 'win'
  | 'freeSpinsStart'
  | 'freeSpinsEnd';

export const TIMBER_SOUNDS: Record<TimberSound, SoundDef> = {
  ambience: { src: [ambienceWebm, ambienceMp3], loop: true, volume: 0.35 },
  spinStart: { src: [spinStartWebm, spinStartMp3], volume: 0.6 },
  reelStop: { src: [reelStopWebm, reelStopMp3], volume: 0.7 },
  wildChop: { src: [wildChopWebm, wildChopMp3], volume: 0.9 },
  win: { src: [winWebm, winMp3], volume: 0.8 },
  freeSpinsStart: { src: [freeSpinsStartWebm, freeSpinsStartMp3], volume: 0.9 },
  freeSpinsEnd: { src: [freeSpinsEndWebm, freeSpinsEndMp3], volume: 0.8 },
};
