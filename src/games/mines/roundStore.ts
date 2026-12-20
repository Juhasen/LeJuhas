import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  MAX_MINES,
  MIN_MINES,
  TILE_COUNT,
  isMine,
  maxGems,
  revealTile,
  type RevealOutcome,
  type Round,
} from './math.ts';

export const MINES_ROUND_KEY = 'lejuhas-mines-round';

const isTileIndex = (n: unknown): n is number =>
  Number.isInteger(n) && (n as number) >= 0 && (n as number) < TILE_COUNT;

const allDistinctTiles = (list: unknown): list is number[] =>
  Array.isArray(list) &&
  list.every(isTileIndex) &&
  new Set(list).size === list.length;

function isValidRound(value: unknown): value is Round {
  if (typeof value !== 'object' || value === null) return false;
  const { bet, mines, minePositions, revealed } = value as Record<
    string,
    unknown
  >;
  return (
    Number.isInteger(bet) &&
    (bet as number) > 0 &&
    Number.isInteger(mines) &&
    (mines as number) >= MIN_MINES &&
    (mines as number) <= MAX_MINES &&
    allDistinctTiles(minePositions) &&
    minePositions.length === mines &&
    allDistinctTiles(revealed) &&
    revealed.length < maxGems(mines as number) &&
    revealed.every((i) => !minePositions.includes(i))
  );
}

export interface MinesRoundState {
  round: Round | null;
  start(round: Round): void;
  reveal(index: number): RevealOutcome | 'ignored';
  clear(): void;
}

export const useMinesRound = create<MinesRoundState>()(
  persist(
    (set, get) => ({
      round: null,
      start: (round) => set({ round }),
      reveal(index) {
        const { round } = get();
        if (!round || !isTileIndex(index) || round.revealed.includes(index)) {
          return 'ignored';
        }
        const next = revealTile(round, index);
        // A Mine hit ends the Round; the caller clears it.
        if (!isMine(round, index)) set({ round: next.round });
        return next.outcome;
      },
      clear: () => set({ round: null }),
    }),
    {
      name: MINES_ROUND_KEY,
      version: 1,
      partialize: ({ round }) => ({ round }),
      merge: (persisted, current) => {
        const round = (persisted as { round?: unknown } | null)?.round;
        return { ...current, round: isValidRound(round) ? round : null };
      },
      // Unparseable JSON throws before merge runs; deferred as in walletStore.
      onRehydrateStorage: () => (_state, error) => {
        if (error)
          queueMicrotask(() => useMinesRound.setState({ round: null }));
      },
    },
  ),
);

// Another tab's Cash out or new Round must show up here.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === MINES_ROUND_KEY) void useMinesRound.persist.rehydrate();
  });
}
