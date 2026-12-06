export const GRID_ROWS = 3;
export const GRID_COLS = 3;

export const BET_PRESETS = [1, 5, 10, 25, 50] as const;
export const DEFAULT_BET = 10;

export const SYMBOLS = [
  { id: 'cherry', label: 'Cherry', glyph: '🍒', weight: 10, multiplier: 3 },
  { id: 'lemon', label: 'Lemon', glyph: '🍋', weight: 9, multiplier: 4 },
  { id: 'grape', label: 'Grape', glyph: '🍇', weight: 7, multiplier: 6 },
  { id: 'bell', label: 'Bell', glyph: '🔔', weight: 5, multiplier: 10 },
  { id: 'bar', label: 'Bar', glyph: 'BAR', weight: 4, multiplier: 15 },
  { id: 'diamond', label: 'Diamond', glyph: '💎', weight: 3, multiplier: 30 },
  { id: 'seven', label: 'Seven', glyph: '7', weight: 2, multiplier: 100 },
] as const;

export type SlotSymbol = (typeof SYMBOLS)[number];
export type SymbolId = SlotSymbol['id'];

export const SYMBOL_MAP = Object.fromEntries(
  SYMBOLS.map((symbol) => [symbol.id, symbol]),
) as Record<SymbolId, SlotSymbol>;

const TOTAL_WEIGHT = SYMBOLS.reduce((sum, symbol) => sum + symbol.weight, 0);

export interface PaylineDefinition {
  readonly id: string;
  readonly label: string;
  readonly positions: readonly [
    readonly [number, number],
    readonly [number, number],
    readonly [number, number],
  ];
}

export const PAYLINES: readonly PaylineDefinition[] = [
  {
    id: 'top',
    label: 'Top row',
    positions: [
      [0, 0],
      [0, 1],
      [0, 2],
    ],
  },
  {
    id: 'middle',
    label: 'Middle row',
    positions: [
      [1, 0],
      [1, 1],
      [1, 2],
    ],
  },
  {
    id: 'bottom',
    label: 'Bottom row',
    positions: [
      [2, 0],
      [2, 1],
      [2, 2],
    ],
  },
  {
    id: 'diag-down',
    label: 'Diagonal ↘',
    positions: [
      [0, 0],
      [1, 1],
      [2, 2],
    ],
  },
  {
    id: 'diag-up',
    label: 'Diagonal ↗',
    positions: [
      [2, 0],
      [1, 1],
      [0, 2],
    ],
  },
];

export type Grid = readonly [
  readonly [SymbolId, SymbolId, SymbolId],
  readonly [SymbolId, SymbolId, SymbolId],
  readonly [SymbolId, SymbolId, SymbolId],
];

export interface PaylineWin {
  readonly paylineId: string;
  readonly symbol: SymbolId;
  readonly multiplier: number;
  readonly payout: number;
  readonly positions: PaylineDefinition['positions'];
}

export interface SpinResult {
  readonly grid: Grid;
  readonly bet: number;
  readonly wins: readonly PaylineWin[];
  readonly totalPayout: number;
}

/** Mulberry32 deterministic PRNG returning floats in [0, 1). */
export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRandomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0];
}

export function pickSymbol(rng: () => number): SymbolId {
  const value = rng();
  if (value <= 0) return SYMBOLS[0].id;
  if (value >= 1) return SYMBOLS[SYMBOLS.length - 1].id;

  let threshold = value * TOTAL_WEIGHT;
  for (const symbol of SYMBOLS) {
    threshold -= symbol.weight;
    if (threshold < 0) return symbol.id;
  }
  return SYMBOLS[SYMBOLS.length - 1].id;
}

export function generateGrid(rng: () => number): Grid {
  const row0: [SymbolId, SymbolId, SymbolId] = [
    pickSymbol(rng),
    pickSymbol(rng),
    pickSymbol(rng),
  ];
  const row1: [SymbolId, SymbolId, SymbolId] = [
    pickSymbol(rng),
    pickSymbol(rng),
    pickSymbol(rng),
  ];
  const row2: [SymbolId, SymbolId, SymbolId] = [
    pickSymbol(rng),
    pickSymbol(rng),
    pickSymbol(rng),
  ];
  return [row0, row1, row2];
}

function assertValidBet(bet: number): void {
  if (!Number.isInteger(bet) || bet < 1) {
    throw new RangeError(`Bet must be a positive integer, received ${bet}`);
  }
}

export function evaluatePaylines(grid: Grid, bet: number): PaylineWin[] {
  assertValidBet(bet);

  const wins: PaylineWin[] = [];
  for (const payline of PAYLINES) {
    const [[r0, c0], [r1, c1], [r2, c2]] = payline.positions;
    const first = grid[r0][c0];
    if (grid[r1][c1] === first && grid[r2][c2] === first) {
      const multiplier = SYMBOL_MAP[first].multiplier;
      wins.push({
        paylineId: payline.id,
        symbol: first,
        multiplier,
        payout: bet * multiplier,
        positions: payline.positions,
      });
    }
  }
  return wins;
}

export function calculateTotalPayout(wins: readonly PaylineWin[]): number {
  return wins.reduce((sum, win) => sum + win.payout, 0);
}

export function spin(bet: number, rng: () => number): SpinResult {
  assertValidBet(bet);
  const grid = generateGrid(rng);
  const wins = evaluatePaylines(grid, bet);
  const totalPayout = calculateTotalPayout(wins);
  return { grid, bet, wins, totalPayout };
}
