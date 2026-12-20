import { describe, expect, it } from 'vitest';
import { createRng } from '../../lib/rng.ts';
import {
  BET_PRESETS,
  BONUS_TRIGGER_COINS,
  COIN_VALUES,
  DEFAULT_BET,
  GRID_CELLS,
  GRID_COLS,
  GRID_ROWS,
  INITIAL_RESPINS,
  JACKPOTS,
  PAYLINES,
  REGULAR_SYMBOLS,
  RESPIN_COIN_PROBABILITY,
  evaluatePaylines,
  playFullRound,
  respin,
  spin,
  startBonus,
  type Cell,
  type CoinValue,
  type Grid,
  type RegularSymbolId,
} from './math.ts';

function sym(symbol: RegularSymbolId): Cell {
  return { kind: 'symbol', symbol };
}

function cashCoin(multiplier: number): Cell {
  return { kind: 'coin', coin: { kind: 'cash', multiplier } };
}

function jackpotCoin(
  jackpot: 'mini' | 'minor' | 'major',
  multiplier: number,
): Cell {
  return { kind: 'coin', coin: { kind: 'jackpot', jackpot, multiplier } };
}

function makeGrid(rows: [Cell[], Cell[], Cell[]]): Grid {
  return rows as unknown as Grid;
}

const LOSING_GRID: Grid = makeGrid([
  [sym('j'), sym('q'), sym('k'), sym('a'), sym('cash')],
  [sym('key'), sym('bag'), sym('diamond'), sym('j'), sym('q')],
  [sym('k'), sym('a'), sym('cash'), sym('key'), sym('bag')],
]);

describe('Gold Vault math constants', () => {
  it('defines 5x3 grid, bet presets, 4 fixed jackpots, 8 regular symbols, 20 paylines, and coin values', () => {
    expect(GRID_ROWS).toBe(3);
    expect(GRID_COLS).toBe(5);
    expect(GRID_CELLS).toBe(15);
    expect(BET_PRESETS).toEqual([1, 5, 10, 25, 50]);
    expect(DEFAULT_BET).toBe(10);
    expect(REGULAR_SYMBOLS).toHaveLength(8);
    expect(PAYLINES).toHaveLength(20);
    expect(BONUS_TRIGGER_COINS).toBe(6);
    expect(INITIAL_RESPINS).toBe(3);
    expect(RESPIN_COIN_PROBABILITY).toBe(0.0685);
    expect(JACKPOTS.mini.multiplier).toBe(20);
    expect(JACKPOTS.minor.multiplier).toBe(50);
    expect(JACKPOTS.major.multiplier).toBe(250);
    expect(JACKPOTS.grand.multiplier).toBe(1000);

    const coinWeightSum = COIN_VALUES.reduce((s, c) => s + c.weight, 0);
    expect(coinWeightSum).toBe(1000);
  });
});

describe('evaluatePaylines', () => {
  it('returns no wins on a losing grid', () => {
    expect(evaluatePaylines(LOSING_GRID, 10)).toEqual([]);
  });

  it('evaluates 3x, 4x, and 5x left-to-right wins with exact winning cell positions', () => {
    const grid3x = makeGrid([
      [sym('diamond'), sym('diamond'), sym('diamond'), sym('j'), sym('q')],
      [sym('k'), sym('a'), sym('cash'), sym('key'), sym('bag')],
      [sym('q'), sym('k'), sym('a'), sym('cash'), sym('key')],
    ]);
    const wins3 = evaluatePaylines(grid3x, 10);
    const top3 = wins3.find((w) => w.paylineId === 'top');
    expect(top3).toBeDefined();
    expect(top3?.count).toBe(3);
    expect(top3?.multiplier).toBe(10);
    expect(top3?.payout).toBe(100);
    expect(top3?.positions).toEqual([
      [0, 0],
      [0, 1],
      [0, 2],
    ]);

    const grid4x = makeGrid([
      [sym('bag'), sym('bag'), sym('bag'), sym('bag'), sym('q')],
      [sym('k'), sym('a'), sym('cash'), sym('key'), sym('j')],
      [sym('q'), sym('k'), sym('a'), sym('cash'), sym('key')],
    ]);
    const wins4 = evaluatePaylines(grid4x, 10);
    const top4 = wins4.find((w) => w.paylineId === 'top');
    expect(top4?.count).toBe(4);
    expect(top4?.multiplier).toBe(20);
    expect(top4?.payout).toBe(200);
    expect(top4?.positions).toHaveLength(4);

    const grid5x = makeGrid([
      [sym('k'), sym('a'), sym('cash'), sym('key'), sym('bag')],
      [
        sym('diamond'),
        sym('diamond'),
        sym('diamond'),
        sym('diamond'),
        sym('diamond'),
      ],
      [sym('q'), sym('k'), sym('a'), sym('cash'), sym('key')],
    ]);
    const wins5 = evaluatePaylines(grid5x, 10);
    const mid5 = wins5.find((w) => w.paylineId === 'middle');
    expect(mid5?.count).toBe(5);
    expect(mid5?.multiplier).toBe(150);
    expect(mid5?.payout).toBe(1500);
    expect(mid5?.positions).toHaveLength(5);
  });

  it('blocks paylines when a Coin appears in column 0 or breaks a run', () => {
    const coinFirst = makeGrid([
      [
        cashCoin(5),
        sym('diamond'),
        sym('diamond'),
        sym('diamond'),
        sym('diamond'),
      ],
      [sym('k'), sym('a'), sym('cash'), sym('key'), sym('bag')],
      [sym('q'), sym('k'), sym('a'), sym('cash'), sym('key')],
    ]);
    expect(
      evaluatePaylines(coinFirst, 10).find((w) => w.paylineId === 'top'),
    ).toBeUndefined();

    const coinMiddle = makeGrid([
      [
        sym('diamond'),
        sym('diamond'),
        cashCoin(5),
        sym('diamond'),
        sym('diamond'),
      ],
      [sym('k'), sym('a'), sym('cash'), sym('key'), sym('bag')],
      [sym('q'), sym('k'), sym('a'), sym('cash'), sym('key')],
    ]);
    expect(
      evaluatePaylines(coinMiddle, 10).find((w) => w.paylineId === 'top'),
    ).toBeUndefined();
  });

  it('sums multiple winning paylines and scales linearly with bet', () => {
    const allJacks = makeGrid([
      [sym('j'), sym('j'), sym('j'), sym('j'), sym('j')],
      [sym('j'), sym('j'), sym('j'), sym('j'), sym('j')],
      [sym('j'), sym('j'), sym('j'), sym('j'), sym('j')],
    ]);
    const winsAt1 = evaluatePaylines(allJacks, 1);
    const winsAt25 = evaluatePaylines(allJacks, 25);
    expect(winsAt1).toHaveLength(20);
    // 20 lines * 5x Jack (5) * bet
    expect(winsAt1.reduce((s, w) => s + w.payout, 0)).toBe(100);
    expect(winsAt25.reduce((s, w) => s + w.payout, 0)).toBe(2500);
  });

  it.each([0, -5, 1.5, Number.NaN])(
    'throws RangeError for invalid bet %s',
    (bet) => {
      expect(() => evaluatePaylines(LOSING_GRID, bet)).toThrow(RangeError);
      expect(() => spin(bet, createRng(1))).toThrow(RangeError);
    },
  );
});

describe('spin', () => {
  it('generates a deterministic 5x3 grid and accurately counts coins and triggersBonus', () => {
    const a = spin(10, createRng(42));
    const b = spin(10, createRng(42));
    expect(a).toEqual(b);
    expect(a.grid).toHaveLength(3);
    for (const row of a.grid) {
      expect(row).toHaveLength(5);
    }
    const countedCoins = a.grid
      .flat()
      .filter((cell) => cell.kind === 'coin').length;
    expect(a.coinCount).toBe(countedCoins);
    expect(a.triggersBonus).toBe(countedCoins >= BONUS_TRIGGER_COINS);
  });
});

describe('startBonus and respin state machine', () => {
  const sixCoinGrid: Grid = makeGrid([
    [cashCoin(2), sym('j'), cashCoin(5), sym('q'), jackpotCoin('mini', 20)],
    [sym('k'), cashCoin(1), sym('a'), cashCoin(3), sym('cash')],
    [sym('key'), sym('bag'), cashCoin(10), sym('diamond'), sym('j')],
  ]);

  const fullCoinGrid: Grid = makeGrid([
    [cashCoin(1), cashCoin(1), cashCoin(1), cashCoin(1), cashCoin(1)],
    [cashCoin(2), cashCoin(2), cashCoin(2), cashCoin(2), cashCoin(2)],
    [cashCoin(3), cashCoin(3), cashCoin(3), cashCoin(3), cashCoin(3)],
  ]);

  it('rejects startBonus with fewer than 6 coins or invalid bet', () => {
    expect(() => startBonus(LOSING_GRID, 10)).toThrow(RangeError);
    expect(() => startBonus(sixCoinGrid, 0)).toThrow(RangeError);
  });

  it('preserves locked Coin positions, clears regular symbols, and starts with 3 respins', () => {
    const state = startBonus(sixCoinGrid, 10);
    expect(state.status).toBe('active');
    expect(state.respinsLeft).toBe(3);
    expect(state.filledCount).toBe(6);
    expect(state.grandAwarded).toBe(false);
    // (2 + 5 + 20 + 1 + 3 + 10) * 10 = 410
    expect(state.coinPayout).toBe(410);
    expect(state.totalPayout).toBe(410);
    expect(state.grid[0][0]).toEqual({ kind: 'cash', multiplier: 2 });
    expect(state.grid[0][1]).toBeNull();
    expect(state.grid[0][4]).toEqual({
      kind: 'jackpot',
      jackpot: 'mini',
      multiplier: 20,
    });
  });

  it('immediately ends and awards Grand when all 15 cells are Coins on startBonus', () => {
    const state = startBonus(fullCoinGrid, 10);
    expect(state.status).toBe('ended');
    expect(state.respinsLeft).toBe(0);
    expect(state.filledCount).toBe(15);
    expect(state.grandAwarded).toBe(true);
    // Coin sum = (5*1 + 5*2 + 5*3) * 10 = 300; Grand = 1000 * 10 = 10000
    expect(state.coinPayout).toBe(300);
    expect(state.totalPayout).toBe(10300);
  });

  it('decrements respins on a blank respin and ends at 0 without Grand', () => {
    const initial = startBonus(sixCoinGrid, 10);
    const missRng = () => 0.99;

    const r1 = respin(initial, missRng);
    expect(r1.respinsLeft).toBe(2);
    expect(r1.status).toBe('active');
    expect(r1.lastNewCells).toEqual([]);

    const r2 = respin(r1, missRng);
    expect(r2.respinsLeft).toBe(1);
    expect(r2.status).toBe('active');

    const r3 = respin(r2, missRng);
    expect(r3.respinsLeft).toBe(0);
    expect(r3.status).toBe('ended');
    expect(r3.grandAwarded).toBe(false);
    expect(r3.totalPayout).toBe(410);

    // Idempotent once ended
    expect(respin(r3, () => 0)).toBe(r3);
  });

  it('resets respins to 3 when at least one new Coin lands', () => {
    const initial = startBonus(sixCoinGrid, 10);
    const afterMiss = respin(initial, () => 0.99);
    expect(afterMiss.respinsLeft).toBe(2);

    // First empty cell [0, 1] hits (< 0.0685), coin roll = 0 (1x cash), remaining empty cells miss (0.99)
    const seq = [0.01, 0, 0.99, 0.99, 0.99, 0.99, 0.99, 0.99, 0.99, 0.99];
    let i = 0;
    const afterHit = respin(afterMiss, () => seq[i++] ?? 0.99);

    expect(afterHit.respinsLeft).toBe(3);
    expect(afterHit.status).toBe('active');
    expect(afterHit.filledCount).toBe(7);
    expect(afterHit.lastNewCells).toEqual([[0, 1]]);
    expect(afterHit.grid[0][1]).toEqual<CoinValue>({
      kind: 'cash',
      multiplier: 1,
    });
    expect(afterHit.coinPayout).toBe(420);
    expect(afterHit.totalPayout).toBe(420);
  });

  it('ends immediately and awards Grand when respin fills the 15th cell', () => {
    const fourteenCoinGrid: Grid = makeGrid([
      [cashCoin(1), cashCoin(1), cashCoin(1), cashCoin(1), cashCoin(1)],
      [cashCoin(2), cashCoin(2), cashCoin(2), cashCoin(2), cashCoin(2)],
      [cashCoin(3), cashCoin(3), cashCoin(3), cashCoin(3), sym('j')],
    ]);
    const initial = startBonus(fourteenCoinGrid, 10);
    expect(initial.filledCount).toBe(14);
    expect(initial.status).toBe('active');

    // Only 1 empty cell [2, 4]: hit with 0.01, coin roll 0 -> 1x cash
    const seq = [0.01, 0];
    let i = 0;
    const ended = respin(initial, () => seq[i++] ?? 0.99);

    expect(ended.filledCount).toBe(15);
    expect(ended.status).toBe('ended');
    expect(ended.respinsLeft).toBe(0);
    expect(ended.grandAwarded).toBe(true);
    // Previous coins: (5*1 + 5*2 + 4*3) * 10 = 270; new coin: 10; Grand: 10000
    expect(ended.coinPayout).toBe(280);
    expect(ended.totalPayout).toBe(10280);
    expect(ended.lastNewCells).toEqual([[2, 4]]);
  });
});

describe('Monte Carlo RTP and bonus trigger frequency', () => {
  it('stays within 94%-97% RTP and 1/200 to 1/100 bonus trigger frequency over 1,000,000 rounds', () => {
    const rounds = 1_000_000;
    const bet = 1;
    const rng = createRng(20260419);

    let totalReturn = 0;
    let bonusTriggers = 0;
    let grandHits = 0;

    for (let i = 0; i < rounds; i++) {
      const outcome = playFullRound(bet, rng);
      totalReturn += outcome.totalPayout;
      if (outcome.triggeredBonus) bonusTriggers++;
      if (outcome.grandAwarded) grandHits++;
    }

    const rtp = totalReturn / (rounds * bet);
    const triggerRate = bonusTriggers / rounds;
    const oneInN = rounds / bonusTriggers;

    console.info(
      `[Gold Vault Monte Carlo] rounds=${rounds} RTP=${(rtp * 100).toFixed(2)}% bonusRate=${(triggerRate * 100).toFixed(4)}% (1 in ${oneInN.toFixed(1)} Spins) grandHits=${grandHits}`,
    );

    expect(rtp).toBeGreaterThanOrEqual(0.94);
    expect(rtp).toBeLessThanOrEqual(0.97);
    expect(triggerRate).toBeGreaterThanOrEqual(1 / 200);
    expect(triggerRate).toBeLessThanOrEqual(1 / 100);
  }, 30_000);
});
