import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const DEFAULT_MUTED = true;

const DEFAULTS = { muted: DEFAULT_MUTED };

function isValidPersisted(value: unknown): value is { muted: boolean } {
  if (typeof value !== 'object' || value === null) return false;
  return typeof (value as Record<string, unknown>).muted === 'boolean';
}

export interface AudioState {
  muted: boolean;
  toggleMute(): void;
  setMuted(muted: boolean): void;
}

export const useAudio = create<AudioState>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      toggleMute: () => set((state) => ({ muted: !state.muted })),
      setMuted: (muted) => set({ muted }),
    }),
    {
      name: 'lejuhas-audio',
      version: 1,
      partialize: ({ muted }) => ({ muted }),
      merge: (persisted, current) =>
        isValidPersisted(persisted)
          ? { ...current, muted: persisted.muted }
          : { ...current, ...DEFAULTS },
      onRehydrateStorage: () => (_state, error) => {
        if (error) queueMicrotask(() => useAudio.setState(DEFAULTS));
      },
    },
  ),
);
