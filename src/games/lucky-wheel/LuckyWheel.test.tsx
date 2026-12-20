import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatBalance } from '../../lib/formatBalance.ts';
import { useWallet } from '../../wallet/walletStore.ts';
import { LuckyWheel, type LuckyWheelProps } from './LuckyWheel.tsx';
import {
  CRATE_PICK_TIMEOUT_MS,
  drawBonusOutcome,
  type CrateHuntOutcome,
  type DoubleOrSplitOutcome,
  type DropZoneOutcome,
} from './bonusRounds.ts';
import {
  createRng,
  drawRound,
  isBonusType,
  settleBets,
  type RoundOutcome,
} from './math.ts';
import { segmentAtRotation } from './wheelGeometry.ts';
import {
  CRATE_REVEAL_MS,
  CRATE_REVEAL_REDUCED_MS,
  DROP_ZONE_DROP_MS,
} from './BonusStage.tsx';

const durationsMs = {
  betting: 1000,
  closed: 100,
  topMultiplier: 100,
  spinning: 100,
  bonus: 100,
  result: 100,
};
const ROUND_MS = 1400;

function findSeed(predicate: (outcome: RoundOutcome) => boolean): number {
  for (let seed = 1; seed < 100_000; seed++) {
    if (predicate(drawRound(createRng(seed)))) return seed;
  }
  throw new Error('no seed found');
}

function findBonusSeed<T extends RoundOutcome>(
  predicate: (
    outcome: T,
    bonus: DoubleOrSplitOutcome | CrateHuntOutcome | DropZoneOutcome,
  ) => boolean,
): number {
  for (let seed = 1; seed < 200_000; seed++) {
    const rng = createRng(seed);
    const outcome = drawRound(rng);
    if (!isBonusType(outcome.winningType)) continue;
    const bonus = drawBonusOutcome(outcome.winningType, rng);
    if (predicate(outcome as T, bonus)) return seed;
  }
  throw new Error('no bonus seed found');
}

const originalMatchMedia = window.matchMedia;

function mockReducedMotion() {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query === '(prefers-reduced-motion: reduce)',
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
}

function seeded(seed: number): () => () => number {
  return () => createRng(seed);
}

function renderWheel(props: LuckyWheelProps = {}) {
  const ui = (p: LuckyWheelProps) => (
    <MemoryRouter>
      <LuckyWheel durationsMs={durationsMs} {...p} />
    </MemoryRouter>
  );
  const result = render(ui(props));
  return { ...result, rerenderSame: () => result.rerender(ui(props)) };
}

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function pickChip(value: number) {
  fireEvent.click(screen.getByRole('radio', { name: String(value) }));
}

function spot(type: string) {
  return screen.getByRole('button', { name: new RegExp(`^Bet on ${type},`) });
}

/** toHaveTextContent collapses the NBSP in formatted amounts to a space. */
function money(amount: number) {
  return formatBalance(amount, 'PLN').replace(/\s/g, ' ');
}

function balance() {
  return useWallet.getState().balance;
}

function announcer() {
  return screen.getByTestId('wheel-announcer');
}

function historyItems() {
  return within(
    screen.getByRole('list', { name: 'Last results' }),
  ).queryAllByRole('listitem');
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  window.matchMedia = originalMatchMedia;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('LuckyWheel', () => {
  it('takes the board total from the Balance once, when betting closes', () => {
    renderWheel({
      createRoundRng: seeded(
        findSeed((o) => o.winningType === 'doubleOrSplit'),
      ),
    });
    pickChip(10);
    fireEvent.click(spot('5'));
    fireEvent.click(spot('5'));
    fireEvent.click(spot('1'));
    expect(spot('5')).toHaveAccessibleName(
      `Bet on 5, pays 5 to 1, current bet ${formatBalance(20, 'PLN')}`,
    );
    expect(balance()).toBe(1000);

    advance(999);
    expect(balance()).toBe(1000);
    advance(1);
    expect(balance()).toBe(970);
    advance(400);
    expect(balance()).toBe(970);
  });

  it('withdraws the latest board after a re-render (no stale closure)', () => {
    const { rerenderSame } = renderWheel({
      createRoundRng: seeded(
        findSeed((o) => o.winningType === 'doubleOrSplit'),
      ),
    });
    fireEvent.click(spot('2'));
    rerenderSame();
    pickChip(25);
    fireEvent.click(spot('2'));
    advance(1000);
    expect(balance()).toBe(970);
    expect(announcer()).toHaveTextContent('Betting closed');
    advance(400);
    expect(announcer()).toHaveTextContent(`You lost ${money(30)}.`);
  });

  it('credits a partial win on a multi-type Bet', () => {
    const seed = findSeed(
      (o) => o.winningType === '1' && o.topMultiplier.type !== '1',
    );
    renderWheel({ createRoundRng: seeded(seed) });
    pickChip(10);
    fireEvent.click(spot('1'));
    fireEvent.click(spot('2'));
    advance(1000);
    expect(balance()).toBe(980);
    advance(299);
    expect(balance()).toBe(980);
    advance(1);
    expect(balance()).toBe(1000);
    expect(announcer()).toHaveTextContent('Wheel stopped on 1.');
    expect(announcer()).toHaveTextContent(`You won ${money(20)}.`);
  });

  it('shows a bonus result with a matching Top Multiplier and spectator history', () => {
    const seed = findBonusSeed(
      (o) =>
        o.winningType === 'doubleOrSplit' &&
        o.topMultiplier.type === 'doubleOrSplit',
    );
    const rng = createRng(seed);
    const outcome = drawRound(rng);
    const bonus = drawBonusOutcome('doubleOrSplit', rng);
    const expectedMult =
      bonus.baseMultiplier * outcome.topMultiplier.multiplier;
    renderWheel({ createRoundRng: seeded(seed) });
    advance(ROUND_MS);
    const items = historyItems();
    expect(items).toHaveLength(1);
    expect(items[0]).toHaveTextContent(
      `Double or Split ×${expectedMult} (Top ×${outcome.topMultiplier.multiplier})`,
    );
    expect(announcer()).toHaveTextContent(
      `Wheel stopped on Double or Split ×${expectedMult} (Top ×${outcome.topMultiplier.multiplier}). No bets this round.`,
    );
    expect(balance()).toBe(1000);
  });

  it('credits the settled return, highlights the winning wedge and stops the wheel on it', () => {
    const seed = findSeed((o) => o.winningType === '5');
    const outcome = drawRound(createRng(seed));
    const bets = { '1': 5, '2': 5, '5': 5, '10': 5 };
    const expected = settleBets(bets, outcome).totalReturn;
    const { container } = renderWheel({ createRoundRng: seeded(seed) });
    for (const t of ['1', '2', '5', '10']) fireEvent.click(spot(t));
    advance(1000);
    expect(balance()).toBe(980);
    advance(300);
    expect(balance()).toBe(980 + expected);

    const winning = container.querySelectorAll('[data-winning="true"]');
    expect(winning).toHaveLength(1);
    expect(Number(winning[0].getAttribute('data-index'))).toBe(
      outcome.winningIndex,
    );
    const rotor = container.querySelector<SVGGElement>('.wheel__rotor')!;
    const deg = Number(
      /rotate\((-?[\d.]+)deg\)/.exec(rotor.style.transform)![1],
    );
    expect(segmentAtRotation(deg)).toBe(outcome.winningIndex);
    expect(rotor.style.transition).toContain('transform');
  });

  it('supports Undo, Clear and Repeat, and disables controls outside betting', () => {
    renderWheel({
      createRoundRng: seeded(
        findSeed((o) => o.winningType === 'doubleOrSplit'),
      ),
    });
    const undo = screen.getByRole('button', { name: 'Undo' });
    const clear = screen.getByRole('button', { name: 'Clear' });
    const repeat = screen.getByRole('button', { name: 'Repeat' });
    expect(repeat).toBeDisabled();

    pickChip(10);
    fireEvent.click(spot('5'));
    fireEvent.click(spot('5'));
    fireEvent.click(spot('1'));
    fireEvent.click(undo);
    expect(spot('1')).toHaveAccessibleName(/current bet 0,00/);
    expect(spot('5')).toHaveAccessibleName(/current bet 20,00/);
    fireEvent.click(clear);
    expect(spot('5')).toHaveAccessibleName(/current bet 0,00/);
    fireEvent.click(spot('10'));

    advance(1000);
    for (const control of [
      undo,
      clear,
      repeat,
      spot('10'),
      ...screen.getAllByRole('radio'),
    ]) {
      expect(control).toBeDisabled();
    }
    advance(500);
    expect(spot('10')).toBeEnabled();
    expect(spot('10')).toHaveAccessibleName(/current bet 0,00/);
    fireEvent.click(repeat);
    expect(spot('10')).toHaveAccessibleName(/current bet 10,00/);
  });

  it('runs a spectator Round without touching the Balance', () => {
    const seed = findSeed((o) => o.winningType === '1');
    renderWheel({ createRoundRng: seeded(seed) });
    expect(announcer()).toHaveTextContent('Betting open');
    advance(1000);
    expect(announcer()).toHaveTextContent('Betting closed');
    advance(100);
    expect(announcer()).toHaveTextContent('Top Multiplier:');
    advance(200);
    expect(announcer()).toHaveTextContent('No bets this round.');
    expect(balance()).toBe(1000);
    advance(100);
    expect(announcer()).toHaveTextContent('Betting open');
  });

  it('jumps the wheel with no transition under reduced motion', () => {
    mockReducedMotion();
    const seed = findSeed((o) => o.winningType === '2');
    const { container } = renderWheel({ createRoundRng: seeded(seed) });
    fireEvent.click(spot('2'));
    advance(1200);
    const rotor = container.querySelector<SVGGElement>('.wheel__rotor')!;
    expect(rotor.style.transition).toBe('');
    expect(container.querySelectorAll('[data-winning="true"]')).toHaveLength(1);
    expect(balance()).toBe(995);
    expect(announcer()).not.toHaveTextContent('Wheel stopped');
    advance(100);
    expect(balance()).toBeGreaterThan(995);
    expect(announcer()).toHaveTextContent('Wheel stopped on 2');
  });

  it('settles a pending win on unmount during spinning, once', () => {
    const seed = findSeed((o) => o.winningType === '1');
    const expected = settleBets(
      { '1': 5 },
      drawRound(createRng(seed)),
    ).totalReturn;
    const { unmount } = renderWheel({ createRoundRng: seeded(seed) });
    fireEvent.click(spot('1'));
    advance(1250);
    expect(balance()).toBe(995);
    unmount();
    expect(balance()).toBe(995 + expected);
    advance(10_000);
    expect(balance()).toBe(995 + expected);
  });

  it('drops un-withdrawn Bets on unmount during betting', () => {
    const { unmount } = renderWheel();
    fireEvent.click(spot('1'));
    unmount();
    advance(10_000);
    expect(balance()).toBe(1000);
  });

  it('keeps at most 20 history entries, newest first', () => {
    let round = 0;
    const seeds = [
      findSeed((o) => o.winningType === '10'),
      findSeed((o) => o.winningType === '1'),
    ];
    renderWheel({
      createRoundRng: () => createRng(seeds[round++ === 0 ? 0 : 1]),
    });
    advance(ROUND_MS * 21);
    const items = historyItems();
    expect(items).toHaveLength(20);
    expect(items[0]).toHaveTextContent(/^1/);
    expect(items.every((li) => !li.textContent!.startsWith('10'))).toBe(true);
    advance(ROUND_MS - 300);
    expect(historyItems()).toHaveLength(20);
  });

  it('credits stacked payout for Double or Split bet and supports Repeat', () => {
    const seed = findBonusSeed(
      (o) =>
        o.winningType === 'doubleOrSplit' &&
        o.topMultiplier.type === 'doubleOrSplit',
    );
    const rng = createRng(seed);
    const outcome = drawRound(rng);
    const bonus = drawBonusOutcome('doubleOrSplit', rng);
    const expected = settleBets(
      { doubleOrSplit: 10 },
      outcome,
      bonus.baseMultiplier,
    ).totalReturn;

    renderWheel({ createRoundRng: seeded(seed) });
    pickChip(10);
    fireEvent.click(spot('Double or Split'));
    advance(1000);
    expect(balance()).toBe(990);
    advance(400);
    expect(balance()).toBe(990 + expected);
    advance(100);
    fireEvent.click(screen.getByRole('button', { name: 'Repeat' }));
    expect(spot('Double or Split')).toHaveAccessibleName(/current bet 10,00/);
  });

  it('reveals Crate Hunt immediately as spectator with Auto-picked label', () => {
    const seed = findBonusSeed((o) => o.winningType === 'crateHunt');
    renderWheel({ createRoundRng: seeded(seed) });
    advance(1300);
    expect(screen.getByText('Spectating')).toBeInTheDocument();
    expect(screen.getByText('Auto-picked')).toBeInTheDocument();
    expect(balance()).toBe(1000);
    advance(CRATE_REVEAL_MS);
    expect(balance()).toBe(1000);
  });

  it('lets an active Crate Hunt player pick early and reschedules to reveal', () => {
    const seed = findBonusSeed((o, b) => {
      if (o.winningType !== 'crateHunt') return false;
      const ch = b as CrateHuntOutcome;
      return ch.crates.some((v) => v !== ch.baseMultiplier);
    });
    const rng = createRng(seed);
    const outcome = drawRound(rng);
    const bonus = drawBonusOutcome('crateHunt', rng) as CrateHuntOutcome;
    const chosenIndex = bonus.crates.findIndex(
      (v) => v !== bonus.baseMultiplier,
    );
    const top =
      outcome.topMultiplier.type === 'crateHunt'
        ? outcome.topMultiplier.multiplier
        : 1;
    const expectedMult = bonus.crates[chosenIndex] * top;
    const expected = settleBets(
      { crateHunt: 5 },
      outcome,
      bonus.crates[chosenIndex],
    ).totalReturn;

    renderWheel({ createRoundRng: seeded(seed) });
    fireEvent.click(spot('Crate Hunt'));
    advance(1300);
    expect(balance()).toBe(995);
    const crateBtn = screen.getByRole('button', {
      name: `Crate ${chosenIndex + 1}`,
    });
    expect(crateBtn).toBeEnabled();
    fireEvent.click(crateBtn);
    expect(screen.getByText('Your pick')).toBeInTheDocument();
    expect(balance()).toBe(995);
    advance(CRATE_REVEAL_MS - 1);
    expect(balance()).toBe(995);
    advance(1);
    expect(balance()).toBe(995 + expected);
    expect(historyItems()[0]).toHaveTextContent(`Crate Hunt ×${expectedMult}`);
    expect(announcer()).toHaveTextContent(
      `Wheel stopped on Crate Hunt ×${expectedMult}`,
    );
  });

  it('auto-picks Crate Hunt on 10s timeout', () => {
    const seed = findBonusSeed((o) => o.winningType === 'crateHunt');
    const rng = createRng(seed);
    const outcome = drawRound(rng);
    const bonus = drawBonusOutcome('crateHunt', rng) as CrateHuntOutcome;
    const expected = settleBets(
      { crateHunt: 5 },
      outcome,
      bonus.baseMultiplier,
    ).totalReturn;

    renderWheel({ createRoundRng: seeded(seed) });
    fireEvent.click(spot('Crate Hunt'));
    advance(1300 + CRATE_PICK_TIMEOUT_MS);
    expect(screen.getByText('Auto-picked')).toBeInTheDocument();
    advance(CRATE_REVEAL_MS);
    expect(balance()).toBe(995 + expected);
  });

  it('announces DOUBLE and credits doubled multiplier for Drop Zone without spoiling early', () => {
    const seed = findBonusSeed(
      (o, b) =>
        o.winningType === 'dropZone' &&
        (b as DropZoneOutcome).drops[0]?.landed === 'DOUBLE',
    );
    const rng = createRng(seed);
    const outcome = drawRound(rng);
    const bonus = drawBonusOutcome('dropZone', rng) as DropZoneOutcome;
    const expected = settleBets(
      { dropZone: 5 },
      outcome,
      bonus.baseMultiplier,
    ).totalReturn;

    renderWheel({ createRoundRng: seeded(seed) });
    fireEvent.click(spot('Drop Zone'));
    advance(1300);
    expect(announcer()).toHaveTextContent('Bonus round: Drop Zone!');
    expect(screen.queryByText(/Drop path:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Bonus multiplier:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Base ×/)).not.toBeInTheDocument();

    advance(DROP_ZONE_DROP_MS);
    expect(announcer()).toHaveTextContent(/DOUBLE! All slots doubled/);
    expect(screen.getByText(/Drop 2/)).toBeInTheDocument();

    advance(DROP_ZONE_DROP_MS * (bonus.drops.length - 1));
    expect(screen.getByText(/Drop path:/)).toBeInTheDocument();
    expect(balance()).toBe(995 + expected);
  });

  it('does not spoil Double or Split result while the coin is flipping', () => {
    const seed = findBonusSeed((o) => o.winningType === 'doubleOrSplit');
    renderWheel({
      durationsMs: { ...durationsMs, bonus: 4500 },
      createRoundRng: seeded(seed),
    });
    fireEvent.click(spot('Double or Split'));
    advance(1300);
    expect(announcer()).toHaveTextContent(/^Bonus round: Double or Split!$/);
    expect(screen.getByText('Flipping coin...')).toBeInTheDocument();
    expect(screen.queryByText('Winner')).not.toBeInTheDocument();
    expect(screen.queryByText(/wins \(Red ×/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Bonus multiplier:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Base ×/)).not.toBeInTheDocument();

    advance(2200);
    expect(screen.getByText('Winner')).toBeInTheDocument();
    expect(screen.getByText(/wins \(Red ×/)).toBeInTheDocument();
    expect(announcer()).toHaveTextContent(/Double or Split! (Red|Blue) wins ×/);
    advance(2300);
    expect(balance()).toBeGreaterThan(995);
  });

  it('preserves 10s Crate Hunt pick window under reduced motion with instant reveal', () => {
    mockReducedMotion();
    const seed = findBonusSeed((o) => o.winningType === 'crateHunt');
    const rng = createRng(seed);
    const outcome = drawRound(rng);
    const bonus = drawBonusOutcome('crateHunt', rng) as CrateHuntOutcome;
    const expected = settleBets(
      { crateHunt: 5 },
      outcome,
      bonus.crates[0],
    ).totalReturn;

    renderWheel({ createRoundRng: seeded(seed) });
    fireEvent.click(spot('Crate Hunt'));
    advance(1300);
    const crate1 = screen.getByRole('button', { name: 'Crate 1' });
    expect(crate1).toBeEnabled();
    fireEvent.click(crate1);
    expect(screen.getByText('Your pick')).toBeInTheDocument();
    advance(CRATE_REVEAL_REDUCED_MS);
    expect(balance()).toBe(995 + expected);
  });
});
