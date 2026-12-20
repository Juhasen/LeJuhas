export const GRID_ROWS = 3;
export const GRID_COLS = 5;
export const GRID_CELLS = 15;

export const BET_PRESETS = [1, 5, 10, 25, 50] as const;
export const DEFAULT_BET = 10;

export const BONUS_TRIGGER_COINS = 6;
export const INITIAL_RESPINS = 3;
export const RESPIN_COIN_PROBABILITY = 0.0685;

export const JACKPOTS = {
  mini: { id: 'mini', label: 'Mini', multiplier: 20 },
  minor: { id: 'minor', label: 'Minor', multiplier: 50 },
  major: { id: 'major', label: 'Major', multiplier: 250 },
  grand: { id: 'grand', label: 'Grand', multiplier: 1000 },
} as const;

export type JackpotId = keyof typeof JACKPOTS;
export type CoinJackpotId = Exclude<JackpotId, 'grand'>;

export const REGULAR_SYMBOLS = [
  {
    id: 'j',
    label: 'Jack',
    glyph: 'J',
    weight: 18,
    payouts: { 3: 1, 4: 2, 5: 5 },
  },
  {
    id: 'q',
    label: 'Queen',
    glyph: 'Q',
    weight: 17,
    payouts: { 3: 1, 4: 3, 5: 6 },
  },
  {
    id: 'k',
    label: 'King',
    glyph: 'K',
    weight: 16,
    payouts: { 3: 1, 4: 4, 5: 8 },
  },
  {
    id: 'a',
    label: 'Ace',
    glyph: 'A',
    weight: 15,
    payouts: { 3: 2, 4: 5, 5: 12 },
  },
  {
    id: 'cash',
    label: 'Cash Stack',
    glyph: '💵',
    weight: 13,
    payouts: { 3: 3, 4: 8, 5: 20 },
  },
  {
    id: 'key',
    label: 'Vault Key',
    glyph: '🔑',
    weight: 11,
    payouts: { 3: 4, 4: 12, 5: 35 },
  },
  {
    id: 'bag',
    label: 'Loot Bag',
    glyph: '💰',
    weight: 9,
    payouts: { 3: 6, 4: 20, 5: 60 },
  },
  {
    id: 'diamond',
    label: 'Vault Diamond',
    glyph: '💎',
    weight: 6,
    payouts: { 3: 10, 4: 40, 5: 150 },
  },
] as const;

export const COIN_SYMBOL = {
  id: 'coin',
  label: 'Gold Coin',
  glyph: '🪙',
  weight: 15,
} as const;

export type RegularSymbol = (typeof REGULAR_SYMBOLS)[number];
export type RegularSymbolId = RegularSymbol['id'];

export const REGULAR_SYMBOL_MAP = Object.fromEntries(
  REGULAR_SYMBOLS.map((symbol) => [symbol.id, symbol]),
) as Record<RegularSymbolId, RegularSymbol>;

const TOTAL_CELL_WEIGHT =
  REGULAR_SYMBOLS.reduce((sum, s) => sum + s.weight, 0) + COIN_SYMBOL.weight;

export type CoinValue =
  | { readonly kind: 'cash'; readonly multiplier: number }
  | {
      readonly kind: 'jackpot';
      readonly jackpot: CoinJackpotId;
      readonly multiplier: number;
    };

export interface WeightedCoinValue {
  readonly value: CoinValue;
  readonly weight: number;
}

export const COIN_VALUES: readonly WeightedCoinValue[] = [
  { value: { kind: 'cash', multiplier: 1 }, weight: 300 },
  { value: { kind: 'cash', multiplier: 2 }, weight: 260 },
  { value: { kind: 'cash', multiplier: 3 }, weight: 160 },
  { value: { kind: 'cash', multiplier: 5 }, weight: 110 },
  { value: { kind: 'cash', multiplier: 8 }, weight: 65 },
  { value: { kind: 'cash', multiplier: 10 }, weight: 45 },
  { value: { kind: 'cash', multiplier: 15 }, weight: 25 },
  { value: { kind: 'cash', multiplier: 25 }, weight: 12 },
  {
    value: { kind: 'jackpot', jackpot: 'mini', multiplier: 20 },
    weight: 15,
  },
  {
    value: { kind: 'jackpot', jackpot: 'minor', multiplier: 50 },
    weight: 6,
  },
  {
    value: { kind: 'jackpot', jackpot: 'major', multiplier: 250 },
    weight: 2,
  },
];

const TOTAL_COIN_WEIGHT = COIN_VALUES.reduce((sum, c) => sum + c.weight, 0);

const COIN_VALUE_LUT: readonly CoinValue[] = COIN_VALUES.flatMap((entry) =>
  Array.from({ length: entry.weight }, () => entry.value),
);

const REGULAR_CELL_LUT: readonly (Cell | null)[] = [
  ...REGULAR_SYMBOLS.flatMap((symbol) => {
    const cell: Cell = { kind: 'symbol', symbol: symbol.id };
    return Array.from({ length: symbol.weight }, () => cell);
  }),
  ...Array.from({ length: COIN_SYMBOL.weight }, () => null),
];

export type Cell =
  | { readonly kind: 'symbol'; readonly symbol: RegularSymbolId }
  | { readonly kind: 'coin'; readonly coin: CoinValue };

export type GridRow = readonly [Cell, Cell, Cell, Cell, Cell];
export type Grid = readonly [GridRow, GridRow, GridRow];

export type BonusCell = CoinValue | null;
export type BonusGridRow = readonly [
  BonusCell,
  BonusCell,
  BonusCell,
  BonusCell,
  BonusCell,
];
export type BonusGrid = readonly [BonusGridRow, BonusGridRow, BonusGridRow];

export type GridPosition = readonly [number, number];

export interface PaylineDefinition {
  readonly id: string;
  readonly label: string;
  readonly positions: readonly [
    GridPosition,
    GridPosition,
    GridPosition,
    GridPosition,
    GridPosition,
  ];
}

function line(
  id: string,
  label: string,
  rows: readonly [number, number, number, number, number],
): PaylineDefinition {
  return {
    id,
    label,
    positions: [
      [rows[0], 0],
      [rows[1], 1],
      [rows[2], 2],
      [rows[3], 3],
      [rows[4], 4],
    ],
  };
}

export const PAYLINES: readonly PaylineDefinition[] = [
  line('middle', 'Middle row', [1, 1, 1, 1, 1]),
  line('top', 'Top row', [0, 0, 0, 0, 0]),
  line('bottom', 'Bottom row', [2, 2, 2, 2, 2]),
  line('v', 'V', [0, 1, 2, 1, 0]),
  line('inv-v', 'Inverted V', [2, 1, 0, 1, 2]),
  line('top-mid-step', 'Top-mid step', [0, 0, 1, 2, 2]),
  line('bottom-mid-step', 'Bottom-mid step', [2, 2, 1, 0, 0]),
  line('mid-top-mid', 'Mid-top-mid', [1, 0, 0, 0, 1]),
  line('mid-bottom-mid', 'Mid-bottom-mid', [1, 2, 2, 2, 1]),
  line('top-mid-top', 'Top-mid-top', [0, 1, 0, 1, 0]),
  line('bottom-mid-bottom', 'Bottom-mid-bottom', [2, 1, 2, 1, 2]),
  line('mid-top-bottom', 'Mid-top-bottom', [1, 0, 1, 2, 1]),
  line('mid-bottom-top', 'Mid-bottom-top', [1, 2, 1, 0, 1]),
  line('arch', 'Arch', [1, 0, 0, 1, 2]),
  line('valley', 'Valley', [1, 2, 2, 1, 0]),
  line('crown', 'Crown', [0, 1, 1, 1, 0]),
  line('bowl', 'Bowl', [2, 1, 1, 1, 2]),
  line('zigzag-down', 'Zigzag down', [0, 0, 1, 0, 0]),
  line('zigzag-up', 'Zigzag up', [2, 2, 1, 2, 2]),
  line('bolt', 'Bolt', [0, 2, 1, 2, 0]),
];

export interface PaylineWin {
  readonly paylineId: string;
  readonly symbol: RegularSymbolId;
  readonly count: 3 | 4 | 5;
  readonly multiplier: number;
  readonly payout: number;
  readonly positions: readonly GridPosition[];
}

export interface BaseSpinResult {
  readonly grid: Grid;
  readonly bet: number;
  readonly wins: readonly PaylineWin[];
  readonly basePayout: number;
  readonly coinCount: number;
  readonly triggersBonus: boolean;
}

export interface BonusState {
  readonly bet: number;
  readonly grid: BonusGrid;
  readonly respinsLeft: number;
  readonly filledCount: number;
  readonly coinPayout: number;
  readonly grandAwarded: boolean;
  readonly totalPayout: number;
  readonly status: 'active' | 'ended';
  readonly lastNewCells: readonly GridPosition[];
  readonly respinCount: number;
}

export interface FullRoundResult {
  readonly totalPayout: number;
  readonly triggeredBonus: boolean;
  readonly grandAwarded: boolean;
}

function assertValidBet(bet: number): void {
  if (!Number.isInteger(bet) || bet < 1) {
    throw new RangeError(`Bet must be a positive integer, received ${bet}`);
  }
}

export function pickCoinValue(rng: () => number): CoinValue {
  const value = rng();
  if (value <= 0) return COIN_VALUE_LUT[0];
  if (value >= 1) return COIN_VALUE_LUT[TOTAL_COIN_WEIGHT - 1];
  return COIN_VALUE_LUT[Math.floor(value * TOTAL_COIN_WEIGHT)];
}

export function pickCell(rng: () => number): Cell {
  const value = rng();
  if (value <= 0) return REGULAR_CELL_LUT[0]!;
  if (value >= 1) return { kind: 'coin', coin: pickCoinValue(rng) };
  const cell = REGULAR_CELL_LUT[Math.floor(value * TOTAL_CELL_WEIGHT)];
  return cell ?? { kind: 'coin', coin: pickCoinValue(rng) };
}

export function generateGrid(rng: () => number): Grid {
  const rows: GridRow[] = [];
  for (let r = 0; r < GRID_ROWS; r++) {
    rows.push([
      pickCell(rng),
      pickCell(rng),
      pickCell(rng),
      pickCell(rng),
      pickCell(rng),
    ]);
  }
  return [rows[0], rows[1], rows[2]];
}

export function evaluatePaylines(grid: Grid, bet: number): PaylineWin[] {
  assertValidBet(bet);

  const wins: PaylineWin[] = [];
  for (const payline of PAYLINES) {
    const [r0, c0] = payline.positions[0];
    const first = grid[r0][c0];
    if (first.kind !== 'symbol') continue;

    let count = 1;
    for (let i = 1; i < payline.positions.length; i++) {
      const [r, c] = payline.positions[i];
      const cell = grid[r][c];
      if (cell.kind === 'symbol' && cell.symbol === first.symbol) {
        count++;
      } else {
        break;
      }
    }

    if (count >= 3) {
      const matchCount = count as 3 | 4 | 5;
      const multiplier = REGULAR_SYMBOL_MAP[first.symbol].payouts[matchCount];
      wins.push({
        paylineId: payline.id,
        symbol: first.symbol,
        count: matchCount,
        multiplier,
        payout: bet * multiplier,
        positions: payline.positions.slice(0, matchCount),
      });
    }
  }
  return wins;
}

export function spin(bet: number, rng: () => number): BaseSpinResult {
  assertValidBet(bet);
  const grid = generateGrid(rng);
  const wins = evaluatePaylines(grid, bet);
  const basePayout = wins.reduce((sum, win) => sum + win.payout, 0);

  let coinCount = 0;
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      if (grid[r][c].kind === 'coin') coinCount++;
    }
  }

  return {
    grid,
    bet,
    wins,
    basePayout,
    coinCount,
    triggersBonus: coinCount >= BONUS_TRIGGER_COINS,
  };
}

export function startBonus(grid: Grid, bet: number): BonusState {
  assertValidBet(bet);

  let filledCount = 0;
  let coinPayout = 0;
  const rows: BonusGridRow[] = [];

  for (let r = 0; r < GRID_ROWS; r++) {
    const row: BonusCell[] = [];
    for (let c = 0; c < GRID_COLS; c++) {
      const cell = grid[r][c];
      if (cell.kind === 'coin') {
        row.push(cell.coin);
        filledCount++;
        coinPayout += bet * cell.coin.multiplier;
      } else {
        row.push(null);
      }
    }
    rows.push(row as unknown as BonusGridRow);
  }

  if (filledCount < BONUS_TRIGGER_COINS) {
    throw new RangeError(
      `Vault Bonus requires at least ${BONUS_TRIGGER_COINS} Coins, received ${filledCount}`,
    );
  }

  const grandAwarded = filledCount === GRID_CELLS;
  const totalPayout =
    coinPayout + (grandAwarded ? bet * JACKPOTS.grand.multiplier : 0);

  return {
    bet,
    grid: [rows[0], rows[1], rows[2]],
    respinsLeft: grandAwarded ? 0 : INITIAL_RESPINS,
    filledCount,
    coinPayout,
    grandAwarded,
    totalPayout,
    status: grandAwarded ? 'ended' : 'active',
    lastNewCells: [],
    respinCount: 0,
  };
}

export function respin(state: BonusState, rng: () => number): BonusState {
  if (state.status === 'ended') return state;

  let filledCount = state.filledCount;
  let coinPayout = state.coinPayout;
  const lastNewCells: GridPosition[] = [];
  const nextRows: BonusGridRow[] = [];

  for (let r = 0; r < GRID_ROWS; r++) {
    const row: BonusCell[] = [];
    for (let c = 0; c < GRID_COLS; c++) {
      const existing = state.grid[r][c];
      if (existing !== null) {
        row.push(existing);
      } else if (rng() < RESPIN_COIN_PROBABILITY) {
        const coin = pickCoinValue(rng);
        row.push(coin);
        filledCount++;
        coinPayout += state.bet * coin.multiplier;
        lastNewCells.push([r, c]);
      } else {
        row.push(null);
      }
    }
    nextRows.push(row as unknown as BonusGridRow);
  }

  const respinCount = state.respinCount + 1;

  if (filledCount === GRID_CELLS) {
    return {
      bet: state.bet,
      grid: [nextRows[0], nextRows[1], nextRows[2]],
      respinsLeft: 0,
      filledCount,
      coinPayout,
      grandAwarded: true,
      totalPayout: coinPayout + state.bet * JACKPOTS.grand.multiplier,
      status: 'ended',
      lastNewCells,
      respinCount,
    };
  }

  if (lastNewCells.length > 0) {
    return {
      bet: state.bet,
      grid: [nextRows[0], nextRows[1], nextRows[2]],
      respinsLeft: INITIAL_RESPINS,
      filledCount,
      coinPayout,
      grandAwarded: false,
      totalPayout: coinPayout,
      status: 'active',
      lastNewCells,
      respinCount,
    };
  }

  const respinsLeft = state.respinsLeft - 1;
  return {
    bet: state.bet,
    grid: [nextRows[0], nextRows[1], nextRows[2]],
    respinsLeft,
    filledCount,
    coinPayout,
    grandAwarded: false,
    totalPayout: coinPayout,
    status: respinsLeft === 0 ? 'ended' : 'active',
    lastNewCells,
    respinCount,
  };
}

export function playFullRound(bet: number, rng: () => number): FullRoundResult {
  const base = spin(bet, rng);
  if (!base.triggersBonus) {
    return {
      totalPayout: base.basePayout,
      triggeredBonus: false,
      grandAwarded: false,
    };
  }

  let bonus = startBonus(base.grid, bet);
  while (bonus.status === 'active') {
    bonus = respin(bonus, rng);
  }

  return {
    totalPayout: base.basePayout + bonus.totalPayout,
    triggeredBonus: true,
    grandAwarded: bonus.grandAwarded,
  };
}
