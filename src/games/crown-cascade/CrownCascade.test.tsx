import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useAudio } from '../../audio/audioStore.ts';
import { resetSoundManagerForTests } from '../../audio/soundManager.ts';
import { formatBalance } from '../../lib/formatBalance.ts';
import { useWallet } from '../../wallet/walletStore.ts';
import type { CascadeSceneProps } from './CascadeScene.tsx';
import { CrownCascade, type CrownCascadeProps } from './CrownCascade.tsx';
import {
  GRID_COLS,
  GRID_ROWS,
  MAX_WIN_MULTIPLIER,
  SYMBOLS,
  getClusterBaseMultiplier,
  type CascadeSymbolId,
} from './math.ts';
import { computeFallRows } from './tumbleMotion.ts';

interface MockHowlRecord {
  src: string[];
  play: ReturnType<typeof vi.fn>;
}

const { assetsMock, howls } = vi.hoisted(() => ({
  assetsMock: {} as ReturnType<
    typeof import('../../test/mockPixi.tsx').createAssetsMock
  >,
  howls: [] as MockHowlRecord[],
}));

vi.mock('@pixi/react', async () => {
  const { createPixiReactMock } = await import('../../test/mockPixi.tsx');
  return createPixiReactMock();
});

vi.mock('pixi.js', async () => {
  const { createAssetsMock } = await import('../../test/mockPixi.tsx');
  Object.assign(assetsMock, createAssetsMock());
  return {
    Assets: assetsMock.Assets,
    Container: class {},
    Sprite: class {},
    Graphics: class {},
    Text: class {},
    Texture: { EMPTY: {} },
  };
});

vi.mock('howler', () => {
  class MockHowl {
    play = vi.fn();
    stop = vi.fn();
    unload = vi.fn();
    constructor(opts: { src: string[] }) {
      howls.push({ src: opts.src, play: this.play });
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

vi.mock('./CascadeScene.tsx', () => ({
  CascadeScene({
    phase,
    phaseKey,
    reducedMotion,
    fallRows,
  }: CascadeSceneProps) {
    const falling =
      fallRows === null
        ? undefined
        : fallRows.flat().every((rows) => rows === GRID_ROWS)
          ? 'all'
          : fallRows.flat().join(',');
    return (
      <div
        data-testid="cascade-scene"
        data-phase={phase}
        data-phase-key={phaseKey}
        data-reduced-motion={String(reducedMotion)}
        data-falling={falling}
      />
    );
  },
}));

function howlFor(name: string): MockHowlRecord {
  const howl = howls.find((h) => h.src.some((src) => src.includes(name)));
  if (!howl) throw new Error(`No Howl loaded for ${name}`);
  return howl;
}

function allPlayCalls(): unknown[][] {
  return howls.flatMap((h) => h.play.mock.calls);
}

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

async function flushAssetLoads() {
  for (const load of assetsMock.pending.splice(0)) load.resolve();
  await act(async () => {});
}

async function renderCrownCascade(
  props: CrownCascadeProps = {},
  { loadAssets = true }: { loadAssets?: boolean } = {},
) {
  const view = render(
    <MemoryRouter>
      <CrownCascade stepDelayMs={FAST_DELAYS} {...props} />
    </MemoryRouter>,
  );
  if (loadAssets) await flushAssetLoads();
  return view;
}

function mockReducedMotion(): () => void {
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
  return () =>
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: originalMatchMedia,
    });
}

// Two Tumbles: 6 sapphires clear, then 5 emeralds land on now-marked spots.
function createTwoStepRng(): () => number {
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
  return createGridRng(twoStep, refill);
}

function createScatterTriggerRng(): () => number {
  const triggerGrid = makeNonWinningFlat();
  triggerGrid[0] = 'crown';
  triggerGrid[7] = 'crown';
  triggerGrid[14] = 'crown';
  triggerGrid[21] = 'crown';
  return createGridRng(triggerGrid);
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  assetsMock.reset();
  howls.length = 0;
});

describe('CrownCascade', () => {
  it('renders a 6x5 grid, bet presets, Paytable trigger, initial status, and Spin button', async () => {
    await renderCrownCascade();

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

  it('deducts bet on a 0-tumble losing spin and settles after a single drop delay', async () => {
    vi.useFakeTimers();
    const losingFlat = makeNonWinningFlat();
    await renderCrownCascade({
      createSpinRng: () => createGridRng(losingFlat),
    });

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

  it('animates each tumble step with running total, updates Multiplier Spot badges, credits on settle, and resets spots on next base spin', async () => {
    vi.useFakeTimers();

    // 2-step tumble:
    // Step 1: 6 sapphires at (4,0..4) + (3,4) -> marks those spots (1x)
    // Step 2: (3,0..3) + (2,4) emeralds fall into (4,0..4) -> 5 emeralds on 2nd hit (2x each = 10x)!
    const losingFlat = makeNonWinningFlat();

    let spinCall = 0;
    const createSpinRng = () => {
      spinCall++;
      return spinCall === 1 ? createTwoStepRng() : createGridRng(losingFlat);
    };

    await renderCrownCascade({ createSpinRng });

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

  it('triggers Free Spins on 4+ Crown Scatters, deducts 0, locks Bet, and persists Multiplier Spots across Free Spins', async () => {
    vi.useFakeTimers();

    // Base spin: 4 crowns, no cluster win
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
      if (call === 1) return createScatterTriggerRng();
      if (call === 2) return createGridRng(fs1Grid, refill);
      return createGridRng(fs2Grid, refill);
    };

    await renderCrownCascade({ createSpinRng });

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

  it('clears stale base-spin Multiplier Spots immediately when Free Spin 1 starts after a winning trigger spin', async () => {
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

    await renderCrownCascade({ createSpinRng });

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

  it('announces max win cap when a Spin hits 5,000x Bet', async () => {
    vi.useFakeTimers();

    // All 30 cells scepter (15+ tier = 180x) -> keep refilling scepters so spots escalate to 5,000x cap
    const allScepter = Array.from(
      { length: GRID_ROWS * GRID_COLS },
      () => 'scepter' as const,
    );
    await renderCrownCascade({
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

  it('steps through tumble grids using reduced delay when prefers-reduced-motion is active', async () => {
    vi.useFakeTimers();
    const restoreMatchMedia = mockReducedMotion();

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

      await renderCrownCascade({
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
      expect(screen.getByTestId('cascade-scene')).toHaveAttribute(
        'data-reduced-motion',
        'true',
      );
    } finally {
      restoreMatchMedia();
    }
  });

  it('disables Spin on insufficient balance and wires Add money to onOpenSettings', async () => {
    useWallet.setState({ balance: 5 });
    const onOpenSettings = vi.fn();
    await renderCrownCascade({ onOpenSettings });

    expect(screen.getByRole('button', { name: 'Spin' })).toBeDisabled();
    expect(
      screen.getByText('Not enough balance for this bet.'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Add money' }));
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });

  it('credits pending payout once on unmount mid-tumble without double-crediting', async () => {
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

    const { unmount } = await renderCrownCascade({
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

  it('opens and closes CrownPaytableDialog showing paying symbols, cluster tiers, and game rules', async () => {
    await renderCrownCascade();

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

  it('shows a loading status in the board region until assets load, keeping the hidden grid in both states', async () => {
    await renderCrownCascade({}, { loadAssets: false });

    const board = screen.getByRole('region', { name: 'Crown Cascade board' });
    expect(within(board).getByRole('status')).toHaveTextContent(
      'Loading the royal treasury…',
    );
    expect(screen.queryByTestId('cascade-scene')).not.toBeInTheDocument();
    expect(
      screen.getByRole('group', { name: 'Crown Cascade grid' }),
    ).toBeInTheDocument();

    await flushAssetLoads();

    expect(within(board).queryByRole('status')).not.toBeInTheDocument();
    expect(within(board).getByTestId('cascade-scene')).toBeInTheDocument();
    expect(
      screen.getByRole('group', { name: 'Crown Cascade grid' }),
    ).toBeInTheDocument();
  });

  it('feeds the scene the phase, a new phase key and the fall distances for each state-machine step', async () => {
    vi.useFakeTimers();
    await renderCrownCascade({ createSpinRng: createTwoStepRng });

    const scene = screen.getByTestId('cascade-scene');
    expect(scene).toHaveAttribute('data-phase', 'idle');
    expect(scene).toHaveAttribute('data-reduced-motion', 'false');
    const idleKey = Number(scene.getAttribute('data-phase-key'));

    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    expect(scene).toHaveAttribute('data-phase', 'clearing');
    expect(scene).toHaveAttribute('data-falling', 'all');
    const clearingKey = Number(scene.getAttribute('data-phase-key'));
    expect(clearingKey).toBeGreaterThan(idleKey);

    act(() => {
      vi.advanceTimersByTime(FAST_DELAYS.highlight);
    });
    const step1Cleared = new Set(['4-0', '4-1', '4-2', '4-3', '4-4', '3-4']);
    expect(scene).toHaveAttribute('data-phase', 'dropping');
    expect(scene).toHaveAttribute(
      'data-falling',
      computeFallRows(step1Cleared).flat().join(','),
    );
    expect(Number(scene.getAttribute('data-phase-key'))).toBeGreaterThan(
      clearingKey,
    );

    act(() => {
      vi.advanceTimersByTime(FAST_DELAYS.drop);
    });
    expect(scene).toHaveAttribute('data-phase', 'clearing');
    expect(scene).not.toHaveAttribute('data-falling');
  });

  it('plays no sound while muted', async () => {
    vi.useFakeTimers();
    resetSoundManagerForTests();
    fireEvent.pointerDown(window);
    await renderCrownCascade({ createSpinRng: createTwoStepRng });

    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    act(() => {
      vi.advanceTimersByTime(2 * (FAST_DELAYS.highlight + FAST_DELAYS.drop));
    });

    expect(howls.length).toBeGreaterThan(0);
    expect(allPlayCalls()).toEqual([]);
  });

  it('plays the spin whoosh, a rising chime per Tumble and the win jingle once the Spin settles', async () => {
    vi.useFakeTimers();
    useAudio.setState({ muted: false });
    resetSoundManagerForTests();
    fireEvent.pointerDown(window);
    await renderCrownCascade({ createSpinRng: createTwoStepRng });

    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    expect(howlFor('spin').play).toHaveBeenCalledTimes(1);
    expect(howlFor('chime').play.mock.calls).toEqual([['t1']]);

    act(() => {
      vi.advanceTimersByTime(FAST_DELAYS.highlight + FAST_DELAYS.drop);
    });
    expect(howlFor('chime').play.mock.calls).toEqual([['t1'], ['t2']]);

    act(() => {
      vi.advanceTimersByTime(FAST_DELAYS.highlight + FAST_DELAYS.drop - 1);
    });
    expect(howlFor('win').play).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(howlFor('win').play).toHaveBeenCalledTimes(1);
    expect(howlFor('fanfare').play).not.toHaveBeenCalled();
  });

  it('plays the crown fanfare instead of the win jingle when Free Spins trigger', async () => {
    vi.useFakeTimers();
    useAudio.setState({ muted: false });
    resetSoundManagerForTests();
    fireEvent.pointerDown(window);
    await renderCrownCascade({ createSpinRng: createScatterTriggerRng });

    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    act(() => {
      vi.advanceTimersByTime(FAST_DELAYS.drop);
    });

    expect(howlFor('fanfare').play).toHaveBeenCalledTimes(1);
    expect(howlFor('win').play).not.toHaveBeenCalled();
  });
});
