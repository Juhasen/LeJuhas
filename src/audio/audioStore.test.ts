import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_MUTED, useAudio } from './audioStore.ts';

const KEY = 'lejuhas-audio';

describe('useAudio', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('starts muted by default on a first visit and writes nothing', async () => {
    localStorage.clear();
    vi.resetModules();
    const fresh = await import('./audioStore.ts');
    expect(fresh.useAudio.getState().muted).toBe(true);
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('toggles and sets muted state and persists under lejuhas-audio', () => {
    expect(useAudio.getState().muted).toBe(DEFAULT_MUTED);
    useAudio.getState().toggleMute();
    expect(useAudio.getState().muted).toBe(false);
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual({
      state: { muted: false },
      version: 1,
    });

    useAudio.getState().setMuted(true);
    expect(useAudio.getState().muted).toBe(true);
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual({
      state: { muted: true },
      version: 1,
    });
  });

  it('rehydrates a valid stored payload', async () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({ state: { muted: false }, version: 1 }),
    );
    await useAudio.persist.rehydrate();
    expect(useAudio.getState().muted).toBe(false);
  });

  it('replaces unparseable stored JSON with the default on first load', async () => {
    localStorage.setItem(KEY, '{not json');
    vi.resetModules();
    const fresh = await import('./audioStore.ts');
    await Promise.resolve();
    expect(fresh.useAudio.getState().muted).toBe(true);
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual({
      state: { muted: true },
      version: 1,
    });
  });

  const bad: Array<[string, string]> = [
    ['invalid JSON', '{not json'],
    ['null state', JSON.stringify({ state: null, version: 1 })],
    ['string muted', JSON.stringify({ state: { muted: 'false' }, version: 1 })],
    ['number muted', JSON.stringify({ state: { muted: 0 }, version: 1 })],
    ['missing fields', JSON.stringify({ state: {}, version: 1 })],
  ];

  it.each(bad)('falls back to muted: true on %s', async (_, raw) => {
    useAudio.getState().setMuted(false);
    localStorage.setItem(KEY, raw);
    await expect(useAudio.persist.rehydrate()).resolves.toBeUndefined();
    expect(useAudio.getState().muted).toBe(true);
  });
});
