import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  HISTORY_CAP,
  recordRound,
  useHistory,
  type HistoryEntry,
} from './historyStore.ts';

const KEY = 'lejuhas-history';

function make(i = 0): HistoryEntry {
  return {
    id: `id-${i}`,
    gameSlug: 'slot-machine',
    timestamp: 1_700_000_000_000 + i,
    bet: 10,
    payout: 20,
    summary: 'Win: Middle row',
  };
}

function store(entries: unknown) {
  return JSON.stringify({ state: { entries }, version: 1 });
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  useHistory.setState({ entries: [] });
});

describe('useHistory', () => {
  it('starts empty on a first visit and writes nothing', async () => {
    localStorage.clear();
    vi.resetModules();
    const fresh = await import('./historyStore.ts');
    expect(fresh.useHistory.getState().entries).toEqual([]);
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('replaces unparseable JSON with an empty log on first load', async () => {
    localStorage.setItem(KEY, '{bad');
    vi.resetModules();
    const fresh = await import('./historyStore.ts');
    await Promise.resolve();
    expect(fresh.useHistory.getState().entries).toEqual([]);
  });

  it('rehydrates a valid payload', async () => {
    localStorage.setItem(KEY, store([make(1), make(2)]));
    await useHistory.persist.rehydrate();
    expect(useHistory.getState().entries).toEqual([make(1), make(2)]);
  });

  const bad: Array<[string, string]> = [
    ['null state', JSON.stringify({ state: null, version: 1 })],
    ['non-array entries', store('x')],
    ['one bad entry', store([make(1), { ...make(2), bet: -1 }])],
    ['fractional payout', store([{ ...make(1), payout: 1.5 }])],
    ['non-finite timestamp', store([{ ...make(1), timestamp: 'now' }])],
    ['missing summary', store([{ ...make(1), summary: undefined }])],
  ];
  it.each(bad)('gives an empty log on %s', async (_, raw) => {
    useHistory.setState({ entries: [make(9)] });
    localStorage.setItem(KEY, raw);
    await useHistory.persist.rehydrate();
    expect(useHistory.getState().entries).toEqual([]);
  });

  it('keeps the newest 5000 of a longer valid payload', async () => {
    const all = Array.from({ length: HISTORY_CAP + 1 }, (_, i) => make(i));
    localStorage.setItem(KEY, store(all));
    await useHistory.persist.rehydrate();
    const { entries } = useHistory.getState();
    expect(entries).toHaveLength(HISTORY_CAP);
    expect(entries[0].id).toBe('id-1');
  });

  it('append drops the oldest past the cap', () => {
    useHistory.setState({
      entries: Array.from({ length: HISTORY_CAP }, (_, i) => make(i)),
    });
    useHistory.getState().append(make(HISTORY_CAP));
    const { entries } = useHistory.getState();
    expect(entries).toHaveLength(HISTORY_CAP);
    expect(entries[0].id).toBe('id-1');
    expect(entries.at(-1)!.id).toBe(`id-${HISTORY_CAP}`);
  });

  it('clear empties the log and storage', () => {
    recordRound({ gameSlug: 'g', bet: 1, payout: 0, summary: 's' });
    useHistory.getState().clear();
    expect(useHistory.getState().entries).toEqual([]);
    expect(JSON.parse(localStorage.getItem(KEY)!).state.entries).toEqual([]);
  });
});

describe('recordRound', () => {
  it('fills id and timestamp and persists', () => {
    const before = Date.now();
    recordRound({ gameSlug: 'g', bet: 5, payout: 0, summary: 'No win' });
    const [e] = useHistory.getState().entries;
    expect(e).toMatchObject({
      gameSlug: 'g',
      bet: 5,
      payout: 0,
      summary: 'No win',
    });
    expect(e.id).not.toBe('');
    expect(e.timestamp).toBeGreaterThanOrEqual(before);
    expect(JSON.parse(localStorage.getItem(KEY)!).state.entries).toEqual([e]);
  });

  it.each([
    [-1, 0],
    [1.5, 0],
    [0, -1],
    [0, Number.NaN],
  ])('ignores bet %s payout %s', (bet, payout) => {
    recordRound({ gameSlug: 'g', bet, payout, summary: 's' });
    expect(useHistory.getState().entries).toEqual([]);
  });

  it('allows bet 0', () => {
    recordRound({ gameSlug: 'g', bet: 0, payout: 5, summary: 's' });
    expect(useHistory.getState().entries).toHaveLength(1);
  });

  it('falls back to a unique id without crypto.randomUUID', () => {
    vi.stubGlobal('crypto', {});
    recordRound({ gameSlug: 'g', bet: 1, payout: 0, summary: 's' });
    recordRound({ gameSlug: 'g', bet: 1, payout: 0, summary: 's' });
    const [a, b] = useHistory.getState().entries;
    expect(a.id).toBeTruthy();
    expect(a.id).not.toBe(b.id);
  });

  it('swallows storage errors', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    expect(() =>
      recordRound({ gameSlug: 'g', bet: 1, payout: 0, summary: 's' }),
    ).not.toThrow();
  });
});
