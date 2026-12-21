import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { MemoryRouter, createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAudio } from '../../audio/audioStore.ts';
import { formatBalance } from '../../lib/formatBalance.ts';
import { routes } from '../../router.tsx';
import { useWallet } from '../../wallet/walletStore.ts';
import {
  FEATURE_STORAGE_KEY,
  saveFeatureState,
  type PersistedFeatureState,
} from './featureStorage.ts';
import {
  GRID_COLS,
  GRID_ROWS,
  PAYLINES,
  type Grid,
  type SymbolId,
} from './math.ts';
import { REDUCED_MOTION_SPIN_MS, REEL_DURATIONS_MS } from './reelAnimation.ts';
import { TimberRush, type TimberRushProps } from './TimberRush.tsx';
import type { TimberRushSceneProps } from './TimberRushScene.tsx';

vi.mock('@pixi/react', async () => {
  const { createPixiReactMock } = await import('../../test/mockPixi.tsx');
  return createPixiReactMock();
});

vi.mock('pixi.js', () => ({
  Assets: {
    load: vi.fn(() => Promise.resolve()),
    get: vi.fn(() => ({})),
  },
  Container: class {},
  Graphics: class {},
  Sprite: class {},
  Texture: { EMPTY: {} },
}));

vi.mock('./TimberRushScene.tsx', () => ({
  TimberRushScene: (props: TimberRushSceneProps) => (
    <div
      data-testid="timber-scene"
      data-feature-active={String(props.featureActive)}
      data-strips={String(props.reelStrips !== null)}
      data-paylines={props.paylineWins.map((win) => win.paylineId).join(' ')}
    />
  ),
}));

const bank = vi.hoisted(() => ({
  play: vi.fn(),
  stop: vi.fn(),
  unload: vi.fn(),
}));

vi.mock('../../audio/soundManager.ts', () => ({
  createSoundBank: vi.fn(() => bank),
}));

beforeEach(() => {
  bank.play.mockClear();
  bank.stop.mockClear();
  bank.unload.mockClear();
});

function plays(sound: string) {
  return bank.play.mock.calls.filter(([key]) => key === sound).length;
}

function renderTimberRush(props: TimberRushProps = {}) {
  return render(
    <MemoryRouter>
      <TimberRush {...props} />
    </MemoryRouter>,
  );
}

/** Render and flush the mocked asset load so the scene stub mounts. */
async function renderLoaded(props: TimberRushProps = {}) {
  const view = renderTimberRush(props);
  await act(async () => {});
  return view;
}

function scene() {
  return screen.getByTestId('timber-scene');
}

function reelSymbols() {
  return screen.getByRole('group', { name: 'Reel symbols' });
}

/**
 * Create an RNG whose first 15 calls produce `target` in generateGrid (column-major),
 * and any subsequent filler calls return 0.
 */
function createRngForGrid(target: Grid): () => number {
  const weights: Record<SymbolId, number> = {
    j: 16,
    q: 16,
    k: 15,
    a: 15,
    pine: 12,
    saw: 11,
    axe: 9,
    bear: 7,
    wild: 4,
    scatter: 4,
  };
  const order: readonly SymbolId[] = [
    'j',
    'q',
    'k',
    'a',
    'pine',
    'saw',
    'axe',
    'bear',
    'wild',
    'scatter',
  ];

  const values: number[] = [];
  for (let col = 0; col < GRID_COLS; col++) {
    let seenScatter = false;
    for (let row = 0; row < GRID_ROWS; row++) {
      const id = target[row][col];
      const pool = seenScatter ? order.filter((s) => s !== 'scatter') : order;
      const total = pool.reduce((sum, s) => sum + weights[s], 0);
      let acc = 0;
      for (const s of pool) {
        if (s === id) {
          values.push((acc + 0.5) / total);
          break;
        }
        acc += weights[s];
      }
      if (id === 'scatter') seenScatter = true;
    }
  }

  let index = 0;
  return () => (index < values.length ? values[index++] : 0);
}

const LOSING_GRID: Grid = [
  ['j', 'q', 'k', 'a', 'pine'],
  ['saw', 'axe', 'bear', 'j', 'q'],
  ['k', 'a', 'pine', 'saw', 'axe'],
];

const BEAR_3X_GRID: Grid = [
  ['j', 'q', 'saw', 'a', 'pine'],
  ['bear', 'wild', 'bear', 'j', 'q'],
  ['k', 'a', 'pine', 'saw', 'axe'],
];

const SCATTER_TRIGGER_GRID: Grid = [
  ['scatter', 'q', 'k', 'a', 'pine'],
  ['saw', 'axe', 'scatter', 'j', 'q'],
  ['k', 'a', 'pine', 'saw', 'scatter'],
];

const WILD_WIN_GRID: Grid = [
  ['wild', 'q', 'k', 'a', 'pine'],
  ['bear', 'bear', 'bear', 'j', 'q'],
  ['k', 'a', 'pine', 'wild', 'axe'],
];

const MAX_REEL_DURATION = Math.max(...REEL_DURATIONS_MS);

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('TimberRush', () => {
  it('renders the reel stage, 15 mirrored symbols, bet presets, Paytable button, and Spin button', () => {
    renderTimberRush();

    expect(
      screen.getByRole('region', { name: 'Timber Rush reels' }),
    ).toBeInTheDocument();
    expect(reelSymbols().querySelectorAll('[data-symbol]')).toHaveLength(15);

    const betGroup = screen.getByRole('group', { name: 'Bet' });
    for (const preset of ['1', '5', '10', '25', '50']) {
      expect(
        within(betGroup).getByRole('radio', { name: preset }),
      ).toBeInTheDocument();
    }
    expect(within(betGroup).getByRole('radio', { name: '10' })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Paytable' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Spin' })).toBeEnabled();
  }, 15_000);

  it('deducts bet, locks controls during spin, credits payout on settle, and highlights the winning payline', async () => {
    vi.useFakeTimers();
    await renderLoaded({
      createSpinRng: () => createRngForGrid(BEAR_3X_GRID),
    });

    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));

    expect(useWallet.getState().balance).toBe(990);
    expect(screen.getByRole('button', { name: 'Spinning…' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: '10' })).toBeDisabled();
    expect(scene()).toHaveAttribute('data-strips', 'true');
    expect(reelSymbols()).toHaveAttribute('aria-busy', 'true');

    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION);
    });

    // 3x Bear (with Wild on col 1) = 6 * 10 = 60 -> 990 + 60 = 1050
    expect(useWallet.getState().balance).toBe(1050);
    expect(screen.getByRole('button', { name: 'Spin' })).toBeEnabled();

    expect(scene()).toHaveAttribute('data-strips', 'false');
    expect(scene()).toHaveAttribute('data-paylines', 'middle');
    expect(
      reelSymbols().querySelectorAll('[data-winning="true"]'),
    ).toHaveLength(3);
    expect(
      reelSymbols().querySelector('[data-row="1"][data-col="0"]'),
    ).toHaveAttribute('data-symbol', 'bear');
  }, 15_000);

  it('plays full Free Spins feature with progressive multiplier, retrigger, zero balance deduction, single wallet credit, and summary dialog', async () => {
    vi.useFakeTimers();
    // Skip multi-symbol reel strip DOM churn across 14 spins in jsdom; full strip animation is covered above.
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({
        matches: query === '(prefers-reduced-motion: reduce)',
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    );
    // 1st spin: triggers 8 Free Spins (3 scatters -> +20 base win)
    // Next 8 free spins: first has 2 wilds + 3x bear (mult 1->3, payout 60*3=180), rest losing
    // Wait: let's also test retrigger on spin 2? Keep it clean:
    // Spin 1 (base): SCATTER_TRIGGER_GRID -> 8 Free Spins
    // Spin 2 (FS 1): WILD_WIN_GRID -> 2 wilds, mult 1->3, 3x bear = 60*3 = 180
    // Spin 3 (FS 2): SCATTER_TRIGGER_GRID -> retrigger +5 spins, scatter 20*3 = 60 (total spins = 13)
    // Spins 4..14 (FS 3..13): LOSING_GRID
    const grids: Grid[] = [
      SCATTER_TRIGGER_GRID,
      WILD_WIN_GRID,
      SCATTER_TRIGGER_GRID,
      ...Array.from({ length: 11 }, () => LOSING_GRID),
    ];
    let call = 0;

    await renderLoaded({
      createSpinRng: () => createRngForGrid(grids[call++ % grids.length]),
    });
    expect(scene()).toHaveAttribute('data-feature-active', 'false');

    // Base spin triggers Free Spins
    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    expect(useWallet.getState().balance).toBe(990);

    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION);
    });
    // Base scatter win (20) credited -> 1010
    expect(useWallet.getState().balance).toBe(1010);
    expect(scene()).toHaveAttribute('data-feature-active', 'true');

    // Free Spins HUD visible, bet radios locked, Free Spin button enabled even if balance is 0
    expect(screen.getByText(/8 left/i)).toBeInTheDocument();
    expect(screen.getByText('×1')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '10' })).toBeDisabled();

    // Drain wallet to 0 to prove Free Spin never charges balance
    act(() => {
      useWallet.setState({ balance: 0 });
    });
    const freeSpinBtn = screen.getByRole('button', { name: 'Free Spin' });
    expect(freeSpinBtn).toBeEnabled();

    // FS 1: 2 wilds -> mult 3, win 180
    fireEvent.click(freeSpinBtn);
    expect(useWallet.getState().balance).toBe(0);
    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION);
    });
    expect(screen.getByText(/7 left/i)).toBeInTheDocument();
    expect(screen.getByText('×3')).toBeInTheDocument();
    expect(useWallet.getState().balance).toBe(0);

    // FS 2: retrigger (+5 spins -> 7 - 1 + 5 = 11 left), scatter win 20 * 3 = 60, totalWin = 240
    fireEvent.click(screen.getByRole('button', { name: 'Free Spin' }));
    act(() => {
      vi.advanceTimersByTime(MAX_REEL_DURATION);
    });
    expect(screen.getByText(/11 left/i)).toBeInTheDocument();

    // Finish remaining 11 Free Spins
    const spinBtn = screen.getByRole('button', { name: 'Free Spin' });
    for (let i = 0; i < 11; i++) {
      fireEvent.click(spinBtn);
      act(() => {
        vi.advanceTimersByTime(MAX_REEL_DURATION);
      });
    }

    // Feature complete: single Wallet credit of 240, storage cleared, summary dialog open
    expect(useWallet.getState().balance).toBe(240);
    expect(localStorage.getItem(FEATURE_STORAGE_KEY)).toBeNull();
    const summaryDialog = screen.getByRole('dialog', {
      name: /free spins complete/i,
    });
    expect(summaryDialog).toHaveAttribute('open');
    expect(summaryDialog).toHaveTextContent('13');
    expect(summaryDialog).toHaveTextContent('×3');
    expect(summaryDialog.textContent).toContain(formatBalance(240, 'PLN'));
    expect(scene()).toHaveAttribute('data-feature-active', 'false');
  }, 15_000);

  it('restores mid-Free-Spins state on remount and syncs UI bet and PaytableDialog to persisted bet', async () => {
    const persisted: PersistedFeatureState = {
      version: 1,
      bet: 50,
      remainingSpins: 4,
      totalSpinsAwarded: 8,
      spinsCompleted: 4,
      multiplier: 4,
      totalWin: 350,
    };
    saveFeatureState(persisted);

    renderTimberRush();

    expect(screen.getByRole('radio', { name: '50' })).toBeChecked();
    expect(screen.getByRole('radio', { name: '50' })).toBeDisabled();
    expect(screen.getByText(/4 left/i)).toBeInTheDocument();
    expect(screen.getByText('×4')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Free Spin' })).toBeEnabled();

    await userEvent.click(screen.getByRole('button', { name: 'Paytable' }));
    const paytable = screen.getByRole('dialog', { name: 'Paytable' });
    expect(paytable).toHaveAttribute('open');
    // 5x Wild = 100 * bet 50 = 5 000 PLN
    expect(paytable.textContent).toContain(formatBalance(5000, 'PLN'));
  });

  it('settles remainingSpins === 0 exactly once under React StrictMode on mount without double-crediting', () => {
    const pendingSettlement: PersistedFeatureState = {
      version: 1,
      bet: 50,
      remainingSpins: 0,
      totalSpinsAwarded: 8,
      spinsCompleted: 8,
      multiplier: 5,
      totalWin: 400,
    };
    saveFeatureState(pendingSettlement);
    useWallet.setState({ balance: 100 });

    render(
      <StrictMode>
        <MemoryRouter>
          <TimberRush />
        </MemoryRouter>
      </StrictMode>,
    );

    expect(useWallet.getState().balance).toBe(500);
    expect(localStorage.getItem(FEATURE_STORAGE_KEY)).toBeNull();
    expect(screen.getByRole('radio', { name: '50' })).toBeChecked();
    expect(
      screen.getByRole('dialog', { name: /free spins complete/i }),
    ).toHaveAttribute('open');
  });

  it('restores focus on summary dialog close to Spin when enabled, and falls back to Add money when Spin is disabled', () => {
    const pendingSettlement: PersistedFeatureState = {
      version: 1,
      bet: 50,
      remainingSpins: 0,
      totalSpinsAwarded: 8,
      spinsCompleted: 8,
      multiplier: 2,
      totalWin: 0,
    };
    saveFeatureState(pendingSettlement);
    useWallet.setState({ balance: 10 }); // < bet 50 -> Spin disabled, Add money shown

    renderTimberRush();

    const summaryDialog = screen.getByRole('dialog', {
      name: /free spins complete/i,
    });
    expect(summaryDialog).toHaveAttribute('open');
    expect(screen.getByRole('button', { name: 'Spin' })).toBeDisabled();

    // Dismiss via backdrop click
    fireEvent.click(summaryDialog);
    expect(summaryDialog).not.toHaveAttribute('open');
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Add money' }),
    );
  });

  it('restores focus to Spin when summary dialog closes and balance covers bet', () => {
    const pendingSettlement: PersistedFeatureState = {
      version: 1,
      bet: 10,
      remainingSpins: 0,
      totalSpinsAwarded: 8,
      spinsCompleted: 8,
      multiplier: 2,
      totalWin: 100,
    };
    saveFeatureState(pendingSettlement);

    renderTimberRush();

    const summaryDialog = screen.getByRole('dialog', {
      name: /free spins complete/i,
    });
    const continueBtn = within(summaryDialog).getByRole('button', {
      name: 'Continue',
    });
    fireEvent.click(continueBtn);

    expect(summaryDialog).not.toHaveAttribute('open');
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Spin' }),
    );
  });

  it('settles in 150ms without rendering reel strips when prefers-reduced-motion is active', async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({
        matches: query === '(prefers-reduced-motion: reduce)',
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    );

    await renderLoaded({
      createSpinRng: () => createRngForGrid(LOSING_GRID),
    });

    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    expect(scene()).toHaveAttribute('data-strips', 'false');

    act(() => {
      vi.advanceTimersByTime(REDUCED_MOTION_SPIN_MS - 1);
    });
    expect(screen.getByRole('button', { name: 'Spinning…' })).toBeDisabled();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.getByRole('button', { name: 'Spin' })).toBeEnabled();
  });

  it('opens Paytable dialog showing symbol payouts, Free Spins rules, and all 10 payline labels', async () => {
    renderTimberRush();

    await userEvent.click(screen.getByRole('button', { name: 'Paytable' }));
    const dialog = screen.getByRole('dialog', { name: 'Paytable' });
    expect(dialog).toHaveAttribute('open');
    expect(dialog).toHaveTextContent(/free spins/i);
    for (const payline of PAYLINES) {
      expect(dialog).toHaveTextContent(payline.label);
    }

    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Close paytable' }),
    );
    expect(dialog).not.toHaveAttribute('open');
  });

  describe('sound', () => {
    it('plays spinStart on click and one reelStop per reel by the last reel duration', () => {
      vi.useFakeTimers();
      renderTimberRush({ createSpinRng: () => createRngForGrid(LOSING_GRID) });

      fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
      expect(plays('spinStart')).toBe(1);
      expect(plays('reelStop')).toBe(0);

      act(() => {
        vi.advanceTimersByTime(REEL_DURATIONS_MS[0]);
      });
      expect(plays('reelStop')).toBe(1);

      act(() => {
        vi.advanceTimersByTime(MAX_REEL_DURATION - REEL_DURATIONS_MS[0]);
      });
      expect(plays('reelStop')).toBe(5);
      expect(plays('win')).toBe(0);
      expect(plays('wildChop')).toBe(0);
    });

    it('plays win only at settle, never before', () => {
      vi.useFakeTimers();
      renderTimberRush({
        createSpinRng: () => createRngForGrid(BEAR_3X_GRID),
      });

      fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
      act(() => {
        vi.advanceTimersByTime(MAX_REEL_DURATION - 1);
      });
      expect(plays('win')).toBe(0);
      expect(plays('wildChop')).toBe(0);

      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(plays('win')).toBe(1);
    });

    it('plays wildChop when the settled grid has a Wild', () => {
      vi.useFakeTimers();
      renderTimberRush({
        createSpinRng: () => createRngForGrid(WILD_WIN_GRID),
      });

      fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
      act(() => {
        vi.advanceTimersByTime(MAX_REEL_DURATION);
      });
      expect(plays('wildChop')).toBe(1);
    });

    it('plays freeSpinsStart on the trigger and freeSpinsEnd when the summary opens', () => {
      vi.useFakeTimers();
      const grids = [SCATTER_TRIGGER_GRID, LOSING_GRID];
      let call = 0;
      renderTimberRush({
        createSpinRng: () => createRngForGrid(grids[Math.min(call++, 1)]),
      });

      fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
      act(() => {
        vi.advanceTimersByTime(MAX_REEL_DURATION - 1);
      });
      expect(plays('freeSpinsStart')).toBe(0);
      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(plays('freeSpinsStart')).toBe(1);

      for (let i = 0; i < 8; i++) {
        expect(plays('freeSpinsEnd')).toBe(0);
        fireEvent.click(screen.getByRole('button', { name: 'Free Spin' }));
        act(() => {
          vi.advanceTimersByTime(MAX_REEL_DURATION);
        });
      }
      expect(
        screen.getByRole('dialog', { name: /free spins complete/i }),
      ).toHaveAttribute('open');
      expect(plays('freeSpinsEnd')).toBe(1);
    });

    it('plays a single reelStop at settle under reduced motion', () => {
      vi.useFakeTimers();
      vi.stubGlobal(
        'matchMedia',
        vi.fn((query: string) => ({
          matches: query === '(prefers-reduced-motion: reduce)',
          media: query,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        })),
      );
      renderTimberRush({ createSpinRng: () => createRngForGrid(LOSING_GRID) });

      fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
      expect(plays('reelStop')).toBe(0);
      act(() => {
        vi.advanceTimersByTime(REDUCED_MOTION_SPIN_MS);
      });
      expect(plays('reelStop')).toBe(1);
    });

    it('keeps ambience off while muted, starts it once on Spin after unmute, stops it on re-mute, and unloads on unmount', () => {
      vi.useFakeTimers();
      const { unmount } = renderTimberRush({
        createSpinRng: () => createRngForGrid(LOSING_GRID),
      });

      fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
      act(() => {
        vi.advanceTimersByTime(MAX_REEL_DURATION);
      });
      expect(plays('ambience')).toBe(0);

      act(() => {
        useAudio.setState({ muted: false });
      });
      expect(plays('ambience')).toBe(1);

      fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
      act(() => {
        vi.advanceTimersByTime(MAX_REEL_DURATION);
      });
      expect(plays('ambience')).toBe(1);

      act(() => {
        useAudio.setState({ muted: true });
      });
      expect(bank.stop).toHaveBeenCalledWith('ambience');

      unmount();
      expect(bank.unload).toHaveBeenCalled();
    });

    it('never starts ambience on mount, even when unmuted, and starts it on the first Spin', () => {
      useAudio.setState({ muted: false });
      renderTimberRush({ createSpinRng: () => createRngForGrid(LOSING_GRID) });
      expect(plays('ambience')).toBe(0);

      fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
      expect(plays('ambience')).toBe(1);
    });
  });

  it('disables Spin when balance < bet, opens SettingsDialog via Add money, and re-enables after top-up', async () => {
    useWallet.setState({ balance: 5 });
    const router = createMemoryRouter(routes, {
      initialEntries: ['/games/timber-rush'],
    });
    render(<RouterProvider router={router} />);

    const spinBtn = await screen.findByRole(
      'button',
      { name: 'Spin' },
      { timeout: 10_000 },
    );
    expect(spinBtn).toBeDisabled();
    expect(
      screen.getByText('Not enough balance for this bet.'),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Add money' }));
    const settingsDialog = screen.getByRole('dialog', { name: 'Settings' });
    expect(settingsDialog).toHaveAttribute('open');

    await userEvent.click(
      within(settingsDialog).getByRole('button', { name: /\+100/ }),
    );
    await userEvent.click(
      within(settingsDialog).getByRole('button', { name: 'Close settings' }),
    );

    expect(screen.getByRole('button', { name: 'Spin' })).toBeEnabled();
  }, 15_000);
});
