import { describe, expect, it } from 'vitest';
import { formatNet } from '../lib/formatBalance.ts';
import { filterEntries, statsByGame, summarize } from './historyStats.ts';
import type { HistoryEntry } from './historyStore.ts';

function entry(over: Partial<HistoryEntry> = {}): HistoryEntry {
  return {
    id: String(Math.random()),
    gameSlug: 'slot-machine',
    timestamp: new Date(2026, 0, 10, 12).getTime(),
    bet: 10,
    payout: 0,
    summary: 'No win',
    ...over,
  };
}

describe('summarize', () => {
  it('is all zeros for an empty log', () => {
    expect(summarize([])).toEqual({
      rounds: 0,
      wagered: 0,
      won: 0,
      net: 0,
      biggestWin: 0,
    });
  });

  it('totals mixed wins and losses', () => {
    const s = summarize([
      entry({ bet: 10, payout: 0 }),
      entry({ bet: 10, payout: 50 }),
      entry({ bet: 5, payout: 5 }),
      entry({ bet: 10, payout: 20 }),
    ]);
    expect(s).toEqual({
      rounds: 4,
      wagered: 35,
      won: 75,
      net: 40,
      biggestWin: 40,
    });
  });

  it('has a biggest win of 0 when nothing was profitable', () => {
    const s = summarize([
      entry({ bet: 10, payout: 0 }),
      entry({ bet: 5, payout: 5 }),
    ]);
    expect(s.biggestWin).toBe(0);
    expect(s.net).toBe(-10);
  });
});

describe('statsByGame', () => {
  it('groups rounds and net by slug', () => {
    const m = statsByGame([
      entry({ gameSlug: 'a', bet: 10, payout: 30 }),
      entry({ gameSlug: 'a', bet: 10, payout: 0 }),
      entry({ gameSlug: 'b', bet: 5, payout: 0 }),
    ]);
    expect(m.get('a')).toEqual({ rounds: 2, net: 10 });
    expect(m.get('b')).toEqual({ rounds: 1, net: -5 });
    expect(m.get('c')).toBeUndefined();
  });
});

describe('filterEntries', () => {
  const day = (d: number, h = 12, m = 0) =>
    new Date(2026, 0, d, h, m).getTime();
  const entries = [
    entry({ id: 'a', gameSlug: 'x', timestamp: day(10, 0, 0) }),
    entry({ id: 'b', gameSlug: 'y', timestamp: day(10, 23, 59) }),
    entry({ id: 'c', gameSlug: 'x', timestamp: day(11) }),
    entry({ id: 'd', gameSlug: 'x', timestamp: day(12) }),
  ];
  const ids = (r: HistoryEntry[]) => r.map((e) => e.id);

  it('returns everything without filters', () => {
    expect(ids(filterEntries(entries, {}))).toEqual(['a', 'b', 'c', 'd']);
    expect(
      ids(filterEntries(entries, { gameSlug: '', from: '', to: '' })),
    ).toEqual(['a', 'b', 'c', 'd']);
  });

  it('filters by game', () => {
    expect(ids(filterEntries(entries, { gameSlug: 'y' }))).toEqual(['b']);
  });

  it('includes both edge days', () => {
    expect(
      ids(filterEntries(entries, { from: '2026-01-10', to: '2026-01-10' })),
    ).toEqual(['a', 'b']);
    expect(ids(filterEntries(entries, { from: '2026-01-11' }))).toEqual([
      'c',
      'd',
    ]);
    expect(ids(filterEntries(entries, { to: '2026-01-11' }))).toEqual([
      'a',
      'b',
      'c',
    ]);
  });

  it('returns no rows for an inverted range', () => {
    expect(
      filterEntries(entries, { from: '2026-01-12', to: '2026-01-10' }),
    ).toEqual([]);
  });
});

describe('formatNet', () => {
  it('signs positive nets only', () => {
    expect(formatNet(50, 'USD')).toBe('+$50.00');
    expect(formatNet(0, 'USD')).toBe('$0.00');
    expect(formatNet(-50, 'USD')).toMatch(/^-\$50\.00$/);
  });
});
