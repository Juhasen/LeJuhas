import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAudio } from '../../audio/audioStore.ts';
import { formatBalance } from '../../lib/formatBalance.ts';
import type { createAssetsMock } from '../../test/mockPixi.tsx';
import { useWallet } from '../../wallet/walletStore.ts';

interface MockHowlInstance {
  options: { src: string[]; volume?: number };
  play: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
  unload: ReturnType<typeof vi.fn>;
}

const { mockAssetsRef, howlInstances, mockMute, mockResume } = vi.hoisted(
  () => ({
    mockAssetsRef: {
      current: null as ReturnType<typeof createAssetsMock> | null,
    },
    howlInstances: [] as MockHowlInstance[],
    mockMute: vi.fn(),
    mockResume: vi.fn(() => Promise.resolve()),
  }),
);

vi.mock('@pixi/react', async () => {
  const { createPixiReactMock } = await import('../../test/mockPixi.tsx');
  return createPixiReactMock();
});

vi.mock('pixi.js', async () => {
  const { createAssetsMock: make } = await import('../../test/mockPixi.tsx');
  const mock = make();
  mockAssetsRef.current = mock;
  return {
    Assets: mock.Assets,
    Container: class {},
    Graphics: class {},
    Sprite: class {},
    Text: class {},
    Texture: { EMPTY: {} },
  };
});

vi.mock('howler', () => {
  class MockHowl {
    options: { src: string[]; volume?: number };
    play = vi.fn();
    stop = vi.fn();
    unload = vi.fn();

    constructor(options: { src: string[]; volume?: number }) {
      this.options = options;
      howlInstances.push(this);
    }
  }

  return {
    Howl: MockHowl,
    Howler: {
      mute: mockMute,
      ctx: { resume: mockResume },
    },
  };
});

import { resetSoundManagerForTests } from '../../audio/soundManager.ts';
import { routes } from '../../router.tsx';
import { GoldVault, type GoldVaultProps } from './GoldVault.tsx';
import {
  REDUCED_MOTION_SPIN_MS,
  REEL_DURATIONS_MS,
  RESPIN_DURATION_MS,
} from './reelAnimation.ts';

function getMockAssets() {
  if (!mockAssetsRef.current)
    throw new Error('getMockAssets() not initialized');
  return mockAssetsRef.current;
}

async function resolveStageAssets() {
  const pending = getMockAssets().pending;
  const last = pending[pending.length - 1];
  if (last) {
    await act(async () => {
      last.resolve();
    });
  }
}

function getSoundByFile(nameFragment: string): MockHowlInstance {
  const found = howlInstances.find((h) =>
    h.options.src.some((s) => s.includes(nameFragment)),
  );
  if (!found) {
    throw new Error(`No Howl instance matching "${nameFragment}"`);
  }
  return found;
}

function enableAudioWithGesture() {
  useAudio.getState().setMuted(false);
  window.dispatchEvent(new Event('pointerdown'));
}

async function renderGoldVaultReady(props: GoldVaultProps = {}) {
  const result = render(
    <MemoryRouter>
      <GoldVault {...props} />
    </MemoryRouter>,
  );
  await resolveStageAssets();
  return result;
}

// Total cell weight = 120:
// j:[0,18), q:[18,35), k:[35,51), a:[51,66), cash:[66,79), key:[79,90), bag:[90,99), diamond:[99,105), coin:[105,120)
const SYM_ROLL = {
  j: 0 / 120,
  q: 18 / 120,
  k: 35 / 120,
  a: 51 / 120,
  cash: 66 / 120,
  key: 79 / 120,
  bag: 90 / 120,
  diamond: 99 / 120,
  coin: 110 / 120,
} as const;

// Coin value weights (total 1000): 1x [0,300), 2x [300,560), ..., mini 20x [977,992), minor 50x [992,998), major 250x [998,1000)
const COIN_ROLL = {
  cash1: 0 / 1000,
  cash2: 300 / 1000,
  mini: 980 / 1000,
  minor: 995 / 1000,
  major: 999 / 1000,
} as const;

function sequenceRng(values: readonly number[], fallback = 0.5): () => number {
  let i = 0;
  return () => (i < values.length ? values[i++] : fallback);
}

/** 5x3 grid with zero winning paylines and zero coins. */
function createLosingRng(): () => number {
  return sequenceRng(
    [
      SYM_ROLL.j,
      SYM_ROLL.q,
      SYM_ROLL.k,
      SYM_ROLL.a,
      SYM_ROLL.cash,
      SYM_ROLL.key,
      SYM_ROLL.bag,
      SYM_ROLL.diamond,
      SYM_ROLL.j,
      SYM_ROLL.q,
      SYM_ROLL.k,
      SYM_ROLL.a,
      SYM_ROLL.cash,
      SYM_ROLL.key,
      SYM_ROLL.bag,
    ],
    SYM_ROLL.j,
  );
}

/** 3x Diamond on top row only (cols 0..2), rest distinct non-matching symbols. */
function createThreeDiamondTopWinRng(): () => number {
  return sequenceRng(
    [
      SYM_ROLL.diamond,
      SYM_ROLL.diamond,
      SYM_ROLL.diamond,
      SYM_ROLL.q,
      SYM_ROLL.k,
      SYM_ROLL.a,
      SYM_ROLL.cash,
      SYM_ROLL.key,
      SYM_ROLL.bag,
      SYM_ROLL.j,
      SYM_ROLL.k,
      SYM_ROLL.j,
      SYM_ROLL.q,
      SYM_ROLL.a,
      SYM_ROLL.cash,
    ],
    SYM_ROLL.j,
  );
}

/** 1 Major Jackpot Coin on a non-triggering base spin (coinCount = 1 < 6) and no payline wins. */
function createNonTriggeringMajorCoinRng(): () => number {
  return sequenceRng(
    [
      SYM_ROLL.coin,
      COIN_ROLL.major,
      SYM_ROLL.q,
      SYM_ROLL.k,
      SYM_ROLL.a,
      SYM_ROLL.cash,
      SYM_ROLL.key,
      SYM_ROLL.bag,
      SYM_ROLL.diamond,
      SYM_ROLL.j,
      SYM_ROLL.q,
      SYM_ROLL.k,
      SYM_ROLL.a,
      SYM_ROLL.cash,
      SYM_ROLL.key,
      SYM_ROLL.bag,
    ],
    SYM_ROLL.j,
  );
}

/** 6 Coins (4x 1x cash + 1x Mini 20x + 1x Major 250x) and no base payline wins. */
function createMultiJackpotTriggerRng(): () => number {
  return sequenceRng(
    [
      SYM_ROLL.coin,
      COIN_ROLL.mini,
      SYM_ROLL.q,
      SYM_ROLL.coin,
      COIN_ROLL.major,
      SYM_ROLL.a,
      SYM_ROLL.coin,
      COIN_ROLL.cash1,
      SYM_ROLL.key,
      SYM_ROLL.coin,
      COIN_ROLL.cash1,
      SYM_ROLL.diamond,
      SYM_ROLL.coin,
      COIN_ROLL.cash1,
      SYM_ROLL.q,
      SYM_ROLL.k,
      SYM_ROLL.a,
      SYM_ROLL.coin,
      COIN_ROLL.cash1,
      SYM_ROLL.key,
      SYM_ROLL.bag,
    ],
    SYM_ROLL.j,
  );
}

/** 6 Coins (5x 1x cash + 1x Mini 20x = 25x bet) and no base payline wins. */
function createSixCoinBonusTriggerRng(): () => number {
  return sequenceRng(
    [
      SYM_ROLL.coin,
      COIN_ROLL.cash1,
      SYM_ROLL.q,
      SYM_ROLL.coin,
      COIN_ROLL.cash1,
      SYM_ROLL.a,
      SYM_ROLL.coin,
      COIN_ROLL.mini,
      SYM_ROLL.key,
      SYM_ROLL.coin,
      COIN_ROLL.cash1,
      SYM_ROLL.diamond,
      SYM_ROLL.coin,
      COIN_ROLL.cash1,
      SYM_ROLL.q,
      SYM_ROLL.k,
      SYM_ROLL.a,
      SYM_ROLL.coin,
      COIN_ROLL.cash1,
      SYM_ROLL.key,
      SYM_ROLL.bag,
    ],
    SYM_ROLL.j,
  );
}

/** All 15 cells are 1x cash Coins -> immediate 15/15 Grand award. */
function createFullFifteenCoinRng(): () => number {
  const vals: number[] = [];
  for (let i = 0; i < 15; i++) {
    vals.push(SYM_ROLL.coin, COIN_ROLL.cash1);
  }
  return sequenceRng(vals, SYM_ROLL.j);
}

/** 14 Coins (all 1x cash) + 1 regular symbol at [2,4]. */
function createFourteenCoinRng(): () => number {
  const vals: number[] = [];
  for (let i = 0; i < 14; i++) {
    vals.push(SYM_ROLL.coin, COIN_ROLL.cash1);
  }
  vals.push(SYM_ROLL.j);
  return sequenceRng(vals, SYM_ROLL.j);
}

const MAX_REEL_DURATION = Math.max(...REEL_DURATIONS_MS);

beforeEach(() => {
  useWallet.setState({ balance: 1000, currency: 'PLN' });
  getMockAssets().reset();
  howlInstances.length = 0;
  resetSoundManagerForTests();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  resetSoundManagerForTests();
});

describe('GoldVault', () => {
  it('shows PixiStage loading progress, handles error/retry, and disables Spin until assets are ready', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <GoldVault />
      </MemoryRouter>,
    );

    const stage = screen.getByRole('region', { name: 'Gold Vault reels' });
    expect(stage).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByText('Unlocking Gold Vault…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Spin' })).toBeDisabled();

    act(() => {
      getMockAssets().pending[0].progress(0.5);
    });
    expect(within(stage).getByText('50%')).toBeInTheDocument();

    await act(async () => {
      getMockAssets().pending[0].reject(new Error('network down'));
    });
    expect(within(stage).getByRole('alert')).toHaveTextContent(
      /Failed to load/i,
    );
    expect(screen.getByRole('button', { name: 'Spin' })).toBeDisabled();

    await user.click(within(stage).getByRole('button', { name: 'Retry' }));
    await act(async () => {
      getMockAssets().pending[1].resolve();
    });

    expect(stage).toHaveAttribute('aria-busy', 'false');
    expect(screen.getByTestId('pixi-application')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Spin' })).toBeEnabled();
  });

  it('renders Pixi reel stage, jackpot ladder in active currency, and updates jackpots on bet/currency change', async () => {
    const user = userEvent.setup();
    await renderGoldVaultReady();

    expect(
      screen.getByRole('region', { name: 'Gold Vault reels' }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('pixi-application')).toBeInTheDocument();

    const jackpots = screen.getByRole('region', { name: 'Fixed jackpots' });
    // Default bet = 10, currency = PLN
    expect(jackpots).toHaveTextContent('Grand');
    expect(jackpots).toHaveTextContent(
      formatBalance(10000, 'PLN').replace(/\s/g, ' '),
    );
    expect(jackpots).toHaveTextContent('Major');
    expect(jackpots).toHaveTextContent(
      formatBalance(2500, 'PLN').replace(/\s/g, ' '),
    );
    expect(jackpots).toHaveTextContent('Minor');
    expect(jackpots).toHaveTextContent(
      formatBalance(500, 'PLN').replace(/\s/g, ' '),
    );
    expect(jackpots).toHaveTextContent('Mini');
    expect(jackpots).toHaveTextContent(
      formatBalance(200, 'PLN').replace(/\s/g, ' '),
    );

    await user.click(screen.getByRole('radio', { name: '25' }));
    expect(jackpots).toHaveTextContent(
      formatBalance(25000, 'PLN').replace(/\s/g, ' '),
    );

    act(() => {
      useWallet.setState({ currency: 'USD' });
    });
    expect(jackpots).toHaveTextContent(
      formatBalance(25000, 'USD').replace(/\s/g, ' '),
    );
  });

  it('deducts bet, credits 3x payline win on settle, passes winning state to Pixi scene, and plays spinStart/paylineWin when unmuted', async () => {
    vi.useFakeTimers();
    const { container } = await renderGoldVaultReady({
      createSpinRng: createThreeDiamondTopWinRng,
    });
    enableAudioWithGesture();

    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    expect(useWallet.getState().balance).toBe(990);
    expect(screen.getByRole('button', { name: 'Spinning…' })).toBeDisabled();
    expect(getSoundByFile('spin-start').play).toHaveBeenCalledTimes(1);
    // Outcome must stay hidden in live region until the spin lands
    const status = screen.getAllByRole('status')[0];
    expect(status).toHaveTextContent('Spinning…');
    expect(status).not.toHaveTextContent(/Won/);

    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION);
    });

    // 3x Diamond = 10x * 10 = 100 -> 1000 - 10 + 100 = 1090
    expect(useWallet.getState().balance).toBe(1090);
    expect(getSoundByFile('payline-win').play).toHaveBeenCalledTimes(1);
    expect(status).toHaveTextContent(
      /Won .* on 1 payline! Winning paylines: Top row\./,
    );
    // Winning state reaches Pixi scene: 12 non-winning cells dimmed to 0.42, 3 winning cells at alpha 1
    expect(
      container.querySelectorAll('pixicontainer[alpha="0.42"]'),
    ).toHaveLength(12);
    expect(container.querySelectorAll('pixicontainer[alpha="1"]')).toHaveLength(
      3,
    );
  });

  it('runs the full Vault Bonus flow and triggers bonusTrigger, respinStart, coinLock, and jackpotReveal sounds', async () => {
    vi.useFakeTimers();
    const rngQueue: Array<() => number> = [
      createSixCoinBonusTriggerRng(),
      // Respin 1: miss all 9 empty cells
      () => 0.99,
      // Respin 2: hit first empty cell [0,1] with 2x cash, miss remaining 8
      sequenceRng([0.01, COIN_ROLL.cash2], 0.99),
      // Respins 3, 4, 5: miss all empty cells -> end bonus
      () => 0.99,
      () => 0.99,
      () => 0.99,
    ];
    let callIdx = 0;

    const { container } = await renderGoldVaultReady({
      createSpinRng: () => rngQueue[callIdx++] ?? (() => 0.99),
    });
    enableAudioWithGesture();

    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    expect(useWallet.getState().balance).toBe(990);

    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION);
    });

    // Entered Vault Bonus: distinct frame, HUD, Respin button, Bet locked, not yet credited
    expect(container.querySelector('.vault--bonus')).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: 'Vault Bonus reels' }),
    ).toBeInTheDocument();
    expect(getSoundByFile('bonus-trigger').play).toHaveBeenCalledTimes(1);
    expect(getSoundByFile('coin-lock').play).toHaveBeenCalledTimes(1);
    // Triggering spin included a Mini Jackpot Coin -> jackpotReveal fires once
    expect(getSoundByFile('jackpot-reveal').play).toHaveBeenCalledTimes(1);

    const hud = screen.getByRole('region', { name: 'Vault Bonus status' });
    expect(hud).toHaveTextContent(/Respins left: 3/i);
    expect(hud).toHaveTextContent(/Locked Coins: 6\/15/i);
    expect(useWallet.getState().balance).toBe(990);
    for (const radio of screen.getAllByRole('radio')) {
      expect(radio).toBeDisabled();
    }
    expect(
      screen.queryByRole('button', { name: 'Spin' }),
    ).not.toBeInTheDocument();

    // Respin 1 (miss) -> 2 respins left, no extra debit, no coinLock
    fireEvent.click(screen.getByRole('button', { name: 'Respin' }));
    expect(getSoundByFile('respin-start').play).toHaveBeenCalledTimes(1);
    expect(useWallet.getState().balance).toBe(990);
    act(() => {
      vi.advanceTimersByTime(RESPIN_DURATION_MS);
    });
    expect(hud).toHaveTextContent(/Respins left: 2/i);
    expect(hud).toHaveTextContent(/Locked Coins: 6\/15/i);
    expect(getSoundByFile('coin-lock').play).toHaveBeenCalledTimes(1);

    // Respin 2 (hit 2x coin) -> resets to 3 respins, 7/15 locked, coinLock fires
    fireEvent.click(screen.getByRole('button', { name: 'Respin' }));
    expect(getSoundByFile('respin-start').play).toHaveBeenCalledTimes(2);
    act(() => {
      vi.advanceTimersByTime(RESPIN_DURATION_MS);
    });
    expect(hud).toHaveTextContent(/Respins left: 3/i);
    expect(hud).toHaveTextContent(/Locked Coins: 7\/15/i);
    expect(getSoundByFile('coin-lock').play).toHaveBeenCalledTimes(2);

    // Respins 3, 4, 5 (misses) -> bonus ends
    for (let i = 0; i < 3; i++) {
      fireEvent.click(screen.getByRole('button', { name: 'Respin' }));
      act(() => {
        vi.advanceTimersByTime(RESPIN_DURATION_MS);
      });
    }

    // Total bonus payout = (5*1 + 20 + 2) * 10 = 270 -> 990 + 270 = 1260
    expect(useWallet.getState().balance).toBe(1260);
    expect(
      screen.queryByRole('button', { name: 'Respin' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Spin' }),
    ).not.toBeInTheDocument();

    const summary = screen.getByRole('region', {
      name: 'Vault Bonus summary',
    });
    expect(summary).toHaveTextContent('7/15');
    expect(summary).toHaveTextContent(
      formatBalance(270, 'PLN').replace(/\s/g, ' '),
    );
    expect(summary).not.toHaveTextContent(/Grand Jackpot/i);

    fireEvent.click(within(summary).getByRole('button', { name: 'Continue' }));
    expect(container.querySelector('.vault--bonus')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Spin' })).toBeEnabled();
    expect(screen.getAllByRole('status')[0]).toHaveTextContent(
      'Select a bet and press Spin.',
    );
    expect(useWallet.getState().balance).toBe(1260);
  });

  it('awards Grand jackpot immediately on a 15-Coin base spin trigger and credits once', async () => {
    vi.useFakeTimers();
    await renderGoldVaultReady({ createSpinRng: createFullFifteenCoinRng });
    enableAudioWithGesture();

    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    expect(useWallet.getState().balance).toBe(990);

    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION);
    });

    // 15 * 1x * 10 = 150 + Grand (1000 * 10 = 10000) = 10150 -> 990 + 10150 = 11140
    expect(useWallet.getState().balance).toBe(11140);
    expect(getSoundByFile('jackpot-reveal').play).toHaveBeenCalledTimes(1);
    expect(
      screen.queryByRole('button', { name: 'Respin' }),
    ).not.toBeInTheDocument();
    const summary = screen.getByRole('region', {
      name: 'Vault Bonus summary',
    });
    expect(summary).toHaveTextContent('15/15');
    expect(summary).toHaveTextContent(/Grand Jackpot/i);
    expect(summary).toHaveTextContent(
      formatBalance(10150, 'PLN').replace(/\s/g, ' '),
    );
  });

  it('awards Grand jackpot when a respin fills the 15th cell with a Major coin, using Grand precedence', async () => {
    vi.useFakeTimers();
    const rngQueue: Array<() => number> = [
      createFourteenCoinRng(),
      sequenceRng([0.01, COIN_ROLL.major], 0.99),
    ];
    let idx = 0;

    const { container } = await renderGoldVaultReady({
      createSpinRng: () => rngQueue[idx++] ?? (() => 0.99),
    });
    enableAudioWithGesture();

    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION);
    });
    expect(useWallet.getState().balance).toBe(990);
    expect(getSoundByFile('jackpot-reveal').play).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Respin' }));
    act(() => {
      vi.advanceTimersByTime(RESPIN_DURATION_MS);
    });

    // 14 * 10 + Major (250 * 10 = 2500) + Grand (1000 * 10 = 10000) = 12640 -> 990 + 12640 = 13630
    expect(useWallet.getState().balance).toBe(13630);
    expect(getSoundByFile('jackpot-reveal').play).toHaveBeenCalledTimes(1);
    // Highest tier precedence: Grand > Major
    expect(
      container.querySelector('[data-jackpot-reveal="grand"]'),
    ).toBeInTheDocument();
    const summary = screen.getByRole('region', {
      name: 'Vault Bonus summary',
    });
    expect(summary).toHaveTextContent('15/15');
    expect(summary).toHaveTextContent(/Grand Jackpot/i);
  });

  it('uses Major > Mini precedence on multi-jackpot bonus trigger and never fires jackpotReveal on non-triggering base spins', async () => {
    vi.useFakeTimers();
    const rngQueue: Array<() => number> = [
      createNonTriggeringMajorCoinRng(),
      createMultiJackpotTriggerRng(),
    ];
    let idx = 0;

    const { container } = await renderGoldVaultReady({
      createSpinRng: () => rngQueue[idx++] ?? createLosingRng(),
    });
    enableAudioWithGesture();

    // Spin 1: 1 Major Coin (< 6 coins) -> NOT bonus, must NOT fire jackpotReveal
    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION);
    });
    expect(getSoundByFile('jackpot-reveal').play).not.toHaveBeenCalled();
    expect(
      container.querySelector('[data-jackpot-reveal]'),
    ).not.toBeInTheDocument();

    // Spin 2: 6 Coins including both Mini and Major -> fires jackpotReveal once with Major precedence
    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION);
    });
    expect(getSoundByFile('jackpot-reveal').play).toHaveBeenCalledTimes(1);
    expect(
      container.querySelector('[data-jackpot-reveal="major"]'),
    ).toBeInTheDocument();
    expect(
      container.querySelector(`pixitext[text="${formatBalance(2500, 'PLN')}"]`),
    ).toBeInTheDocument();

    // Changing currency updates the reveal banner amount (no stale closure)
    act(() => {
      useWallet.setState({ currency: 'USD' });
    });
    expect(
      container.querySelector(`pixitext[text="${formatBalance(2500, 'USD')}"]`),
    ).toBeInTheDocument();
  });

  it('credits unsettled payout on unmount mid-triggering-spin, mid-bonus, and mid-respin and unloads sounds', async () => {
    vi.useFakeTimers();

    // Case 1: unmount mid triggering base spin (6 coins = 250)
    const first = await renderGoldVaultReady({
      createSpinRng: createSixCoinBonusTriggerRng,
    });
    const firstHowls = [...howlInstances];
    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    expect(useWallet.getState().balance).toBe(990);
    first.unmount();
    expect(useWallet.getState().balance).toBe(1240);
    for (const h of firstHowls) {
      expect(h.unload).toHaveBeenCalledTimes(1);
    }
    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION * 2);
    });
    expect(useWallet.getState().balance).toBe(1240);

    // Case 2: unmount while idle in active Vault Bonus (between respins)
    useWallet.setState({ balance: 1000 });
    const midBonus = await renderGoldVaultReady({
      createSpinRng: createSixCoinBonusTriggerRng,
    });
    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION);
    });
    expect(useWallet.getState().balance).toBe(990);
    expect(screen.getByRole('button', { name: 'Respin' })).toBeEnabled();

    midBonus.unmount();
    // 6 triggering coins = 250 -> 990 + 250 = 1240
    expect(useWallet.getState().balance).toBe(1240);
    act(() => {
      vi.advanceTimersByTime(RESPIN_DURATION_MS * 2);
    });
    expect(useWallet.getState().balance).toBe(1240);

    // Case 3: unmount mid-respin after rolling the 15th cell (Grand)
    useWallet.setState({ balance: 1000 });
    const rngQueue: Array<() => number> = [
      createFourteenCoinRng(),
      sequenceRng([0.01, COIN_ROLL.cash1], 0.99),
    ];
    let idx = 0;
    const second = await renderGoldVaultReady({
      createSpinRng: () => rngQueue[idx++] ?? (() => 0.99),
    });
    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION);
    });
    expect(useWallet.getState().balance).toBe(990);

    fireEvent.click(screen.getByRole('button', { name: 'Respin' }));
    second.unmount();
    // 15 coins (150) + Grand (10000) = 10150 -> 990 + 10150 = 11140
    expect(useWallet.getState().balance).toBe(11140);
    act(() => {
      vi.advanceTimersByTime(RESPIN_DURATION_MS * 2);
    });
    expect(useWallet.getState().balance).toBe(11140);
  });

  it('respects prefers-reduced-motion during spin and settles in REDUCED_MOTION_SPIN_MS', async () => {
    vi.useFakeTimers();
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

    const { container } = await renderGoldVaultReady({
      createSpinRng: createThreeDiamondTopWinRng,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    expect(
      container.querySelector('[data-reduced-motion="true"]'),
    ).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(REDUCED_MOTION_SPIN_MS);
    });
    expect(useWallet.getState().balance).toBe(1090);
    expect(screen.getByRole('button', { name: 'Spin' })).toBeEnabled();
  });

  it('keeps sound muted by default and plays only when unmuted after a user gesture', async () => {
    vi.useFakeTimers();
    await renderGoldVaultReady({
      createSpinRng: createThreeDiamondTopWinRng,
    });

    // Default muted = true, even after gesture
    window.dispatchEvent(new Event('pointerdown'));
    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION);
    });
    for (const h of howlInstances) {
      expect(h.play).not.toHaveBeenCalled();
    }

    // Unmute -> next spin plays spinStart and paylineWin
    useAudio.getState().setMuted(false);
    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    expect(getSoundByFile('spin-start').play).toHaveBeenCalledTimes(1);
    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION);
    });
    expect(getSoundByFile('payline-win').play).toHaveBeenCalledTimes(1);
  });

  it('handles insufficient balance and opens Settings via Add money', async () => {
    useWallet.setState({ balance: 5 });
    const user = userEvent.setup();
    render(
      <RouterProvider
        router={createMemoryRouter(routes, {
          initialEntries: ['/games/gold-vault'],
        })}
      />,
    );

    const spinButton = await screen.findByRole('button', { name: 'Spin' });
    await waitFor(() => {
      expect(getMockAssets().pending.length).toBeGreaterThan(0);
    });
    await resolveStageAssets();
    await screen.findByTestId('pixi-application');
    expect(spinButton).toBeDisabled();
    expect(
      screen.getByText('Not enough balance for this bet.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Add money' }));
    const dialog = screen.getByRole('dialog', { name: 'Settings' });
    expect(dialog).toHaveAttribute('open');

    await user.click(within(dialog).getByRole('button', { name: '+500' }));
    await user.click(
      within(dialog).getByRole('button', { name: 'Close settings' }),
    );
    await waitFor(() => {
      expect(spinButton).toBeEnabled();
    });
  });

  it('opens Paytable dialog showing jackpots, 8 regular symbols with sprite icons, bonus rules, and 20 paylines', async () => {
    const user = userEvent.setup();
    await renderGoldVaultReady();

    await user.click(screen.getByRole('button', { name: 'Paytable' }));
    const dialog = screen.getByRole('dialog', { name: 'Paytable' });
    expect(dialog).toHaveAttribute('open');

    expect(within(dialog).getByText('Fixed jackpots')).toBeInTheDocument();
    expect(within(dialog).getByText('Vault Diamond')).toBeInTheDocument();
    expect(within(dialog).getByText('Vault Bonus')).toBeInTheDocument();
    expect(within(dialog).getAllByRole('listitem')).toHaveLength(20);
    const icons = dialog.querySelectorAll('img.paytable__icon');
    expect(icons).toHaveLength(8);
    for (const icon of icons) {
      expect(icon).toHaveAttribute('alt', '');
      expect(icon).toHaveAttribute('aria-hidden', 'true');
      expect(icon.getAttribute('src')).toBeTruthy();
    }

    await user.click(
      within(dialog).getByRole('button', { name: 'Close paytable' }),
    );
    expect(dialog).not.toHaveAttribute('open');
  });

  it('announces losing spins with a changing live-region sequence prefix', async () => {
    vi.useFakeTimers();
    await renderGoldVaultReady({ createSpinRng: createLosingRng });

    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION);
    });
    const status = screen.getAllByRole('status')[0];
    expect(status).toHaveTextContent('Spin 1: No win. Try again.');

    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION);
    });
    expect(status).toHaveTextContent('Spin 2: No win. Try again.');
  });
});
