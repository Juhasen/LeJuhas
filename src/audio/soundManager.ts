import { Howl, Howler } from 'howler';
import { useAudio } from './audioStore.ts';

export interface SoundDef {
  src: string | string[];
  volume?: number;
  loop?: boolean;
  sprite?: Record<string, [number, number] | [number, number, boolean]>;
}

export interface SoundBank<K extends string> {
  play(key: K, sprite?: string): void;
  stop(key?: K): void;
  unload(): void;
}

let unlocked = false;

function handleGesture() {
  unlocked = true;
  detachUnlockListeners();
  Howler.ctx?.resume()?.catch(() => {});
}

function attachUnlockListeners() {
  if (typeof window === 'undefined') return;
  window.addEventListener('pointerdown', handleGesture, { capture: true });
  window.addEventListener('keydown', handleGesture, { capture: true });
}

function detachUnlockListeners() {
  if (typeof window === 'undefined') return;
  window.removeEventListener('pointerdown', handleGesture, { capture: true });
  window.removeEventListener('keydown', handleGesture, { capture: true });
}

Howler.mute(useAudio.getState().muted);
useAudio.subscribe((state, prev) => {
  if (state.muted !== prev.muted) {
    Howler.mute(state.muted);
  }
});
attachUnlockListeners();

export function createSoundBank<K extends string>(
  manifest: Record<K, SoundDef>,
): SoundBank<K> {
  const entries = Object.entries(manifest) as [K, SoundDef][];
  const howls = Object.fromEntries(
    entries.map(([key, def]) => [
      key,
      new Howl({
        src: Array.isArray(def.src) ? def.src : [def.src],
        volume: def.volume,
        loop: def.loop,
        sprite: def.sprite,
      }),
    ]),
  ) as Record<K, Howl>;

  return {
    play(key, sprite) {
      if (!unlocked || useAudio.getState().muted) return;
      if (sprite !== undefined) {
        howls[key].play(sprite);
      } else {
        howls[key].play();
      }
    },
    stop(key) {
      if (key !== undefined) {
        howls[key].stop();
        return;
      }
      for (const howl of Object.values<Howl>(howls)) {
        howl.stop();
      }
    },
    unload() {
      for (const howl of Object.values<Howl>(howls)) {
        howl.unload();
      }
    },
  };
}

export function resetSoundManagerForTests() {
  unlocked = false;
  detachUnlockListeners();
  attachUnlockListeners();
}
