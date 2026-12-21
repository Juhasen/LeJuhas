import type { SoundDef } from '../../audio/soundManager.ts';
import chimeMp3 from './assets/audio/chime.mp3?no-inline';
import chimeWebm from './assets/audio/chime.webm?no-inline';
import fanfareMp3 from './assets/audio/fanfare.mp3?no-inline';
import fanfareWebm from './assets/audio/fanfare.webm?no-inline';
import landMp3 from './assets/audio/land.mp3?no-inline';
import landWebm from './assets/audio/land.webm?no-inline';
import spinMp3 from './assets/audio/spin.mp3?no-inline';
import spinWebm from './assets/audio/spin.webm?no-inline';
import spotMp3 from './assets/audio/spot.mp3?no-inline';
import spotWebm from './assets/audio/spot.webm?no-inline';
import winMp3 from './assets/audio/win.mp3?no-inline';
import winWebm from './assets/audio/win.webm?no-inline';

export type CascadeSoundKey =
  'spin' | 'land' | 'chime' | 'spot' | 'win' | 'fanfare';

const CHIME_STEPS = 8;
const CHIME_SEGMENT_MS = 600;

// One 4.8 s file: eight 0.6 s chimes rising up a pentatonic scale.
const CHIME_SPRITE: Record<string, [number, number]> = Object.fromEntries(
  Array.from({ length: CHIME_STEPS }, (_, i) => [
    `t${i + 1}`,
    [i * CHIME_SEGMENT_MS, CHIME_SEGMENT_MS],
  ]),
);

export const CASCADE_SOUNDS: Record<CascadeSoundKey, SoundDef> = {
  spin: { src: [spinWebm, spinMp3], volume: 0.6 },
  land: { src: [landWebm, landMp3], volume: 0.7 },
  chime: { src: [chimeWebm, chimeMp3], volume: 0.7, sprite: CHIME_SPRITE },
  spot: { src: [spotWebm, spotMp3], volume: 0.6 },
  win: { src: [winWebm, winMp3], volume: 0.8 },
  fanfare: { src: [fanfareWebm, fanfareMp3], volume: 0.8 },
};

export function chimeSprite(tumbleIndex: number): string {
  return `t${Math.min(CHIME_STEPS, Math.max(1, tumbleIndex))}`;
}
