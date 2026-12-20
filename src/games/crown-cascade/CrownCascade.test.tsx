import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatBalance } from '../../lib/formatBalance.ts';
import { useWallet } from '../../wallet/walletStore.ts';
import { CrownCascade, type CrownCascadeProps } from './CrownCascade.tsx';
import {
  GRID_COLS,
  GRID_ROWS,
  MAX_WIN_MULTIPLIER,
  SYMBOLS,
  getClusterBaseMultiplier,
  type CascadeSymbolId,
} from './math.ts';

const TOTAL_WEIGHT = SYMBOLS.reduce((sum, s) => sum + s.weight, 0);

function rngValueFor(symbolId: CascadeSymbolId): number {
  let acc = 0;
  for (const s of SYMBOLS) {
    if (s.id === symbolId) {
      return (acc + 0.5) / TOTAL_WEIGHT;
    }
    acc += s.weight;
  }
  throw new Error(`Unknown symbol ${symbolId}`);
}

function createGridRng(
  gridSymbols: readonly CascadeSymbolId[],
  refillSymbols: readonly CascadeSymbolId[] = [],
): () => number {
  const seq = [
    ...gridSymbols.map(rngValueFor),
    ...refillSymbols.map(rngValueFor),
  ];
  let idx = 0;
  return () => seq[idx++ % seq.length];
}

function makeNonWinningFlat(): CascadeSymbolId[] {
  const cycle: CascadeSymbolId[] = [
    'sapphire',
    'emerald',
    'ruby',
    'amethyst',
    'goblet',
    'ring',
    'scepter',
  ];
  const cells: CascadeSymbolId[] = [];
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      cells.push(cycle[(r * 3 + c) % cycle.length]);
    }
  }
  return cells;
}

const FAST_DELAYS = { highlight: 100, drop: 80, reduced: 40 } as const;

function renderCrownCascade(props: CrownCascadeProps = {}) {
  return render(
    <MemoryRouter>
      <CrownCascade stepDelayMs={FAST_DELAYS} {...props} />
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('CrownCascade', () => {
  it('renders a 6x5 grid, bet presets, Paytable trigger, initial status, and Spin button', () => {
    renderCrownCascade();

    const grid = screen.getByRole('group', { name: 'Crown Cascade grid' });
    expect(grid.querySelectorAll('[data-symbol]')).toHaveLength(30);

    const betGroup = screen.getByRole('group', { name: 'Bet' });
    for (const preset of ['1', '5', '10', '25', '50']) {
      expect(
        within(betGroup).getByRole('radio', { name: preset }),
      ).toBeInTheDocument();
    }
    expect(within(betGroup).getByRole('radio', { name: '10' })).toBeChecked();

    expect(screen.getByRole('button', { name: 'Spin' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Paytable' })).toBeEnabled();
    expect(
      screen.getByText('Select a bet and press Spin.'),
    ).toBeInTheDocument();
  });

  it('deducts bet on a 0-tumble losing spin and settles after a single drop delay', () => {
    vi.useFakeTimers();
    const losingFlat = makeNonWinningFlat();
    renderCrownCascade({ createSpinRng: () => createGridRng(losingFlat) });

    fireEvent.click(screen.getByRole('radio', { name: '25' }));
    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));

    expect(useWallet.getState().balance).toBe(975);
    expect(screen.getByRole('button', { name: 'Spinning…' })).toBeDisabled();

    act(() => {
      vi.advanceTimersByTime(FAST_DELAYS.drop);
    });

    expect(screen.getByRole('button', { name: 'Spin' })).toBeEnabled();
    expect(screen.getAllByRole('status')[0]).toHaveTextContent(
      'Spin 1: No win. Try again.',
    );
  });

  it('animates each tumble step with running total, updates Multiplier Spot badges, credits on settle, and resets spots on next base spin', () => {
    vi.useFakeTimers();

    // 2-step tumble:
    // Step 1: 6 sapphires at (4,0..4) + (3,4) -> marks those spots (1x)
    // Step 2: (3,0..3) + (2,4) emeralds fall into (4,0..4) -> 5 emeralds on 2nd hit (2x each = 10x)!
    const twoStep = makeNonWinningFlat();
    for (let c = 0; c < 5; c++) {
      twoStep[4 * GRID_COLS + c] = 'sapphire';
      twoStep[3 * GRID_COLS + c] = 'emerald';
      twoStep[2 * GRID_COLS + c] = c % 2 === 0 ? 'ruby' : 'amethyst';
    }
    twoStep[4 * GRID_COLS + 5] = 'goblet';
    twoStep[3 * GRID_COLS + 5] = 'ring';
    twoStep[3 * GRID_COLS + 4] = 'sapphire';
    twoStep[2 * GRID_COLS + 4] = 'emerald';
    twoStep[1 * GRID_COLS + 4] = 'ruby';

    const refill: CascadeSymbolId[] = [
      'goblet',
      'ring',
      'scepter',
      'ruby',
      'amethyst',
      'goblet',
      'ring',
      'scepter',
      'ruby',
      'amethyst',
      'goblet',
    ];
    const losingFlat = makeNonWinningFlat();

    let spinCall = 0;
    const createSpinRng = () => {
      spinCall++;
      return spinCall === 1
        ? createGridRng(twoStep, refill)
        : createGridRng(losingFlat);
    };

    renderCrownCascade({ createSpinRng });

    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    expect(useWallet.getState().balance).toBe(990);

    const grid = screen.getByRole('group', { name: 'Crown Cascade grid' });
    const step1Win = 10 * getClusterBaseMultiplier('sapphire', 6);
    const step2Win = 10 * getClusterBaseMultiplier('emerald', 5) * 10;
    const totalWin = step1Win + step2Win;

    // Immediately in Step 1 clearing phase
    expect(grid).toHaveAttribute('data-phase', 'clearing');
    expect(screen.getAllByRole('status')[0].textContent).toContain(
      formatBalance(step1Win, 'PLN'),
    );
    // Payout not credited yet while mid-tumble
    expect(useWallet.getState().balance).toBe(990);

    // Advance past Step 1 highlight -> dropping phase
    act(() => {
      vi.advanceTimersByTime(FAST_DELAYS.highlight);
    });
    expect(grid).toHaveAttribute('data-phase', 'dropping');

    // Advance past Step 1 drop -> Step 2 clearing phase with 2x spot badges
    act(() => {
      vi.advanceTimersByTime(FAST_DELAYS.drop);
    });
    expect(grid).toHaveAttribute('data-phase', 'clearing');
    expect(grid.querySelectorAll('[data-spot-multiplier="2"]')).toHaveLength(5);
    expect(screen.getAllByRole('status')[0].textContent).toContain(
      formatBalance(totalWin, 'PLN'),
    );

    // Advance through Step 2 highlight + drop -> settled
    act(() => {
      vi.advanceTimersByTime(FAST_DELAYS.highlight + FAST_DELAYS.drop);
    });

    expect(screen.getByRole('button', { name: 'Spin' })).toBeEnabled();
    expect(useWallet.getState().balance).toBe(990 + totalWin);
    expect(screen.getAllByRole('status')[0].textContent).toContain(
      `Spin 1: Won ${formatBalance(totalWin, 'PLN')}`,
    );

    // Next base spin resets Multiplier Spots
    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    expect(grid.querySelectorAll('[data-spot-multiplier]')).toHaveLength(0);
    act(() => {
      vi.advanceTimersByTime(FAST_DELAYS.drop);
    });
    expect(grid.querySelectorAll('[data-spot-multiplier]')).toHaveLength(0);
  });

  it('triggers Free Spins on 4+ Crown Scatters, deducts 0, locks Bet, and persists Multiplier Spots across Free Spins', () => {
    vi.useFakeTimers();

    // Base spin: 4 crowns, no cluster win
    const triggerGrid = makeNonWinningFlat();
    triggerGrid[0] = 'crown';
    triggerGrid[7] = 'crown';
    triggerGrid[14] = 'crown';
    triggerGrid[21] = 'crown';

    // Free Spin 1: 5 sapphires in bottom row cols 0..4 -> marks those 5 cells (hits=1)
    const fs1Grid = makeNonWinningFlat();
    for (let c = 0; c < 5; c++) {
      fs1Grid[4 * GRID_COLS + c] = 'sapphire';
      fs1Grid[3 * GRID_COLS + c] = c % 2 === 0 ? 'emerald' : 'ruby';
    }
    fs1Grid[4 * GRID_COLS + 5] = 'goblet';

    // Free Spin 2: 5 sapphires in bottom row cols 0..4 again -> hits=2 -> 2x badges persist!
    const fs2Grid = [...fs1Grid];
    const refill: CascadeSymbolId[] = [
      'goblet',
      'ring',
      'scepter',
      'ruby',
      'amethyst',
    ];

    let call = 0;
    const createSpinRng = () => {
      call++;
      if (call === 1) return createGridRng(triggerGrid);
      if (call === 2) return createGridRng(fs1Grid, refill);
      return createGridRng(fs2Grid, refill);
    };

    renderCrownCascade({ createSpinRng });

    // Base spin triggers Free Spins
    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    act(() => {
      vi.advanceTimersByTime(FAST_DELAYS.drop);
    });
    expect(useWallet.getState().balance).toBe(990);
    expect(screen.getByText(/Free Spins: 10 left/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Free Spin (10 left)' }),
    ).toBeEnabled();

    // Bet selector locked during Free Spins
    const betGroup = screen.getByRole('group', { name: 'Bet' });
    expect(within(betGroup).getByRole('radio', { name: '25' })).toBeDisabled();

    // Free Spin 1: deducts 0, marks 5 spots (hits=1)
    fireEvent.click(
      screen.getByRole('button', { name: 'Free Spin (10 left)' }),
    );
    expect(useWallet.getState().balance).toBe(990);
    act(() => {
      vi.advanceTimersByTime(FAST_DELAYS.highlight + FAST_DELAYS.drop);
    });
    const fs1Win = 10 * getClusterBaseMultiplier('sapphire', 5);
    expect(useWallet.getState().balance).toBe(990 + fs1Win);
    expect(
      screen.getByRole('button', { name: 'Free Spin (9 left)' }),
    ).toBeEnabled();

    // Free Spin 2: spots persisted from FS1 -> hitting same cells produces 2x badges (5 * 2 = 10x)
    fireEvent.click(screen.getByRole('button', { name: 'Free Spin (9 left)' }));
    const grid = screen.getByRole('group', { name: 'Crown Cascade grid' });
    expect(grid.querySelectorAll('[data-spot-multiplier="2"]')).toHaveLength(5);

    act(() => {
      vi.advanceTimersByTime(FAST_DELAYS.highlight + FAST_DELAYS.drop);
    });
    const fs2Win = 10 * getClusterBaseMultiplier('sapphire', 5) * 10;
    expect(useWallet.getState().balance).toBe(990 + fs1Win + fs2Win);
  });

  it('clears stale base-spin Multiplier Spots immediately when Free Spin 1 starts after a winning trigger spin', () => {
    vi.useFakeTimers();

    // Base spin: 5 sapphires in bottom row cols 0..4 + 4 crowns in top rows
    const winTriggerGrid = makeNonWinningFlat();
    for (let c = 0; c < 5; c++) {
      winTriggerGrid[4 * GRID_COLS + c] = 'sapphire';
      winTriggerGrid[3 * GRID_COLS + c] = c % 2 === 0 ? 'emerald' : 'ruby';
    }
    winTriggerGrid[4 * GRID_COLS + 5] = 'goblet';
    winTriggerGrid[0 * GRID_COLS + 0] = 'crown';
    winTriggerGrid[0 * GRID_COLS + 2] = 'crown';
    winTriggerGrid[1 * GRID_COLS + 1] = 'crown';
    winTriggerGrid[1 * GRID_COLS + 4] = 'crown';

    const refill: CascadeSymbolId[] = [
      'goblet',
      'ring',
      'scepter',
      'ruby',
      'amethyst',
    ];
    const losingFs1 = makeNonWinningFlat();

    let call = 0;
    const createSpinRng = () => {
      call++;
      return call === 1
        ? createGridRng(winTriggerGrid, refill)
        : createGridRng(losingFs1);
    };

    renderCrownCascade({ createSpinRng });

    // Base spin wins cluster (marks 5 spots) and awards 10 Free Spins
    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    act(() => {
      vi.advanceTimersByTime(FAST_DELAYS.highlight + FAST_DELAYS.drop);
    });

    const grid = screen.getByRole('group', { name: 'Crown Cascade grid' });
    expect(grid.querySelectorAll('[data-spot-hits]')).toHaveLength(5);
    expect(
      screen.getByRole('button', { name: 'Free Spin (10 left)' }),
    ).toBeEnabled();

    // Start 0-tumble Free Spin 1: stale base-spin spots must clear immediately during dropping phase
    fireEvent.click(
      screen.getByRole('button', { name: 'Free Spin (10 left)' }),
    );
    expect(grid).toHaveAttribute('data-phase', 'dropping');
    expect(grid.querySelectorAll('[data-spot-hits]')).toHaveLength(0);
    expect(grid.querySelectorAll('[data-spot-multiplier]')).toHaveLength(0);

    act(() => {
      vi.advanceTimersByTime(FAST_DELAYS.drop);
    });
    expect(grid.querySelectorAll('[data-spot-hits]')).toHaveLength(0);
  });

  it('announces max win cap when a Spin hits 5,000x Bet', () => {
    vi.useFakeTimers();

    // All 30 cells scepter (15+ tier = 180x) -> keep refilling scepters so spots escalate to 5,000x cap
    const allScepter = Array.from(
      { length: GRID_ROWS * GRID_COLS },
      () => 'scepter' as const,
    );
    renderCrownCascade({
      createSpinRng: () => createGridRng(allScepter, ['scepter']),
    });

    fireEvent.click(screen.getByRole('radio', { name: '1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));

    act(() => {
      vi.advanceTimersByTime(5000);
    });

    expect(screen.getByRole('button', { name: 'Spin' })).toBeEnabled();
    expect(useWallet.getState().balance).toBe(999 + MAX_WIN_MULTIPLIER);
    expect(screen.getAllByRole('status')[0]).toHaveTextContent(/max win cap/i);
  });

  it('steps through tumble grids using reduced delay when prefers-reduced-motion is active', () => {
    vi.useFakeTimers();
    const originalMatchMedia = window.matchMedia;
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: (query: string) =>
        ({
          matches: query === '(prefers-reduced-motion: reduce)',
          media: query,
          onchange: null,
          addListener: () => {},
          removeListener: () => {},
          addEventListener: () => {},
          removeEventListener: () => {},
          dispatchEvent: () => false,
        }) as MediaQueryList,
    });

    try {
      const winGrid = makeNonWinningFlat();
      for (let c = 0; c < 5; c++) {
        winGrid[4 * GRID_COLS + c] = 'sapphire';
        winGrid[3 * GRID_COLS + c] = c % 2 === 0 ? 'emerald' : 'ruby';
      }
      winGrid[4 * GRID_COLS + 5] = 'goblet';

      const refill: CascadeSymbolId[] = [
        'goblet',
        'ring',
        'scepter',
        'ruby',
        'amethyst',
      ];

      renderCrownCascade({
        createSpinRng: () => createGridRng(winGrid, refill),
      });

      fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
      const grid = screen.getByRole('group', { name: 'Crown Cascade grid' });
      expect(grid).toHaveAttribute('data-phase', 'clearing');

      act(() => {
        vi.advanceTimersByTime(FAST_DELAYS.reduced);
      });
      expect(grid).toHaveAttribute('data-phase', 'dropping');

      act(() => {
        vi.advanceTimersByTime(FAST_DELAYS.reduced);
      });
      expect(screen.getByRole('button', { name: 'Spin' })).toBeEnabled();
    } finally {
      Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        writable: true,
        value: originalMatchMedia,
      });
    }
  });

  it('disables Spin on insufficient balance and wires Add money to onOpenSettings', () => {
    useWallet.setState({ balance: 5 });
    const onOpenSettings = vi.fn();
    renderCrownCascade({ onOpenSettings });

    expect(screen.getByRole('button', { name: 'Spin' })).toBeDisabled();
    expect(
      screen.getByText('Not enough balance for this bet.'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Add money' }));
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });

  it('credits pending payout once on unmount mid-tumble without double-crediting', () => {
    vi.useFakeTimers();

    const winGrid = makeNonWinningFlat();
    for (let c = 0; c < 5; c++) {
      winGrid[4 * GRID_COLS + c] = 'sapphire';
      winGrid[3 * GRID_COLS + c] = c % 2 === 0 ? 'emerald' : 'ruby';
    }
    winGrid[4 * GRID_COLS + 5] = 'goblet';
    const refill: CascadeSymbolId[] = [
      'goblet',
      'ring',
      'scepter',
      'ruby',
      'amethyst',
    ];

    const { unmount } = renderCrownCascade({
      createSpinRng: () => createGridRng(winGrid, refill),
    });

    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    expect(useWallet.getState().balance).toBe(990);

    unmount();

    const expectedWin = 10 * getClusterBaseMultiplier('sapphire', 5);
    expect(useWallet.getState().balance).toBe(990 + expectedWin);

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(useWallet.getState().balance).toBe(990 + expectedWin);
  });

  it('opens and closes CrownPaytableDialog showing paying symbols, cluster tiers, and game rules', () => {
    renderCrownCascade();

    fireEvent.click(screen.getByRole('button', { name: 'Paytable' }));
    const dialog = screen.getByRole('dialog', {
      name: 'Crown Cascade Paytable',
    });
    expect(dialog).toHaveAttribute('open');
    expect(within(dialog).getByText('Royal Scepter')).toBeInTheDocument();
    expect(within(dialog).getByText('Sapphire')).toBeInTheDocument();
    expect(within(dialog).getByText(/128×/)).toBeInTheDocument();
    expect(within(dialog).getByText(/5,000×/)).toBeInTheDocument();

    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Close paytable' }),
    );
    expect(dialog).not.toHaveAttribute('open');
  });
});
