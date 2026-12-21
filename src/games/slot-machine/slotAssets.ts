import type { SoundDef } from '../../audio/soundManager.ts';
import type { PixiAssetEntry } from '../../pixi/PixiStage.tsx';
import coinPayoutMp3 from './assets/audio/coin-payout.mp3?no-inline';
import coinPayoutWebm from './assets/audio/coin-payout.webm?no-inline';
import reelSpinMp3 from './assets/audio/reel-spin.mp3?no-inline';
import reelSpinWebm from './assets/audio/reel-spin.webm?no-inline';
import reelStopMp3 from './assets/audio/reel-stop.mp3?no-inline';
import reelStopWebm from './assets/audio/reel-stop.webm?no-inline';
import winBellMp3 from './assets/audio/win-bell.mp3?no-inline';
import winBellWebm from './assets/audio/win-bell.webm?no-inline';
import barUrl from './assets/sprites/bar.svg?no-inline';
import bellUrl from './assets/sprites/bell.svg?no-inline';
import cabinetUrl from './assets/sprites/cabinet.svg?no-inline';
import cherryUrl from './assets/sprites/cherry.svg?no-inline';
import coinUrl from './assets/sprites/coin.svg?no-inline';
import diamondUrl from './assets/sprites/diamond.svg?no-inline';
import grapeUrl from './assets/sprites/grape.svg?no-inline';
import lemonUrl from './assets/sprites/lemon.svg?no-inline';
import sevenUrl from './assets/sprites/seven.svg?no-inline';
import sparkUrl from './assets/sprites/spark.svg?no-inline';
import type { SymbolId } from './math.ts';

export const SYMBOL_ART: Record<SymbolId, string> = {
  cherry: cherryUrl,
  lemon: lemonUrl,
  grape: grapeUrl,
  bell: bellUrl,
  bar: barUrl,
  diamond: diamondUrl,
  seven: sevenUrl,
};

/** Pixi `Assets` aliases are global, so every slot texture is `slot-` prefixed. */
export function symbolAlias(id: SymbolId): string {
  return `slot-${id}`;
}

export const SLOT_TEXTURES: readonly PixiAssetEntry[] = [
  ...(Object.entries(SYMBOL_ART) as [SymbolId, string][]).map(([id, src]) => ({
    alias: symbolAlias(id),
    src,
  })),
  { alias: 'slot-cabinet', src: cabinetUrl },
  { alias: 'slot-coin', src: coinUrl },
  { alias: 'slot-spark', src: sparkUrl },
];

export type SlotSoundKey =
  'reel-spin' | 'reel-stop' | 'win-bell' | 'coin-payout';

export const SLOT_SOUNDS: Record<SlotSoundKey, SoundDef> = {
  'reel-spin': { src: [reelSpinWebm, reelSpinMp3], volume: 0.5 },
  'reel-stop': { src: [reelStopWebm, reelStopMp3], volume: 0.6 },
  'win-bell': { src: [winBellWebm, winBellMp3], volume: 0.7 },
  'coin-payout': { src: [coinPayoutWebm, coinPayoutMp3], volume: 0.6 },
};
