import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAudio } from '../../audio/audioStore.ts';

interface MockHowlInstance {
  options: { src: string[]; volume?: number };
  play: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
  unload: ReturnType<typeof vi.fn>;
}

const { howlInstances, mockMute, mockResume } = vi.hoisted(() => ({
  howlInstances: [] as MockHowlInstance[],
  mockMute: vi.fn(),
  mockResume: vi.fn(() => Promise.resolve()),
}));

vi.mock('howler', () => {
  class MockHowl {
    options: { src: string[]; volume?: number };
    play = vi.fn();
    stop = vi.fn();
    unload = vi.fn();

    constructor(options: { src: string[]; volume?: number }) {
      this.options = options;
      howlInstances.push(this);
    }
  }

  return {
    Howl: MockHowl,
    Howler: {
      mute: mockMute,
      ctx: { resume: mockResume },
    },
  };
});

import { resetSoundManagerForTests } from '../../audio/soundManager.ts';
import { createGoldVaultSounds } from './sounds.ts';

describe('createGoldVaultSounds', () => {
  beforeEach(() => {
    howlInstances.length = 0;
    resetSoundManagerForTests();
  });

  afterEach(() => {
    resetSoundManagerForTests();
  });

  it('registers all 7 heist-vault sound effects with ogg and mp3 sources and balanced volumes', () => {
    const bank = createGoldVaultSounds();
    expect(howlInstances).toHaveLength(7);

    for (const instance of howlInstances) {
      expect(instance.options.src).toHaveLength(2);
      expect(instance.options.volume).toBeGreaterThanOrEqual(0.35);
      expect(instance.options.volume).toBeLessThanOrEqual(0.75);
    }

    bank.unload();
    for (const instance of howlInstances) {
      expect(instance.unload).toHaveBeenCalledTimes(1);
    }
  });

  it('stays muted by default and plays sounds once unmuted after a user gesture', () => {
    const bank = createGoldVaultSounds();
    window.dispatchEvent(new Event('pointerdown'));

    bank.play('spinStart');
    bank.play('jackpotReveal');
    for (const instance of howlInstances) {
      expect(instance.play).not.toHaveBeenCalled();
    }

    useAudio.getState().setMuted(false);
    bank.play('spinStart');
    bank.play('reelStop');
    bank.play('paylineWin');
    bank.play('bonusTrigger');
    bank.play('respinStart');
    bank.play('coinLock');
    bank.play('jackpotReveal');

    for (const instance of howlInstances) {
      expect(instance.play).toHaveBeenCalledTimes(1);
    }

    bank.unload();
  });
});
