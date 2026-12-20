export { createRandomSeed, createRng } from '../../lib/rng.ts';

export const GRID_COLS = 6;
export const GRID_ROWS = 5;
const GRID_SIZE = GRID_COLS * GRID_ROWS;

export const MIN_CLUSTER_SIZE = 5;
export const MAX_SPOT_MULTIPLIER = 128;
export const SCATTER_TRIGGER_COUNT = 4;
export const FREE_SPINS_AWARDED = 10;
export const MAX_WIN_MULTIPLIER = 5000;

export const BET_PRESETS = [1, 5, 10, 25, 50] as const;
export const DEFAULT_BET = 10;

export const CLUSTER_TIER_LABELS = [
  '5',
  '6–7',
  '8–10',
  '11–14',
  '15+',
] as const;

export type PayoutTiers = readonly [number, number, number, number, number];

export interface PayingSymbolDefinition {
  readonly id:
    | 'sapphire'
    | 'emerald'
    | 'ruby'
    | 'amethyst'
    | 'goblet'
    | 'ring'
    | 'scepter';
  readonly label: string;
  readonly tier: 'low' | 'high';
  readonly weight: number;
  readonly payouts: PayoutTiers;
  readonly isScatter: false;
}

export interface ScatterSymbolDefinition {
  readonly id: 'crown';
  readonly label: string;
  readonly tier: 'scatter';
  readonly weight: number;
  readonly isScatter: true;
}

export type CascadeSymbol = PayingSymbolDefinition | ScatterSymbolDefinition;
export type PayingSymbolId = PayingSymbolDefinition['id'];
export type CascadeSymbolId = CascadeSymbol['id'];

export const PAYING_SYMBOLS: readonly PayingSymbolDefinition[] = [
  {
    id: 'sapphire',
    label: 'Sapphire',
    tier: 'low',
    weight: 21,
    payouts: [1, 2, 5, 10, 25],
    isScatter: false,
  },
  {
    id: 'emerald',
    label: 'Emerald',
    tier: 'low',
    weight: 20,
    payouts: [1, 3, 6, 12, 30],
    isScatter: false,
  },
  {
    id: 'ruby',
    label: 'Ruby',
    tier: 'low',
    weight: 19,
    payouts: [2, 4, 8, 16, 40],
    isScatter: false,
  },
  {
    id: 'amethyst',
    label: 'Amethyst',
    tier: 'low',
    weight: 17,
    payouts: [2, 5, 10, 20, 50],
    isScatter: false,
  },
  {
    id: 'goblet',
    label: 'Chalice',
    tier: 'high',
    weight: 14,
    payouts: [4, 8, 16, 35, 75],
    isScatter: false,
  },
  {
    id: 'ring',
    label: 'Signet Ring',
    tier: 'high',
    weight: 12,
    payouts: [5, 11, 22, 45, 100],
    isScatter: false,
  },
  {
    id: 'scepter',
    label: 'Royal Scepter',
    tier: 'high',
    weight: 10,
    payouts: [8, 15, 30, 75, 180],
    isScatter: false,
  },
] as const;

export const SCATTER_SYMBOL: ScatterSymbolDefinition = {
  id: 'crown',
  label: 'Crown',
  tier: 'scatter',
  weight: 3,
  isScatter: true,
} as const;

export const SYMBOLS: readonly CascadeSymbol[] = [
  ...PAYING_SYMBOLS,
  SCATTER_SYMBOL,
] as const;

export const SYMBOL_MAP = Object.fromEntries(
  SYMBOLS.map((symbol) => [symbol.id, symbol]),
) as Record<CascadeSymbolId, CascadeSymbol>;

const SCATTER_INDEX = SYMBOLS.length - 1;
const SYMBOL_IDS: readonly CascadeSymbolId[] = SYMBOLS.map((s) => s.id);
const SYMBOL_INDEX_MAP = Object.fromEntries(
  SYMBOLS.map((symbol, index) => [symbol.id, index]),
) as Record<CascadeSymbolId, number>;

const TOTAL_WEIGHT = SYMBOLS.reduce((sum, symbol) => sum + symbol.weight, 0);
const WEIGHT_LUT = new Uint8Array(TOTAL_WEIGHT);
(() => {
  let offset = 0;
  for (let i = 0; i < SYMBOLS.length; i++) {
    const w = SYMBOLS[i].weight;
    WEIGHT_LUT.fill(i, offset, offset + w);
    offset += w;
  }
})();

const ROW_OF = new Uint8Array(GRID_SIZE);
const COL_OF = new Uint8Array(GRID_SIZE);
for (let i = 0; i < GRID_SIZE; i++) {
  ROW_OF[i] = (i / GRID_COLS) | 0;
  COL_OF[i] = i % GRID_COLS;
}

const PAYOUT_TABLE: readonly (PayoutTiers | null)[] = SYMBOLS.map((s) =>
  s.isScatter ? null : s.payouts,
);

export type CellCoord = readonly [number, number];
export type CascadeGrid = CascadeSymbolId[][];
export type SpotGrid = number[][];

export interface ClusterMatch {
  readonly symbol: PayingSymbolId;
  readonly cells: readonly CellCoord[];
}

export interface ScoredCluster extends ClusterMatch {
  readonly baseMultiplier: number;
  readonly spotMultiplier: number;
  readonly payout: number;
}

export interface TumbleStep {
  readonly gridBefore: CascadeGrid;
  readonly clusters: readonly ScoredCluster[];
  readonly spotsAfter: SpotGrid;
  readonly stepPayout: number;
  readonly runningTotal: number;
  readonly gridAfter: CascadeGrid;
  readonly capped: boolean;
}

export interface CascadeOptions {
  readonly initialSpots?: SpotGrid;
  readonly maxPayoutRemaining?: number;
}

export interface CascadeResult {
  readonly initialGrid: CascadeGrid;
  readonly finalGrid: CascadeGrid;
  readonly bet: number;
  readonly steps: readonly TumbleStep[];
  readonly finalSpots: SpotGrid;
  readonly totalPayout: number;
  readonly scatterCount: number;
  readonly freeSpinsAwarded: number;
  readonly maxWinCapped: boolean;
}

function assertValidBet(bet: number): void {
  if (!Number.isInteger(bet) || bet < 1) {
    throw new RangeError(`Bet must be a positive integer, received ${bet}`);
  }
}

export function emptySpotGrid(): SpotGrid {
  return Array.from({ length: GRID_ROWS }, () =>
    Array.from({ length: GRID_COLS }, () => 0),
  );
}

export function spotMultiplierFromHits(hits: number): number {
  if (hits < 2) return 0;
  const shift = Math.min(7, hits - 1);
  return Math.min(MAX_SPOT_MULTIPLIER, 1 << shift);
}

function clusterTierIndex(size: number): number {
  if (size <= 5) return 0;
  if (size <= 7) return 1;
  if (size <= 10) return 2;
  if (size <= 14) return 3;
  return 4;
}

export function getClusterBaseMultiplier(
  symbol: PayingSymbolId,
  clusterSize: number,
): number {
  const def = SYMBOL_MAP[symbol];
  if (def.isScatter) return 0;
  return def.payouts[clusterTierIndex(clusterSize)];
}

function pickSymbolIndex(rng: () => number): number {
  const value = rng();
  if (value <= 0) return 0;
  if (value >= 1) return SYMBOLS.length - 1;
  return WEIGHT_LUT[(value * TOTAL_WEIGHT) | 0];
}

export function pickSymbol(rng: () => number): CascadeSymbolId {
  return SYMBOL_IDS[pickSymbolIndex(rng)];
}

export function generateCascadeGrid(rng: () => number): CascadeGrid {
  return Array.from({ length: GRID_ROWS }, () =>
    Array.from({ length: GRID_COLS }, () => pickSymbol(rng)),
  );
}

function encodeGrid(grid: CascadeGrid, out: Uint8Array): void {
  for (let r = 0; r < GRID_ROWS; r++) {
    const row = grid[r];
    const rowOffset = r * GRID_COLS;
    for (let c = 0; c < GRID_COLS; c++) {
      out[rowOffset + c] = SYMBOL_INDEX_MAP[row[c]];
    }
  }
}

function decodeGrid(cells: Uint8Array): CascadeGrid {
  const grid: CascadeGrid = [];
  for (let r = 0; r < GRID_ROWS; r++) {
    const row: CascadeSymbolId[] = [];
    const rowOffset = r * GRID_COLS;
    for (let c = 0; c < GRID_COLS; c++) {
      row.push(SYMBOL_IDS[cells[rowOffset + c]]);
    }
    grid.push(row);
  }
  return grid;
}

function encodeSpots(spots: SpotGrid, out: Uint8Array): void {
  for (let r = 0; r < GRID_ROWS; r++) {
    const row = spots[r];
    const rowOffset = r * GRID_COLS;
    for (let c = 0; c < GRID_COLS; c++) {
      out[rowOffset + c] = row[c];
    }
  }
}

function decodeSpots(spots: Uint8Array): SpotGrid {
  const out: SpotGrid = [];
  for (let r = 0; r < GRID_ROWS; r++) {
    const row: number[] = [];
    const rowOffset = r * GRID_COLS;
    for (let c = 0; c < GRID_COLS; c++) {
      row.push(spots[rowOffset + c]);
    }
    out.push(row);
  }
  return out;
}

// Pre-allocated scratch buffers for single-threaded synchronous cascade runs.
const scratchVisited = new Uint8Array(GRID_SIZE);
const scratchQueue = new Uint8Array(GRID_SIZE);
const scratchRemoved = new Uint8Array(GRID_SIZE);
const scratchClusterStarts = new Uint8Array(GRID_SIZE);
const scratchClusterLengths = new Uint8Array(GRID_SIZE);
const scratchClusterSymbols = new Uint8Array(GRID_SIZE);
const scratchClusterCells = new Uint8Array(GRID_SIZE);

function findClustersFlat(cells: Uint8Array): number {
  scratchVisited.fill(0);
  let clusterCount = 0;
  let cellCursor = 0;

  for (let i = 0; i < GRID_SIZE; i++) {
    if (scratchVisited[i]) continue;
    const sym = cells[i];
    if (sym === SCATTER_INDEX) {
      scratchVisited[i] = 1;
      continue;
    }

    // Fast reject: scanning top-to-bottom, left-to-right, the first cell of any
    // cluster of size >= 2 must match its right or bottom neighbor.
    const r0 = ROW_OF[i];
    const c0 = COL_OF[i];
    if (
      (c0 + 1 >= GRID_COLS || cells[i + 1] !== sym) &&
      (r0 + 1 >= GRID_ROWS || cells[i + GRID_COLS] !== sym)
    ) {
      scratchVisited[i] = 1;
      continue;
    }

    let head = 0;
    let tail = 0;
    scratchQueue[tail++] = i;
    scratchVisited[i] = 1;

    while (head < tail) {
      const idx = scratchQueue[head++];
      const r = ROW_OF[idx];
      const c = COL_OF[idx];

      if (r > 0) {
        const up = idx - GRID_COLS;
        if (!scratchVisited[up] && cells[up] === sym) {
          scratchVisited[up] = 1;
          scratchQueue[tail++] = up;
        }
      }
      if (r + 1 < GRID_ROWS) {
        const down = idx + GRID_COLS;
        if (!scratchVisited[down] && cells[down] === sym) {
          scratchVisited[down] = 1;
          scratchQueue[tail++] = down;
        }
      }
      if (c > 0) {
        const left = idx - 1;
        if (!scratchVisited[left] && cells[left] === sym) {
          scratchVisited[left] = 1;
          scratchQueue[tail++] = left;
        }
      }
      if (c + 1 < GRID_COLS) {
        const right = idx + 1;
        if (!scratchVisited[right] && cells[right] === sym) {
          scratchVisited[right] = 1;
          scratchQueue[tail++] = right;
        }
      }
    }

    if (tail >= MIN_CLUSTER_SIZE) {
      scratchClusterStarts[clusterCount] = cellCursor;
      scratchClusterLengths[clusterCount] = tail;
      scratchClusterSymbols[clusterCount] = sym;
      for (let k = 0; k < tail; k++) {
        scratchClusterCells[cellCursor++] = scratchQueue[k];
      }
      clusterCount++;
    }
  }

  return clusterCount;
}

export function findClusters(grid: CascadeGrid): ClusterMatch[] {
  const flat = new Uint8Array(GRID_SIZE);
  encodeGrid(grid, flat);
  const count = findClustersFlat(flat);
  const matches: ClusterMatch[] = [];

  for (let i = 0; i < count; i++) {
    const start = scratchClusterStarts[i];
    const len = scratchClusterLengths[i];
    const symbol = SYMBOL_IDS[scratchClusterSymbols[i]] as PayingSymbolId;
    const cells: CellCoord[] = [];
    for (let k = 0; k < len; k++) {
      const idx = scratchClusterCells[start + k];
      const r = (idx / GRID_COLS) | 0;
      cells.push([r, idx - r * GRID_COLS]);
    }
    matches.push({ symbol, cells });
  }

  return matches;
}

function applyTumbleFlat(
  cells: Uint8Array,
  removed: Uint8Array,
  rng: () => number,
): void {
  for (let c = 0; c < GRID_COLS; c++) {
    let writeRow = GRID_ROWS - 1;
    for (let r = GRID_ROWS - 1; r >= 0; r--) {
      const idx = r * GRID_COLS + c;
      if (!removed[idx]) {
        cells[writeRow * GRID_COLS + c] = cells[idx];
        writeRow--;
      }
    }
    for (let r = writeRow; r >= 0; r--) {
      cells[r * GRID_COLS + c] = pickSymbolIndex(rng);
    }
  }
}

export function applyTumble(
  grid: CascadeGrid,
  removedMask: readonly (readonly boolean[])[],
  rng: () => number,
): CascadeGrid {
  const flat = new Uint8Array(GRID_SIZE);
  encodeGrid(grid, flat);
  const removed = new Uint8Array(GRID_SIZE);
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      if (removedMask[r][c]) removed[r * GRID_COLS + c] = 1;
    }
  }
  applyTumbleFlat(flat, removed, rng);
  return decodeGrid(flat);
}

interface InternalCascadeSummary {
  totalPayout: number;
  scatterCount: number;
  freeSpinsAwarded: number;
  maxWinCapped: boolean;
  finalGrid: CascadeGrid | null;
}

function runCascadeFlat(
  cells: Uint8Array,
  spots: Uint8Array,
  bet: number,
  maxPayoutRemaining: number,
  rng: () => number,
  steps: TumbleStep[] | null,
): InternalCascadeSummary {
  let runningTotal = 0;
  let maxWinCapped = maxPayoutRemaining <= 0;
  let currentGridSnapshot: CascadeGrid | null = steps
    ? decodeGrid(cells)
    : null;

  while (!maxWinCapped) {
    const clusterCount = findClustersFlat(cells);
    if (clusterCount === 0) break;

    scratchRemoved.fill(0);
    for (let i = 0; i < clusterCount; i++) {
      const start = scratchClusterStarts[i];
      const len = scratchClusterLengths[i];
      for (let k = 0; k < len; k++) {
        const idx = scratchClusterCells[start + k];
        scratchRemoved[idx] = 1;
        spots[idx]++;
      }
    }

    let stepPayout = 0;
    const scoredClusters: ScoredCluster[] | null = steps ? [] : null;

    for (let i = 0; i < clusterCount; i++) {
      const start = scratchClusterStarts[i];
      const len = scratchClusterLengths[i];
      const symIdx = scratchClusterSymbols[i];
      const payouts = PAYOUT_TABLE[symIdx]!;
      const baseMultiplier = payouts[clusterTierIndex(len)];

      let spotSum = 0;
      for (let k = 0; k < len; k++) {
        spotSum += spotMultiplierFromHits(
          spots[scratchClusterCells[start + k]],
        );
      }
      const spotMultiplier = spotSum > 0 ? spotSum : 1;
      const payout = bet * baseMultiplier * spotMultiplier;
      stepPayout += payout;

      if (scoredClusters) {
        const coords: CellCoord[] = [];
        for (let k = 0; k < len; k++) {
          const idx = scratchClusterCells[start + k];
          const r = (idx / GRID_COLS) | 0;
          coords.push([r, idx - r * GRID_COLS]);
        }
        scoredClusters.push({
          symbol: SYMBOL_IDS[symIdx] as PayingSymbolId,
          cells: coords,
          baseMultiplier,
          spotMultiplier,
          payout,
        });
      }
    }

    let capped = false;
    if (runningTotal + stepPayout >= maxPayoutRemaining) {
      stepPayout = Math.max(0, maxPayoutRemaining - runningTotal);
      runningTotal = maxPayoutRemaining;
      capped = true;
      maxWinCapped = true;
    } else {
      runningTotal += stepPayout;
    }

    if (steps) {
      const gridBefore = currentGridSnapshot!;
      const spotsAfter = decodeSpots(spots);
      if (capped) {
        steps.push({
          gridBefore,
          clusters: scoredClusters!,
          spotsAfter,
          stepPayout,
          runningTotal,
          gridAfter: gridBefore,
          capped: true,
        });
      } else {
        applyTumbleFlat(cells, scratchRemoved, rng);
        const gridAfter = decodeGrid(cells);
        steps.push({
          gridBefore,
          clusters: scoredClusters!,
          spotsAfter,
          stepPayout,
          runningTotal,
          gridAfter,
          capped: false,
        });
        currentGridSnapshot = gridAfter;
      }
    } else if (!capped) {
      applyTumbleFlat(cells, scratchRemoved, rng);
    }
  }

  let scatterCount = 0;
  for (let i = 0; i < GRID_SIZE; i++) {
    if (cells[i] === SCATTER_INDEX) scatterCount++;
  }
  const freeSpinsAwarded =
    !maxWinCapped && scatterCount >= SCATTER_TRIGGER_COUNT
      ? FREE_SPINS_AWARDED
      : 0;

  return {
    totalPayout: runningTotal,
    scatterCount,
    freeSpinsAwarded,
    maxWinCapped,
    finalGrid: currentGridSnapshot,
  };
}

export function resolveCascade(
  initialGrid: CascadeGrid,
  bet: number,
  rng: () => number,
  options?: CascadeOptions,
): CascadeResult {
  assertValidBet(bet);

  const cells = new Uint8Array(GRID_SIZE);
  encodeGrid(initialGrid, cells);

  const spots = new Uint8Array(GRID_SIZE);
  if (options?.initialSpots) {
    encodeSpots(options.initialSpots, spots);
  }

  const maxPayoutRemaining =
    options?.maxPayoutRemaining ?? bet * MAX_WIN_MULTIPLIER;

  const steps: TumbleStep[] = [];
  const summary = runCascadeFlat(
    cells,
    spots,
    bet,
    maxPayoutRemaining,
    rng,
    steps,
  );

  const initialCopy =
    steps.length > 0 ? steps[0].gridBefore : summary.finalGrid!;
  const finalGrid = summary.finalGrid!;

  return {
    initialGrid: initialCopy,
    finalGrid,
    bet,
    steps,
    finalSpots: decodeSpots(spots),
    totalPayout: summary.totalPayout,
    scatterCount: summary.scatterCount,
    freeSpinsAwarded: summary.freeSpinsAwarded,
    maxWinCapped: summary.maxWinCapped,
  };
}

export function spinCrownCascade(
  bet: number,
  rng: () => number,
  options?: CascadeOptions,
): CascadeResult {
  assertValidBet(bet);
  const grid = generateCascadeGrid(rng);
  return resolveCascade(grid, bet, rng, options);
}

const simCells = new Uint8Array(GRID_SIZE);
const simSpots = new Uint8Array(GRID_SIZE);

function fillRandomGridFlat(cells: Uint8Array, rng: () => number): void {
  for (let i = 0; i < GRID_SIZE; i++) {
    cells[i] = pickSymbolIndex(rng);
  }
}

export function simulateRound(bet: number, rng: () => number): number {
  assertValidBet(bet);

  const cap = bet * MAX_WIN_MULTIPLIER;
  fillRandomGridFlat(simCells, rng);
  simSpots.fill(0);

  const base = runCascadeFlat(simCells, simSpots, bet, cap, rng, null);
  let totalPayout = base.totalPayout;
  let remainingCap = cap - totalPayout;

  if (base.freeSpinsAwarded > 0 && !base.maxWinCapped && remainingCap > 0) {
    let freeSpinsLeft = base.freeSpinsAwarded;
    simSpots.fill(0);

    while (freeSpinsLeft > 0 && remainingCap > 0) {
      freeSpinsLeft--;
      fillRandomGridFlat(simCells, rng);
      const fs = runCascadeFlat(
        simCells,
        simSpots,
        bet,
        remainingCap,
        rng,
        null,
      );
      totalPayout += fs.totalPayout;
      remainingCap -= fs.totalPayout;
      if (fs.maxWinCapped || remainingCap <= 0) break;
      freeSpinsLeft += fs.freeSpinsAwarded;
    }
  }

  return totalPayout;
}
