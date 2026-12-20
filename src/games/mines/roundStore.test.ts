import { describe, expect, it } from 'vitest';
import type { Round } from './math.ts';
import { useMinesRound } from './roundStore.ts';

const KEY = 'lejuhas-mines-round';
const round: Round = {
  bet: 10,
  mines: 2,
  minePositions: [3, 7],
  revealed: [0],
};

function seedStorage(value: string) {
  localStorage.setItem(KEY, value);
}

async function rehydrateFrom(state: unknown) {
  seedStorage(JSON.stringify({ state, version: 1 }));
  await useMinesRound.persist.rehydrate();
}

describe('useMinesRound', () => {
  it('starts, reveals and clears', () => {
    useMinesRound.getState().start(round);
    expect(useMinesRound.getState().reveal(4)).toBe('gem');
    expect(useMinesRound.getState().round?.revealed).toEqual([0, 4]);
    expect(useMinesRound.getState().reveal(3)).toBe('mine');
    useMinesRound.getState().clear();
    expect(useMinesRound.getState().round).toBeNull();
  });

  it('ignores a missing Round, bad index and revealed Tile', () => {
    expect(useMinesRound.getState().reveal(1)).toBe('ignored');
    useMinesRound.getState().start(round);
    expect(useMinesRound.getState().reveal(0)).toBe('ignored');
    expect(useMinesRound.getState().reveal(25)).toBe('ignored');
    expect(useMinesRound.getState().reveal(-1)).toBe('ignored');
    expect(useMinesRound.getState().reveal(1.5)).toBe('ignored');
    expect(useMinesRound.getState().round?.revealed).toEqual([0]);
  });

  it('round trips through localStorage', async () => {
    useMinesRound.getState().start(round);
    const raw = localStorage.getItem(KEY)!;
    useMinesRound.setState({ round: null });
    seedStorage(raw);
    await useMinesRound.persist.rehydrate();
    expect(useMinesRound.getState().round).toEqual(round);
  });

  it('resets to null on corrupt JSON', async () => {
    useMinesRound.getState().start(round);
    seedStorage('{nope');
    await useMinesRound.persist.rehydrate();
    expect(useMinesRound.getState().round).toBeNull();
  });

  it.each([
    ['duplicate mines', { ...round, minePositions: [3, 3] }],
    ['revealed mine', { ...round, revealed: [3] }],
    ['wrong shape', { bet: '10' }],
    ['null round shape', 'x'],
    ['zero bet', { ...round, bet: 0 }],
    ['fractional bet', { ...round, bet: 1.5 }],
    ['mines out of range', { ...round, mines: 25, minePositions: [] }],
    ['mine count mismatch', { ...round, mines: 3 }],
    ['out of grid mine', { ...round, minePositions: [3, 25] }],
    ['duplicate revealed', { ...round, revealed: [0, 0] }],
    [
      'all gems revealed',
      {
        bet: 1,
        mines: 24,
        minePositions: Array.from({ length: 24 }, (_, i) => i + 1),
        revealed: [0],
      },
    ],
  ])('resets to null on %s', async (_name, bad) => {
    useMinesRound.getState().start(round);
    await rehydrateFrom({ round: bad });
    expect(useMinesRound.getState().round).toBeNull();
  });
});
