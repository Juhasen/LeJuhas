import { createSoundBank, type SoundBank } from '../../audio/soundManager.ts';

import bonusTriggerMp3 from './assets/audio/bonus-trigger.mp3';
import bonusTriggerOgg from './assets/audio/bonus-trigger.ogg';
import coinLockMp3 from './assets/audio/coin-lock.mp3';
import coinLockOgg from './assets/audio/coin-lock.ogg';
import jackpotRevealMp3 from './assets/audio/jackpot-reveal.mp3';
import jackpotRevealOgg from './assets/audio/jackpot-reveal.ogg';
import paylineWinMp3 from './assets/audio/payline-win.mp3';
import paylineWinOgg from './assets/audio/payline-win.ogg';
import reelStopMp3 from './assets/audio/reel-stop.mp3';
import reelStopOgg from './assets/audio/reel-stop.ogg';
import respinStartMp3 from './assets/audio/respin-start.mp3';
import respinStartOgg from './assets/audio/respin-start.ogg';
import spinStartMp3 from './assets/audio/spin-start.mp3';
import spinStartOgg from './assets/audio/spin-start.ogg';

export type GoldVaultSoundKey =
  | 'spinStart'
  | 'reelStop'
  | 'paylineWin'
  | 'bonusTrigger'
  | 'respinStart'
  | 'coinLock'
  | 'jackpotReveal';

export type GoldVaultSoundBank = SoundBank<GoldVaultSoundKey>;

export function createGoldVaultSounds(): GoldVaultSoundBank {
  return createSoundBank<GoldVaultSoundKey>({
    spinStart: {
      src: [spinStartOgg, spinStartMp3],
      volume: 0.45,
    },
    reelStop: {
      src: [reelStopOgg, reelStopMp3],
      volume: 0.4,
    },
    paylineWin: {
      src: [paylineWinOgg, paylineWinMp3],
      volume: 0.6,
    },
    bonusTrigger: {
      src: [bonusTriggerOgg, bonusTriggerMp3],
      volume: 0.7,
    },
    respinStart: {
      src: [respinStartOgg, respinStartMp3],
      volume: 0.4,
    },
    coinLock: {
      src: [coinLockOgg, coinLockMp3],
      volume: 0.6,
    },
    jackpotReveal: {
      src: [jackpotRevealOgg, jackpotRevealMp3],
      volume: 0.75,
    },
  });
}
