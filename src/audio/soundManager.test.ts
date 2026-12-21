import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAudio } from './audioStore.ts';

interface MockHowlInstance {
  options: unknown;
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
    options: unknown;
    play = vi.fn();
    stop = vi.fn();
    unload = vi.fn();

    constructor(options: unknown) {
      this.options = options;
      howlInstances.push(this);
    }
  }

  return {
    Howl: MockHowl,
    Howler: {
      mute: mockMute,
      ctx: {
        resume: mockResume,
      },
    },
  };
});

import { createSoundBank, resetSoundManagerForTests } from './soundManager.ts';

describe('soundManager', () => {
  beforeEach(() => {
    howlInstances.length = 0;
    mockMute.mockClear();
    mockResume.mockClear();
    resetSoundManagerForTests();
  });

  afterEach(() => {
    resetSoundManagerForTests();
  });

  it('syncs Howler.mute with useAudio changes', () => {
    useAudio.getState().setMuted(false);
    expect(mockMute).toHaveBeenLastCalledWith(false);

    useAudio.getState().setMuted(true);
    expect(mockMute).toHaveBeenLastCalledWith(true);
  });

  it('blocks playback before a user gesture even when unmuted', () => {
    useAudio.getState().setMuted(false);
    const bank = createSoundBank({
      spin: { src: '/spin.webm', volume: 0.8 },
    });

    bank.play('spin');
    expect(howlInstances[0].play).not.toHaveBeenCalled();
  });

  it('unlocks on pointerdown and plays sounds and sprites when unmuted', () => {
    useAudio.getState().setMuted(false);
    const bank = createSoundBank({
      sfx: { src: '/sfx.webm', sprite: { win: [0, 500] } },
    });

    window.dispatchEvent(new Event('pointerdown'));
    expect(mockResume).toHaveBeenCalledTimes(1);

    bank.play('sfx', 'win');
    expect(howlInstances[0].play).toHaveBeenCalledWith('win');
  });

  it('unlocks on keydown and stays silent while muted', () => {
    const bank = createSoundBank({
      click: { src: '/click.webm' },
    });

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(mockResume).toHaveBeenCalledTimes(1);

    bank.play('click');
    expect(howlInstances[0].play).not.toHaveBeenCalled();

    useAudio.getState().setMuted(false);
    bank.play('click');
    expect(howlInstances[0].play).toHaveBeenCalledTimes(1);
  });

  it('stops a specific sound or all sounds when key is omitted', () => {
    const bank = createSoundBank({
      spin: { src: '/spin.webm', loop: true },
      win: { src: '/win.webm' },
    });

    bank.stop('spin');
    expect(howlInstances[0].stop).toHaveBeenCalledTimes(1);
    expect(howlInstances[1].stop).not.toHaveBeenCalled();

    bank.stop();
    expect(howlInstances[0].stop).toHaveBeenCalledTimes(2);
    expect(howlInstances[1].stop).toHaveBeenCalledTimes(1);
  });

  it('unloads all Howl instances in the bank', () => {
    const bank = createSoundBank({
      a: { src: '/a.webm' },
      b: { src: '/b.webm' },
    });

    bank.unload();
    expect(howlInstances[0].unload).toHaveBeenCalledTimes(1);
    expect(howlInstances[1].unload).toHaveBeenCalledTimes(1);
  });

  it('re-arms gesture unlock after resetSoundManagerForTests()', () => {
    useAudio.getState().setMuted(false);
    const bank = createSoundBank({
      ping: { src: '/ping.webm' },
    });

    window.dispatchEvent(new Event('pointerdown'));
    bank.play('ping');
    expect(howlInstances[0].play).toHaveBeenCalledTimes(1);

    resetSoundManagerForTests();
    bank.play('ping');
    expect(howlInstances[0].play).toHaveBeenCalledTimes(1);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
    bank.play('ping');
    expect(howlInstances[0].play).toHaveBeenCalledTimes(2);
  });
});
