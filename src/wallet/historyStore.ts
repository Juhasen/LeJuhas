import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const HISTORY_CAP = 5000;

export interface HistoryEntry {
  id: string;
  gameSlug: string;
  /** Epoch ms. */
  timestamp: number;
  bet: number;
  /** Computed payout of the round (not the clamped Wallet credit). */
  payout: number;
  summary: string;
}

function isEntry(value: unknown): value is HistoryEntry {
  if (typeof value !== 'object' || value === null) return false;
  const e = value as Record<string, unknown>;
  return (
    typeof e.id === 'string' &&
    typeof e.gameSlug === 'string' &&
    typeof e.summary === 'string' &&
    typeof e.timestamp === 'number' &&
    Number.isFinite(e.timestamp) &&
    Number.isInteger(e.bet) &&
    (e.bet as number) >= 0 &&
    Number.isInteger(e.payout) &&
    (e.payout as number) >= 0
  );
}

function validEntries(value: unknown): HistoryEntry[] | null {
  if (typeof value !== 'object' || value === null) return null;
  const { entries } = value as { entries?: unknown };
  if (!Array.isArray(entries) || !entries.every(isEntry)) return null;
  // Over the cap is not corruption: keep the newest.
  return entries.slice(-HISTORY_CAP);
}

interface HistoryState {
  entries: HistoryEntry[];
  append(entry: HistoryEntry): void;
  clear(): void;
}

export const useHistory = create<HistoryState>()(
  persist(
    (set) => ({
      entries: [],
      append: (entry) =>
        set((s) => ({ entries: [...s.entries, entry].slice(-HISTORY_CAP) })),
      clear: () => set({ entries: [] }),
    }),
    {
      name: 'lejuhas-history',
      version: 1,
      partialize: ({ entries }) => ({ entries }),
      // Whole-payload validation; never keep part of a bad payload.
      merge: (persisted, current) => ({
        ...current,
        entries: validEntries(persisted) ?? [],
      }),
      // Unparseable JSON throws before merge. Deferred: runs inside create().
      onRehydrateStorage: () => (_state, error) => {
        if (error) queueMicrotask(() => useHistory.setState({ entries: [] }));
      },
    },
  ),
);

function newId(timestamp: number): string {
  return typeof crypto?.randomUUID === 'function'
    ? crypto.randomUUID()
    : // randomUUID is secure-context only (e.g. missing on http://<LAN-ip>).
      `${timestamp}-${Math.random().toString(36).slice(2)}`;
}

const isAmount = (n: number) => Number.isInteger(n) && n >= 0;

/** Logs a settled round. Never throws: a failed write must not block a game. */
export function recordRound(round: {
  gameSlug: string;
  bet: number;
  payout: number;
  summary: string;
}): void {
  if (!isAmount(round.bet) || !isAmount(round.payout)) return;
  try {
    const timestamp = Date.now();
    useHistory.getState().append({ ...round, id: newId(timestamp), timestamp });
  } catch {
    // Losing a history entry is the lesser harm.
  }
}
