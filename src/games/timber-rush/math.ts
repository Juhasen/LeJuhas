export const GRID_ROWS = 3;
export const GRID_COLS = 5;

export const BET_PRESETS = [1, 5, 10, 25, 50] as const;
export const DEFAULT_BET = 10;

export const FREE_SPINS_AWARDED = { 3: 8, 4: 12, 5: 15 } as const;
export const FREE_SPINS_RETRIGGER_COUNT = 5;
export const SCATTER_PAYOUTS = { 3: 2, 4: 10, 5: 50 } as const;
export const MAX_FEATURE_MULTIPLIER = 10;

export type MatchCount = 3 | 4 | 5;
export type SymbolTier = 'low' | 'high' | 'wild' | 'scatter';

export interface RegularOrWildSymbol {
  readonly id: 'j' | 'q' | 'k' | 'a' | 'pine' | 'saw' | 'axe' | 'bear' | 'wild';
  readonly label: string;
  readonly tier: 'low' | 'high' | 'wild';
  readonly weight: number;
  readonly payouts: Readonly<Record<MatchCount, number>>;
}

export interface ScatterSymbol {
  readonly id: 'scatter';
  readonly label: string;
  readonly tier: 'scatter';
  readonly weight: number;
}

export type TimberSymbol = RegularOrWildSymbol | ScatterSymbol;
export type SymbolId = TimberSymbol['id'];
export type PayingSymbolId = RegularOrWildSymbol['id'];

export const SYMBOLS: readonly TimberSymbol[] = [
  {
    id: 'j',
    label: 'J',
    tier: 'low',
    weight: 16,
    payouts: { 3: 1, 4: 2, 5: 6 },
  },
  {
    id: 'q',
    label: 'Q',
    tier: 'low',
    weight: 16,
    payouts: { 3: 1, 4: 2, 5: 8 },
  },
  {
    id: 'k',
    label: 'K',
    tier: 'low',
    weight: 15,
    payouts: { 3: 1, 4: 3, 5: 9 },
  },
  {
    id: 'a',
    label: 'A',
    tier: 'low',
    weight: 15,
    payouts: { 3: 1, 4: 3, 5: 10 },
  },
  {
    id: 'pine',
    label: 'Pine Tree',
    tier: 'high',
    weight: 12,
    payouts: { 3: 2, 4: 6, 5: 18 },
  },
  {
    id: 'saw',
    label: 'Saw',
    tier: 'high',
    weight: 11,
    payouts: { 3: 2, 4: 7, 5: 22 },
  },
  {
    id: 'axe',
    label: 'Axe',
    tier: 'high',
    weight: 9,
    payouts: { 3: 4, 4: 12, 5: 35 },
  },
  {
    id: 'bear',
    label: 'Bear',
    tier: 'high',
    weight: 7,
    payouts: { 3: 6, 4: 18, 5: 60 },
  },
  {
    id: 'wild',
    label: 'Wild',
    tier: 'wild',
    weight: 4,
    payouts: { 3: 8, 4: 25, 5: 100 },
  },
  { id: 'scatter', label: 'Scatter', tier: 'scatter', weight: 4 },
];

export const SYMBOL_MAP = Object.fromEntries(
  SYMBOLS.map((symbol) => [symbol.id, symbol]),
) as Record<SymbolId, TimberSymbol>;

const PAYING_SYMBOLS = SYMBOLS.filter(
  (symbol): symbol is RegularOrWildSymbol => symbol.tier !== 'scatter',
);
const WEIGHT_TABLE_ALL: readonly SymbolId[] = SYMBOLS.flatMap((s) =>
  Array.from({ length: s.weight }, () => s.id),
);
const WEIGHT_TABLE_NO_SCATTER: readonly SymbolId[] = PAYING_SYMBOLS.flatMap(
  (s) => Array.from({ length: s.weight }, () => s.id),
);

export type CellPosition = readonly [number, number];

export interface PaylineDefinition {
  readonly id: string;
  readonly label: string;
  readonly positions: readonly [
    CellPosition,
    CellPosition,
    CellPosition,
    CellPosition,
    CellPosition,
  ];
}

function makePayline(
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
  makePayline('middle', 'Middle row', [1, 1, 1, 1, 1]),
  makePayline('top', 'Top row', [0, 0, 0, 0, 0]),
  makePayline('bottom', 'Bottom row', [2, 2, 2, 2, 2]),
  makePayline('v-down', 'V shape', [0, 1, 2, 1, 0]),
  makePayline('v-up', 'Inverted V', [2, 1, 0, 1, 2]),
  makePayline('top-dip', 'Top dip', [0, 0, 1, 0, 0]),
  makePayline('bottom-peak', 'Bottom peak', [2, 2, 1, 2, 2]),
  makePayline('upper-arch', 'Upper arch', [1, 0, 0, 0, 1]),
  makePayline('lower-arch', 'Lower arch', [1, 2, 2, 2, 1]),
  makePayline('wave', 'Wave', [1, 0, 1, 2, 1]),
];

export type GridRow = readonly [
  SymbolId,
  SymbolId,
  SymbolId,
  SymbolId,
  SymbolId,
];
export type Grid = readonly [GridRow, GridRow, GridRow];

export interface PaylineWin {
  readonly paylineId: string;
  readonly symbol: PayingSymbolId;
  readonly count: MatchCount;
  readonly multiplier: number;
  readonly payout: number;
  readonly positions: readonly CellPosition[];
}

export interface ScatterWin {
  readonly count: MatchCount;
  readonly positions: readonly CellPosition[];
  readonly multiplier: number;
  readonly payout: number;
  readonly freeSpinsAwarded: number;
}

export interface SpinOptions {
  readonly isFreeSpin?: boolean;
  readonly multiplier?: number;
}

export interface SpinResult {
  readonly grid: Grid;
  readonly bet: number;
  readonly isFreeSpin: boolean;
  readonly wildCount: number;
  readonly appliedMultiplier: number;
  readonly paylineWins: readonly PaylineWin[];
  readonly scatterWin: ScatterWin | null;
  readonly totalPayout: number;
  readonly freeSpinsAwarded: number;
}

function assertValidBet(bet: number): void {
  if (!Number.isInteger(bet) || bet < 1) {
    throw new RangeError(`Bet must be a positive integer, received ${bet}`);
  }
}

function assertValidMultiplier(multiplier: number): void {
  if (
    !Number.isInteger(multiplier) ||
    multiplier < 1 ||
    multiplier > MAX_FEATURE_MULTIPLIER
  ) {
    throw new RangeError(
      `Multiplier must be an integer between 1 and ${MAX_FEATURE_MULTIPLIER}, received ${multiplier}`,
    );
  }
}

export function pickSymbol(rng: () => number, allowScatter = true): SymbolId {
  const table = allowScatter ? WEIGHT_TABLE_ALL : WEIGHT_TABLE_NO_SCATTER;
  const value = rng();
  if (value <= 0) return table[0];
  if (value >= 1) return table[table.length - 1];
  return table[Math.floor(value * table.length)];
}

export function generateGrid(rng: () => number): Grid {
  const rows: [SymbolId[], SymbolId[], SymbolId[]] = [[], [], []];
  for (let col = 0; col < GRID_COLS; col++) {
    let hasScatter = false;
    for (let row = 0; row < GRID_ROWS; row++) {
      const symbol = pickSymbol(rng, !hasScatter);
      if (symbol === 'scatter') hasScatter = true;
      rows[row][col] = symbol;
    }
  }
  return [
    rows[0] as unknown as GridRow,
    rows[1] as unknown as GridRow,
    rows[2] as unknown as GridRow,
  ];
}

function getPayingSymbol(id: PayingSymbolId): RegularOrWildSymbol {
  return SYMBOL_MAP[id] as RegularOrWildSymbol;
}

export function evaluatePaylines(grid: Grid, bet: number): PaylineWin[] {
  assertValidBet(bet);

  const wins: PaylineWin[] = [];
  for (const payline of PAYLINES) {
    const pos = payline.positions;
    const s0 = grid[pos[0][0]][pos[0][1]];
    if (s0 === 'scatter') continue;
    const s1 = grid[pos[1][0]][pos[1][1]];
    const s2 = grid[pos[2][0]][pos[2][1]];
    const s3 = grid[pos[3][0]][pos[3][1]];
    const s4 = grid[pos[4][0]][pos[4][1]];
    const lineSymbols = [s0, s1, s2, s3, s4] as const;

    let wildCount = 0;
    while (wildCount < GRID_COLS && lineSymbols[wildCount] === 'wild') {
      wildCount++;
    }

    let wildCandidate: { count: MatchCount; multiplier: number } | null = null;
    if (wildCount >= 3) {
      const count = wildCount as MatchCount;
      wildCandidate = {
        count,
        multiplier: getPayingSymbol('wild').payouts[count],
      };
    }

    let subCandidate: {
      symbol: PayingSymbolId;
      count: MatchCount;
      multiplier: number;
    } | null = null;
    if (wildCount < GRID_COLS) {
      const target = lineSymbols[wildCount];
      if (target !== 'scatter' && target !== 'wild') {
        let matchCount = wildCount;
        while (
          matchCount < GRID_COLS &&
          (lineSymbols[matchCount] === target ||
            lineSymbols[matchCount] === 'wild')
        ) {
          matchCount++;
        }
        if (matchCount >= 3) {
          const count = matchCount as MatchCount;
          subCandidate = {
            symbol: target,
            count,
            multiplier: getPayingSymbol(target).payouts[count],
          };
        }
      }
    }

    if (wildCandidate && subCandidate) {
      if (subCandidate.multiplier > wildCandidate.multiplier) {
        wins.push({
          paylineId: payline.id,
          symbol: subCandidate.symbol,
          count: subCandidate.count,
          multiplier: subCandidate.multiplier,
          payout: bet * subCandidate.multiplier,
          positions: payline.positions.slice(0, subCandidate.count),
        });
      } else {
        wins.push({
          paylineId: payline.id,
          symbol: 'wild',
          count: wildCandidate.count,
          multiplier: wildCandidate.multiplier,
          payout: bet * wildCandidate.multiplier,
          positions: payline.positions.slice(0, wildCandidate.count),
        });
      }
    } else if (wildCandidate) {
      wins.push({
        paylineId: payline.id,
        symbol: 'wild',
        count: wildCandidate.count,
        multiplier: wildCandidate.multiplier,
        payout: bet * wildCandidate.multiplier,
        positions: payline.positions.slice(0, wildCandidate.count),
      });
    } else if (subCandidate) {
      wins.push({
        paylineId: payline.id,
        symbol: subCandidate.symbol,
        count: subCandidate.count,
        multiplier: subCandidate.multiplier,
        payout: bet * subCandidate.multiplier,
        positions: payline.positions.slice(0, subCandidate.count),
      });
    }
  }
  return wins;
}

export function evaluateScatters(grid: Grid, bet: number): ScatterWin | null {
  assertValidBet(bet);

  let scatterCount = 0;
  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      if (grid[row][col] === 'scatter') scatterCount++;
    }
  }
  if (scatterCount < 3) return null;

  const positions: CellPosition[] = [];
  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      if (grid[row][col] === 'scatter') {
        positions.push([row, col]);
      }
    }
  }

  const count = Math.min(positions.length, 5) as MatchCount;
  const multiplier = SCATTER_PAYOUTS[count];
  return {
    count,
    positions,
    multiplier,
    payout: bet * multiplier,
    freeSpinsAwarded: FREE_SPINS_AWARDED[count],
  };
}

export function spin(
  bet: number,
  rng: () => number,
  options?: SpinOptions,
): SpinResult {
  assertValidBet(bet);
  const isFreeSpin = options?.isFreeSpin === true;
  if (options?.multiplier !== undefined) {
    assertValidMultiplier(options.multiplier);
  }

  const grid = generateGrid(rng);
  let wildCount = 0;
  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      if (grid[row][col] === 'wild') wildCount++;
    }
  }

  const basePaylineWins = evaluatePaylines(grid, bet);
  const baseScatterWin = evaluateScatters(grid, bet);

  const appliedMultiplier = isFreeSpin
    ? Math.min(MAX_FEATURE_MULTIPLIER, (options?.multiplier ?? 1) + wildCount)
    : 1;

  const paylineWins =
    appliedMultiplier === 1
      ? basePaylineWins
      : basePaylineWins.map((win) => ({
          ...win,
          payout: win.payout * appliedMultiplier,
        }));

  const scatterWin =
    baseScatterWin === null
      ? null
      : appliedMultiplier === 1
        ? baseScatterWin
        : {
            ...baseScatterWin,
            payout: baseScatterWin.payout * appliedMultiplier,
          };

  const paylineTotal = paylineWins.reduce((sum, win) => sum + win.payout, 0);
  const scatterTotal = scatterWin?.payout ?? 0;
  const totalPayout = paylineTotal + scatterTotal;

  const freeSpinsAwarded = isFreeSpin
    ? scatterWin
      ? FREE_SPINS_RETRIGGER_COUNT
      : 0
    : (scatterWin?.freeSpinsAwarded ?? 0);

  return {
    grid,
    bet,
    isFreeSpin,
    wildCount,
    appliedMultiplier,
    paylineWins,
    scatterWin,
    totalPayout,
    freeSpinsAwarded,
  };
}
