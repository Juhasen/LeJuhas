import type { HistoryEntry } from './historyStore.ts';

export interface Summary {
  rounds: number;
  wagered: number;
  won: number;
  net: number;
  biggestWin: number;
}

export function summarize(entries: readonly HistoryEntry[]): Summary {
  let wagered = 0;
  let won = 0;
  let biggestWin = 0;
  for (const e of entries) {
    wagered += e.bet;
    won += e.payout;
    biggestWin = Math.max(biggestWin, e.payout - e.bet);
  }
  return {
    rounds: entries.length,
    wagered,
    won,
    net: won - wagered,
    biggestWin,
  };
}

export function statsByGame(
  entries: readonly HistoryEntry[],
): Map<string, { rounds: number; net: number }> {
  const map = new Map<string, { rounds: number; net: number }>();
  for (const e of entries) {
    const s = map.get(e.gameSlug) ?? { rounds: 0, net: 0 };
    s.rounds += 1;
    s.net += e.payout - e.bet;
    map.set(e.gameSlug, s);
  }
  return map;
}

export interface HistoryFilter {
  gameSlug?: string;
  from?: string;
  to?: string;
}

/** `YYYY-MM-DD` to local midnight plus `plusDays`; NaN when empty or malformed. */
function localDay(value: string | undefined, plusDays = 0): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '');
  return m
    ? new Date(+m[1], +m[2] - 1, +m[3] + plusDays).getTime()
    : Number.NaN;
}

export function filterEntries(
  entries: readonly HistoryEntry[],
  { gameSlug, from, to }: HistoryFilter,
): HistoryEntry[] {
  const start = localDay(from);
  // End of the local day = start of the next one, exclusive.
  const end = localDay(to, 1);
  return entries.filter(
    (e) =>
      (!gameSlug || e.gameSlug === gameSlug) &&
      (Number.isNaN(start) || e.timestamp >= start) &&
      (Number.isNaN(end) || e.timestamp < end),
  );
}
