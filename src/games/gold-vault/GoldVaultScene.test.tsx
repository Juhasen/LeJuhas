import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { tickCallbacks } = vi.hoisted(() => ({
  tickCallbacks: [] as Array<(ticker: { deltaMS: number }) => void>,
}));

vi.mock('@pixi/react', async () => {
  const { createPixiReactMock } = await import('../../test/mockPixi.tsx');
  const base = createPixiReactMock();
  return {
    ...base,
    useTick: vi.fn((cb: (ticker: { deltaMS: number }) => void) => {
      tickCallbacks.push(cb);
    }),
  };
});

vi.mock('pixi.js', () => ({
  Assets: {
    get: vi.fn(() => ({})),
  },
  Container: class {},
  Graphics: class {},
  Sprite: class {},
  Text: class {},
  Texture: { EMPTY: {} },
}));

import { createRng } from '../../lib/rng.ts';
import { GoldVaultScene } from './GoldVaultScene.tsx';
import { generateGrid, startBonus, type Cell, type Grid } from './math.ts';
import {
  REEL_DURATIONS_MS,
  REEL_FILLER_COUNTS,
  buildReelStrip,
} from './reelAnimation.ts';

function makeAllCoinGrid(): Grid {
  const coinCell: Cell = {
    kind: 'coin',
    coin: { kind: 'cash', multiplier: 2 },
  };
  const row = [coinCell, coinCell, coinCell, coinCell, coinCell] as const;
  return [row, row, row];
}

function makeStrips(grid: Grid) {
  const rng = createRng(11);
  return [0, 1, 2, 3, 4].map((col) => {
    const colCells = [grid[0][col], grid[1][col], grid[2][col]] as const;
    return buildReelStrip(colCells, colCells, REEL_FILLER_COUNTS[col], rng);
  }) as unknown as readonly [
    readonly Cell[],
    readonly Cell[],
    readonly Cell[],
    readonly Cell[],
    readonly Cell[],
  ];
}

describe('GoldVaultScene', () => {
  beforeEach(() => {
    tickCallbacks.length = 0;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('does not render the base-reel mask Graphics when in Hold-and-Win bonus mode', () => {
    const grid = generateGrid(createRng(7));
    const bonus = startBonus(makeAllCoinGrid(), 10);

    const { container, rerender } = render(
      <GoldVaultScene
        grid={grid}
        bonus={null}
        activeWins={[]}
        isSpinning={false}
        isRespinning={false}
        reelStrips={null}
        reelDurationsMs={REEL_DURATIONS_MS}
        spinId={0}
        reducedMotion={false}
        jackpotReveal={null}
      />,
    );

    // Base mode renders mask + paylines graphics
    expect(
      container.querySelector('pixigraphics[label="reel-mask"]'),
    ).toBeInTheDocument();

    rerender(
      <GoldVaultScene
        grid={grid}
        bonus={bonus}
        activeWins={[]}
        isSpinning={false}
        isRespinning={false}
        reelStrips={null}
        reelDurationsMs={REEL_DURATIONS_MS}
        spinId={1}
        reducedMotion={false}
        jackpotReveal={null}
      />,
    );

    // Bonus mode must NOT render the base-reel mask Graphics
    expect(
      container.querySelector('pixigraphics[label="reel-mask"]'),
    ).not.toBeInTheDocument();
  });

  it('fires onReelStop at most once per column per spinId and never immediately at spin start or under reducedMotion', () => {
    let now = 10_000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);

    const grid = generateGrid(createRng(7));
    const strips = makeStrips(grid);
    const onReelStop = vi.fn();

    const { rerender } = render(
      <GoldVaultScene
        grid={grid}
        bonus={null}
        activeWins={[]}
        isSpinning={true}
        isRespinning={false}
        reelStrips={strips}
        reelDurationsMs={REEL_DURATIONS_MS}
        spinId={1}
        reducedMotion={false}
        jackpotReveal={null}
        onReelStop={onReelStop}
      />,
    );

    const latestTick = () => tickCallbacks[tickCallbacks.length - 1];

    // Immediate tick at t=0 must NOT fire any reel stop
    act(() => {
      latestTick()({ deltaMS: 16 });
    });
    expect(onReelStop).not.toHaveBeenCalled();

    // Advance past reel 0 (500ms) -> fires col 0 once
    now += 520;
    act(() => {
      latestTick()({ deltaMS: 16 });
      latestTick()({ deltaMS: 16 });
    });
    expect(onReelStop).toHaveBeenCalledTimes(1);
    expect(onReelStop).toHaveBeenCalledWith(0);

    // Advance past all reels (1000ms) across multiple ticks -> each col 0..4 fires exactly once
    now += 600;
    act(() => {
      latestTick()({ deltaMS: 16 });
      latestTick()({ deltaMS: 16 });
      latestTick()({ deltaMS: 16 });
    });
    expect(onReelStop).toHaveBeenCalledTimes(5);
    expect(onReelStop.mock.calls.map((c) => c[0])).toEqual([0, 1, 2, 3, 4]);

    // Under reducedMotion, never fires onReelStop even for a new spinId
    onReelStop.mockClear();
    rerender(
      <GoldVaultScene
        grid={grid}
        bonus={null}
        activeWins={[]}
        isSpinning={true}
        isRespinning={false}
        reelStrips={strips}
        reelDurationsMs={REEL_DURATIONS_MS}
        spinId={2}
        reducedMotion={true}
        jackpotReveal={null}
        onReelStop={onReelStop}
      />,
    );
    now += 2000;
    act(() => {
      latestTick()({ deltaMS: 16 });
    });
    expect(onReelStop).not.toHaveBeenCalled();
  });

  it('does not resurrect an auto-cleared jackpot reveal crest on re-render with the same reveal id', () => {
    let now = 20_000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);

    const grid = generateGrid(createRng(7));
    const bonus = startBonus(makeAllCoinGrid(), 10);

    const { container, rerender } = render(
      <GoldVaultScene
        grid={grid}
        bonus={bonus}
        activeWins={[]}
        isSpinning={false}
        isRespinning={false}
        reelStrips={null}
        reelDurationsMs={REEL_DURATIONS_MS}
        spinId={1}
        reducedMotion={false}
        jackpotReveal={{ id: 1, tier: 'major', amountText: '2 500 zł' }}
      />,
    );

    const latestTick = () => tickCallbacks[tickCallbacks.length - 1];
    const revealNode = container.querySelector(
      'pixicontainer[label="jackpot-reveal"]',
    ) as unknown as { visible?: boolean } | null;
    expect(revealNode).not.toBeNull();

    // Advance past 1.8s auto-clear lifetime
    now += 1900;
    act(() => {
      latestTick()({ deltaMS: 16 });
    });
    expect(revealNode?.visible).toBe(false);

    // Re-render with a fresh object reference for the same reveal id (e.g. currency change)
    rerender(
      <GoldVaultScene
        grid={grid}
        bonus={bonus}
        activeWins={[]}
        isSpinning={false}
        isRespinning={false}
        reelStrips={null}
        reelDurationsMs={REEL_DURATIONS_MS}
        spinId={1}
        reducedMotion={false}
        jackpotReveal={{ id: 1, tier: 'major', amountText: '$2,500' }}
      />,
    );

    now += 16;
    act(() => {
      latestTick()({ deltaMS: 16 });
    });
    expect(revealNode?.visible).toBe(false);
  });
});
