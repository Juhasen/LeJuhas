import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { Assets } from 'pixi.js';
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest';
import { useAudio } from '../../audio/audioStore.ts';
import { resetSoundManagerForTests } from '../../audio/soundManager.ts';
import { formatBalance } from '../../lib/formatBalance.ts';
import { routes } from '../../router.tsx';
import { createAssetsMock } from '../../test/mockPixi.tsx';
import { useHistory } from '../../wallet/historyStore.ts';
import { useWallet } from '../../wallet/walletStore.ts';
import type { PaylineWin } from './math.ts';
import { REDUCED_MOTION_SPIN_MS, REEL_DURATIONS_MS } from './reelAnimation.ts';
import { SlotMachine, type SlotMachineProps } from './SlotMachine.tsx';

const howls = vi.hoisted(
  () => [] as { src: string[]; play: Mock; stop: Mock; unload: Mock }[],
);

vi.mock('@pixi/react', async () => {
  const { createPixiReactMock } = await import('../../test/mockPixi.tsx');
  return createPixiReactMock();
});

vi.mock('pixi.js', () => ({
  Assets: {
    load: vi.fn(() => Promise.resolve()),
    get: vi.fn(() => ({})),
  },
  BlurFilter: class {},
  Container: class {},
  Graphics: class {},
  Sprite: class {},
  Texture: { EMPTY: {} },
}));

vi.mock('howler', () => {
  class MockHowl {
    src: string[];
    play = vi.fn();
    stop = vi.fn();
    unload = vi.fn();
    constructor(options: { src: string[] }) {
      this.src = options.src;
      howls.push(this);
    }
  }
  return {
    Howl: MockHowl,
    Howler: {
      mute: vi.fn(),
      ctx: { resume: vi.fn(() => Promise.resolve()) },
    },
  };
});

vi.mock('./SlotScene.tsx', () => ({
  SlotScene: (props: {
    isSpinning: boolean;
    spinId: number;
    reducedMotion: boolean;
    activeWins: readonly PaylineWin[];
  }) => (
    <div
      data-testid="slot-scene"
      data-spinning={String(props.isSpinning)}
      data-spin-id={String(props.spinId)}
      data-reduced-motion={String(props.reducedMotion)}
      data-wins={props.activeWins.map((win) => win.paylineId).join(',')}
    />
  ),
}));

function renderSlotMachine(props: SlotMachineProps = {}) {
  return render(
    <MemoryRouter>
      <SlotMachine {...props} />
    </MemoryRouter>,
  );
}

/** Let the mocked `Assets.load` resolve so PixiStage mounts the scene. */
async function flushAssets() {
  await act(async () => {});
}

function getReels() {
  return screen.getByRole('group', { name: 'Slot machine reels' });
}

function getStatus() {
  return screen.getByTestId('slot-status');
}

function howlFor(name: string) {
  const howl = howls.find((h) => h.src[0].includes(name));
  if (!howl) throw new Error(`no Howl for ${name}`);
  return howl;
}

function stubReducedMotion() {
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

/**
 * Deterministic sequence of RNG values producing a 3x3 grid with zero winning paylines:
 * cherry, lemon, grape / bell, bar, diamond / seven, cherry, lemon
 */
function createLosingRng(): () => number {
  const values = [
    0 / 40,
    10 / 40,
    19 / 40,
    26 / 40,
    31 / 40,
    35 / 40,
    38 / 40,
    0 / 40,
    10 / 40,
  ];
  let index = 0;
  return () => values[index++ % values.length];
}

/**
 * Deterministic RNG where every cell is cherry (weight 10/40, multiplier 3):
 * hits all 5 paylines -> 5 * 3 * bet = 15 * bet.
 */
function createAllCherryWinRng(): () => number {
  return () => 0;
}

const MAX_REEL_DURATION = Math.max(...REEL_DURATIONS_MS);

const originalMatchMedia = window.matchMedia;

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  window.matchMedia = originalMatchMedia;
  resetSoundManagerForTests();
  howls.length = 0;
});

describe('SlotMachine', () => {
  it('renders 3x3 reel grid, bet presets, initial status, and Spin button', () => {
    renderSlotMachine();

    const reels = screen.getByRole('group', { name: 'Slot machine reels' });
    expect(reels.querySelectorAll('[data-symbol]')).toHaveLength(9);

    const betGroup = screen.getByRole('group', { name: 'Bet' });
    for (const preset of ['1', '5', '10', '25', '50']) {
      expect(
        within(betGroup).getByRole('radio', { name: preset }),
      ).toBeInTheDocument();
    }
    expect(within(betGroup).getByRole('radio', { name: '10' })).toBeChecked();

    expect(screen.getByRole('button', { name: 'Spin' })).toBeEnabled();
    expect(
      screen.getByText('Select a bet and press Spin.'),
    ).toBeInTheDocument();
  });

  it('deducts selected bet on a losing spin and announces No win after reels settle', () => {
    vi.useFakeTimers();
    renderSlotMachine({ createSpinRng: createLosingRng });

    fireEvent.click(screen.getByRole('radio', { name: '25' }));
    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));

    expect(useWallet.getState().balance).toBe(975);
    expect(screen.getByRole('button', { name: 'Spinning…' })).toBeDisabled();

    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION);
    });

    expect(screen.getByRole('button', { name: 'Spin' })).toBeEnabled();
    expect(getStatus()).toHaveTextContent('Spin 1: No win. Try again.');
  });

  it('keeps the previous grid in the reel mirror until the reels settle', () => {
    vi.useFakeTimers();
    renderSlotMachine({ createSpinRng: createAllCherryWinRng });

    const symbolsOf = () =>
      [...getReels().querySelectorAll('[data-symbol]')].map((cell) =>
        cell.getAttribute('data-symbol'),
      );
    const before = symbolsOf();
    expect(before.every((id) => id === 'cherry')).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    expect(getReels()).toHaveAttribute('aria-busy', 'true');
    expect(getStatus()).toHaveTextContent('Spinning…');
    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION - 1);
    });
    expect(symbolsOf()).toEqual(before);
    expect(getStatus()).not.toHaveTextContent('Won');

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(symbolsOf()).toEqual(Array(9).fill('cherry'));
    expect(getReels()).not.toHaveAttribute('aria-busy');
    expect(getStatus()).toHaveTextContent('Won');
  });

  it('shows the loading overlay without hiding the result status while assets load', async () => {
    const assets = createAssetsMock();
    vi.mocked(Assets.load).mockImplementationOnce(
      assets.Assets.load as unknown as typeof Assets.load,
    );
    renderSlotMachine();

    const stage = screen.getByRole('region', { name: 'Slot machine cabinet' });
    expect(within(stage).getByText('Loading game assets…')).toBeInTheDocument();
    expect(getStatus()).toHaveTextContent('Select a bet and press Spin.');
    expect(screen.queryByTestId('slot-scene')).not.toBeInTheDocument();

    await act(async () => {
      assets.pending[0].resolve();
    });
    expect(
      within(stage).queryByText('Loading game assets…'),
    ).not.toBeInTheDocument();
    expect(screen.getByTestId('slot-scene')).toBeInTheDocument();
  });

  it('mutates the live status text on consecutive identical losing spins', () => {
    vi.useFakeTimers();
    renderSlotMachine({ createSpinRng: createLosingRng });

    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION);
    });
    const status = getStatus();
    expect(status).toHaveTextContent('Spin 1: No win. Try again.');

    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION);
    });
    expect(status).toHaveTextContent('Spin 2: No win. Try again.');
    expect(useWallet.getState().balance).toBe(980);
  });

  it('locks controls while spinning, credits payout on settle, and highlights winning paylines', async () => {
    vi.useFakeTimers();
    const { container } = renderSlotMachine({
      createSpinRng: createAllCherryWinRng,
    });
    await flushAssets();
    const scene = screen.getByTestId('slot-scene');

    fireEvent.click(screen.getByRole('radio', { name: '10' }));
    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));

    // Immediately after clicking Spin: bet deducted, payout not credited yet, controls locked
    expect(useWallet.getState().balance).toBe(990);
    const spinButton = screen.getByRole('button', { name: 'Spinning…' });
    expect(spinButton).toBeDisabled();
    expect(spinButton).toHaveAttribute('aria-busy', 'true');
    for (const radio of screen.getAllByRole('radio')) {
      expect(radio).toBeDisabled();
    }
    expect(screen.getByRole('button', { name: 'Paytable' })).toBeEnabled();
    expect(container.querySelectorAll('[data-winning="true"]')).toHaveLength(0);
    expect(scene).toHaveAttribute('data-wins', '');
    expect(scene).toHaveAttribute('data-spinning', 'true');
    expect(scene).toHaveAttribute('data-spin-id', '1');
    expect(scene).toHaveAttribute('data-reduced-motion', 'false');

    // Advance partway: still spinning, still uncredited
    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION - 10);
    });
    expect(useWallet.getState().balance).toBe(990);

    // Finish settle
    act(() => {
      vi.advanceTimersByTime(10);
    });

    // 1000 - 10 + (5 paylines * 10 * 3) = 1140
    expect(useWallet.getState().balance).toBe(1140);
    expect(screen.getByRole('button', { name: 'Spin' })).toBeEnabled();
    for (const radio of screen.getAllByRole('radio')) {
      expect(radio).toBeEnabled();
    }
    expect(container.querySelectorAll('[data-winning="true"]')).toHaveLength(9);
    expect(scene).toHaveAttribute('data-spinning', 'false');
    expect(scene).toHaveAttribute(
      'data-wins',
      'top,middle,bottom,diag-down,diag-up',
    );

    const status = getStatus();
    expect(status.textContent).toBe(
      `Spin 1: Won ${formatBalance(150, 'PLN')} on 5 paylines! Winning paylines: Top row, Middle row, Bottom row, Diagonal ↘, Diagonal ↗.`,
    );
  });

  it('uses singular payline wording and highlights only winning cells for a single-line win', async () => {
    vi.useFakeTimers();
    const singleLineValues = [
      0 / 40,
      0 / 40,
      0 / 40,
      10 / 40,
      19 / 40,
      26 / 40,
      31 / 40,
      35 / 40,
      38 / 40,
    ];
    const { container } = renderSlotMachine({
      createSpinRng: () => {
        let i = 0;
        return () => singleLineValues[i++ % singleLineValues.length];
      },
    });
    await flushAssets();

    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION);
    });

    // 1000 - 10 + (1 payline * 10 * 3) = 1020
    expect(useWallet.getState().balance).toBe(1020);
    expect(container.querySelectorAll('[data-winning="true"]')).toHaveLength(3);
    expect(
      getReels().querySelectorAll('[data-symbol]:not([data-winning])'),
    ).toHaveLength(6);
    expect(screen.getByTestId('slot-scene')).toHaveAttribute(
      'data-wins',
      'top',
    );

    const status = getStatus();
    expect(status.textContent).toBe(
      `Spin 1: Won ${formatBalance(30, 'PLN')} on 1 payline! Winning paylines: Top row.`,
    );
  });

  it('credits pending payout immediately if unmounted mid-spin without double-crediting', () => {
    vi.useFakeTimers();
    const { unmount } = renderSlotMachine({
      createSpinRng: createAllCherryWinRng,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    expect(useWallet.getState().balance).toBe(990);

    unmount();
    expect(useWallet.getState().balance).toBe(1140);

    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION * 2);
    });
    expect(useWallet.getState().balance).toBe(1140);
  });

  it('settles after the reduced-motion duration and tells the scene when prefers-reduced-motion is active', async () => {
    vi.useFakeTimers();
    stubReducedMotion();

    renderSlotMachine({ createSpinRng: createAllCherryWinRng });
    await flushAssets();

    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    expect(screen.getByTestId('slot-scene')).toHaveAttribute(
      'data-reduced-motion',
      'true',
    );
    expect(useWallet.getState().balance).toBe(990);

    act(() => {
      vi.advanceTimersByTime(REDUCED_MOTION_SPIN_MS - 1);
    });
    expect(useWallet.getState().balance).toBe(990);
    act(() => {
      vi.advanceTimersByTime(1);
    });

    expect(useWallet.getState().balance).toBe(1140);
    expect(screen.getByRole('button', { name: 'Spin' })).toBeEnabled();
  });

  it('disables Spin, shows insufficient-balance prompt with Add money button, and invokes onOpenSettings', async () => {
    useWallet.setState({ balance: 5 });
    const onOpenSettings = vi.fn();
    const user = userEvent.setup();
    renderSlotMachine({ createSpinRng: createLosingRng, onOpenSettings });

    // Default bet is 10 > 5
    const spinButton = screen.getByRole('button', { name: 'Spin' });
    expect(spinButton).toBeDisabled();
    const hintText = screen.getByText('Not enough balance for this bet.');
    expect(hintText).toHaveAttribute('role', 'status');
    const addMoneyButton = screen.getByRole('button', { name: 'Add money' });
    expect(addMoneyButton).toHaveAttribute('aria-haspopup', 'dialog');

    await user.click(addMoneyButton);
    expect(onOpenSettings).toHaveBeenCalledTimes(1);

    await user.click(spinButton);
    expect(useWallet.getState().balance).toBe(5);

    // Switching to affordable bet 5 re-enables Spin and clears prompt
    await user.click(screen.getByRole('radio', { name: '5' }));
    expect(spinButton).toBeEnabled();
    expect(
      screen.queryByText('Not enough balance for this bet.'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Add money' }),
    ).not.toBeInTheDocument();
  });

  it('opens Settings from Add money inside AppShell and re-enables Spin after topping up', async () => {
    useWallet.setState({ balance: 5 });
    const user = userEvent.setup();
    render(
      <RouterProvider
        router={createMemoryRouter(routes, {
          initialEntries: ['/games/slot-machine'],
        })}
      />,
    );

    const spinButton = await screen.findByRole(
      'button',
      { name: 'Spin' },
      { timeout: 10_000 },
    );
    expect(spinButton).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Add money' }));
    const dialog = screen.getByRole('dialog', { name: 'Settings' });
    expect(dialog).toHaveAttribute('open');

    await user.click(within(dialog).getByRole('button', { name: '+500' }));
    await user.click(
      within(dialog).getByRole('button', { name: 'Close settings' }),
    );

    expect(useWallet.getState().balance).toBe(505);
    expect(spinButton).toBeEnabled();
    expect(
      screen.queryByText('Not enough balance for this bet.'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Add money' }),
    ).not.toBeInTheDocument();
  }, 15_000);

  it('suppresses insufficient-funds prompt while spinning when balance drops to 0 until settle', () => {
    vi.useFakeTimers();
    useWallet.setState({ balance: 10 });
    renderSlotMachine({ createSpinRng: createLosingRng });

    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    expect(useWallet.getState().balance).toBe(0);
    expect(
      screen.queryByText('Not enough balance for this bet.'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Add money' }),
    ).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION);
    });

    expect(
      screen.getByText('Not enough balance for this bet.'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Add money' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Spin' })).toBeDisabled();
  });

  it('opens the Paytable dialog with symbol multipliers, current-bet payouts, and paylines, then closes', async () => {
    const user = userEvent.setup();
    renderSlotMachine();

    await user.click(screen.getByRole('radio', { name: '25' }));
    await user.click(screen.getByRole('button', { name: 'Paytable' }));

    const dialog = screen.getByRole('dialog', { name: 'Paytable' });
    expect(dialog).toHaveAttribute('open');

    const rows = within(dialog).getAllByRole('row');
    // 1 header row + 7 symbol rows
    expect(rows).toHaveLength(8);
    expect(rows[1]).toHaveTextContent('Seven');
    expect(rows[1]).toHaveTextContent('100×');
    expect(rows[1]).toHaveTextContent(
      formatBalance(2500, 'PLN').replace(/\s/g, ' '),
    );
    expect(rows[7]).toHaveTextContent('Cherry');
    expect(rows[7]).toHaveTextContent('3×');
    expect(rows[7]).toHaveTextContent(
      formatBalance(75, 'PLN').replace(/\s/g, ' '),
    );

    for (const label of [
      'Top row',
      'Middle row',
      'Bottom row',
      'Diagonal ↘',
      'Diagonal ↗',
    ]) {
      expect(within(dialog).getByText(label)).toBeInTheDocument();
    }

    await user.click(
      within(dialog).getByRole('button', { name: 'Close paytable' }),
    );
    expect(dialog).not.toHaveAttribute('open');
  });
});

describe('SlotMachine sound', () => {
  function unmuteWithGesture() {
    act(() => {
      useAudio.setState({ muted: false });
    });
    fireEvent.pointerDown(window);
  }

  function totalPlays() {
    return howls.reduce((sum, howl) => sum + howl.play.mock.calls.length, 0);
  }

  it('plays nothing while muted (the default)', () => {
    vi.useFakeTimers();
    renderSlotMachine({ createSpinRng: createAllCherryWinRng });
    fireEvent.pointerDown(window);

    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION);
    });

    expect(howls.length).toBeGreaterThan(0);
    expect(totalPlays()).toBe(0);
  });

  it('plays spin, one stop per reel and the win sounds on a winning spin', () => {
    vi.useFakeTimers();
    renderSlotMachine({ createSpinRng: createAllCherryWinRng });
    unmuteWithGesture();

    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    expect(howlFor('reel-spin').play).toHaveBeenCalledTimes(1);
    expect(howlFor('reel-stop').play).not.toHaveBeenCalled();

    const [first, second, third] = REEL_DURATIONS_MS;
    act(() => {
      vi.advanceTimersByTime(first);
    });
    expect(howlFor('reel-stop').play).toHaveBeenCalledTimes(1);
    act(() => {
      vi.advanceTimersByTime(second - first);
    });
    expect(howlFor('reel-stop').play).toHaveBeenCalledTimes(2);
    expect(howlFor('win-bell').play).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(third - second);
    });
    expect(howlFor('reel-stop').play).toHaveBeenCalledTimes(3);
    expect(howlFor('reel-spin').stop).toHaveBeenCalled();
    expect(howlFor('win-bell').play).toHaveBeenCalledTimes(1);
    expect(howlFor('coin-payout').play).toHaveBeenCalledTimes(1);
  });

  it('plays no win sounds on a losing spin', () => {
    vi.useFakeTimers();
    renderSlotMachine({ createSpinRng: createLosingRng });
    unmuteWithGesture();

    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION);
    });

    expect(howlFor('reel-stop').play).toHaveBeenCalledTimes(3);
    expect(howlFor('win-bell').play).not.toHaveBeenCalled();
    expect(howlFor('coin-payout').play).not.toHaveBeenCalled();
  });

  it('plays a single reel stop at the reduced-motion settle time', () => {
    vi.useFakeTimers();
    stubReducedMotion();
    renderSlotMachine({ createSpinRng: createLosingRng });
    unmuteWithGesture();

    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION);
    });

    expect(howlFor('reel-stop').play).toHaveBeenCalledTimes(1);
  });

  it('cancels pending reel stops and unloads every sound when unmounted mid-spin', () => {
    vi.useFakeTimers();
    const { unmount } = renderSlotMachine({
      createSpinRng: createAllCherryWinRng,
    });
    unmuteWithGesture();

    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    const playsBefore = totalPlays();
    unmount();
    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION * 2);
    });

    expect(totalPlays()).toBe(playsBefore);
    expect(howls).toHaveLength(4);
    for (const howl of howls) {
      expect(howl.unload).toHaveBeenCalled();
    }
  });
});

describe('SlotMachine round history', () => {
  function spinOnce() {
    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
  }

  it('records a losing spin once, only after it settles', () => {
    vi.useFakeTimers();
    renderSlotMachine({ createSpinRng: createLosingRng });
    spinOnce();
    expect(useHistory.getState().entries).toHaveLength(0);
    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION);
    });
    expect(useHistory.getState().entries).toMatchObject([
      { gameSlug: 'slot-machine', bet: 10, payout: 0, summary: 'No win' },
    ]);
  });

  it('records a winning spin with payline names', () => {
    vi.useFakeTimers();
    renderSlotMachine({ createSpinRng: createAllCherryWinRng });
    spinOnce();
    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION);
    });
    const [entry] = useHistory.getState().entries;
    expect(entry).toMatchObject({ bet: 10, payout: 150 });
    expect(entry.summary).toMatch(/^Win: .+/);
  });

  it('records a losing spin unmounted mid-spin exactly once with payout 0', () => {
    vi.useFakeTimers();
    const { unmount } = renderSlotMachine({ createSpinRng: createLosingRng });
    spinOnce();
    unmount();
    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION * 2);
    });
    expect(useHistory.getState().entries).toMatchObject([
      { bet: 10, payout: 0, summary: 'No win' },
    ]);
  });

  it('records and credits a winning spin unmounted mid-spin once', () => {
    vi.useFakeTimers();
    const { unmount } = renderSlotMachine({
      createSpinRng: createAllCherryWinRng,
    });
    spinOnce();
    unmount();
    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION * 2);
    });
    expect(useHistory.getState().entries).toHaveLength(1);
    expect(useWallet.getState().balance).toBe(1000 - 10 + 150);
  });

  it('still settles when the history write fails', () => {
    vi.useFakeTimers();
    renderSlotMachine({ createSpinRng: createAllCherryWinRng });
    const setItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
      this: Storage,
      key,
      value,
    ) {
      if (key === 'lejuhas-history') throw new Error('quota');
      setItem.call(this, key, value);
    });
    spinOnce();
    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION);
    });
    expect(screen.getByRole('button', { name: 'Spin' })).toBeEnabled();
    expect(useWallet.getState().balance).toBe(1000 - 10 + 150);
  });
});
