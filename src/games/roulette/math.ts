export type PocketColor = 'green' | 'red' | 'black';

export const WHEEL_ORDER: readonly number[] = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24,
  16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
];

export const RED_NUMBERS: ReadonlySet<number> = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

export function pocketColor(n: number): PocketColor {
  if (n === 0) return 'green';
  return RED_NUMBERS.has(n) ? 'red' : 'black';
}

export type BetKind =
  | 'straight'
  | 'split'
  | 'street'
  | 'corner'
  | 'sixLine'
  | 'dozen'
  | 'column'
  | 'red'
  | 'black'
  | 'even'
  | 'odd'
  | 'low'
  | 'high';

export interface BetSpot {
  readonly id: string;
  readonly kind: BetKind;
  readonly label: string;
  readonly numbers: readonly number[];
  readonly payoutOdds: number;
}

export type Bets = Readonly<Record<string, number>>;

export interface Settlement {
  readonly winningNumber: number;
  readonly totalStaked: number;
  readonly totalReturn: number;
  readonly net: number;
  readonly winningSpotIds: readonly string[];
}

export interface PocketStat {
  readonly number: number;
  readonly count: number;
}

function range(start: number, end: number): number[] {
  const out: number[] = [];
  for (let i = start; i <= end; i++) out.push(i);
  return out;
}

function buildBetSpots(): readonly BetSpot[] {
  const spots: BetSpot[] = [];

  // Straight (37)
  for (let n = 0; n <= 36; n++) {
    spots.push({
      id: `straight-${n}`,
      kind: 'straight',
      label: `Straight ${n}`,
      numbers: [n],
      payoutOdds: 35,
    });
  }

  // Split: vertical within column (24) + horizontal across adjacent columns (33) = 57
  for (let col = 0; col < 12; col++) {
    const base = col * 3 + 1;
    // Vertical splits (same column)
    for (const pair of [
      [base, base + 1],
      [base + 1, base + 2],
    ]) {
      spots.push({
        id: `split-${pair[0]}-${pair[1]}`,
        kind: 'split',
        label: `Split ${pair[0]}/${pair[1]}`,
        numbers: pair,
        payoutOdds: 17,
      });
    }
    // Horizontal splits (adjacent columns)
    if (col < 11) {
      for (let row = 0; row < 3; row++) {
        const a = base + row;
        const b = a + 3;
        spots.push({
          id: `split-${a}-${b}`,
          kind: 'split',
          label: `Split ${a}/${b}`,
          numbers: [a, b],
          payoutOdds: 17,
        });
      }
    }
  }

  // Street (12)
  for (let col = 0; col < 12; col++) {
    const a = col * 3 + 1;
    const c = a + 2;
    spots.push({
      id: `street-${a}-${c}`,
      kind: 'street',
      label: `Street ${a}–${c}`,
      numbers: [a, a + 1, c],
      payoutOdds: 11,
    });
  }

  // Corner (22)
  for (let col = 0; col < 11; col++) {
    for (let row = 0; row < 2; row++) {
      const a = col * 3 + 1 + row;
      const nums = [a, a + 1, a + 3, a + 4];
      spots.push({
        id: `corner-${nums.join('-')}`,
        kind: 'corner',
        label: `Corner ${nums.join('/')}`,
        numbers: nums,
        payoutOdds: 8,
      });
    }
  }

  // Six line (11)
  for (let col = 0; col < 11; col++) {
    const a = col * 3 + 1;
    const b = a + 5;
    spots.push({
      id: `sixline-${a}-${b}`,
      kind: 'sixLine',
      label: `Six line ${a}–${b}`,
      numbers: range(a, b),
      payoutOdds: 5,
    });
  }

  // Dozens (3)
  spots.push(
    {
      id: 'dozen-1',
      kind: 'dozen',
      label: '1st 12 (1–12)',
      numbers: range(1, 12),
      payoutOdds: 2,
    },
    {
      id: 'dozen-2',
      kind: 'dozen',
      label: '2nd 12 (13–24)',
      numbers: range(13, 24),
      payoutOdds: 2,
    },
    {
      id: 'dozen-3',
      kind: 'dozen',
      label: '3rd 12 (25–36)',
      numbers: range(25, 36),
      payoutOdds: 2,
    },
  );

  // Columns (3)
  for (let row = 0; row < 3; row++) {
    const colNum = row + 1;
    const nums: number[] = [];
    for (let c = 0; c < 12; c++) nums.push(c * 3 + colNum);
    spots.push({
      id: `column-${colNum}`,
      kind: 'column',
      label: `Column ${colNum}`,
      numbers: nums,
      payoutOdds: 2,
    });
  }

  // Even-money bets (6)
  const allNonZero = range(1, 36);
  spots.push(
    {
      id: 'red',
      kind: 'red',
      label: 'Red',
      numbers: allNonZero.filter((n) => RED_NUMBERS.has(n)),
      payoutOdds: 1,
    },
    {
      id: 'black',
      kind: 'black',
      label: 'Black',
      numbers: allNonZero.filter((n) => !RED_NUMBERS.has(n)),
      payoutOdds: 1,
    },
    {
      id: 'even',
      kind: 'even',
      label: 'Even',
      numbers: allNonZero.filter((n) => n % 2 === 0),
      payoutOdds: 1,
    },
    {
      id: 'odd',
      kind: 'odd',
      label: 'Odd',
      numbers: allNonZero.filter((n) => n % 2 === 1),
      payoutOdds: 1,
    },
    {
      id: 'low',
      kind: 'low',
      label: '1–18',
      numbers: range(1, 18),
      payoutOdds: 1,
    },
    {
      id: 'high',
      kind: 'high',
      label: '19–36',
      numbers: range(19, 36),
      payoutOdds: 1,
    },
  );

  return spots;
}

export const BET_SPOTS: readonly BetSpot[] = buildBetSpots();

export const BET_SPOT_BY_ID: ReadonlyMap<string, BetSpot> = new Map(
  BET_SPOTS.map((spot) => [spot.id, spot]),
);

export function drawPocket(rng: () => number): number {
  return Math.min(36, Math.max(0, Math.floor(rng() * 37)));
}

export function settleBets(bets: Bets, winningNumber: number): Settlement {
  let totalStaked = 0;
  let totalReturn = 0;
  const winningSpotIds: string[] = [];

  for (const [spotId, amount] of Object.entries(bets)) {
    if (!amount || amount <= 0) continue;
    const spot = BET_SPOT_BY_ID.get(spotId);
    if (!spot) continue;
    totalStaked += amount;
    if (spot.numbers.includes(winningNumber)) {
      totalReturn += amount * (spot.payoutOdds + 1);
      winningSpotIds.push(spotId);
    }
  }

  return {
    winningNumber,
    totalStaked,
    totalReturn,
    net: totalReturn - totalStaked,
    winningSpotIds,
  };
}

export function computeHotCold(
  history: readonly number[],
  count = 4,
): { hot: PocketStat[]; cold: PocketStat[] } {
  const tally = new Array<number>(37).fill(0);
  for (const n of history) {
    if (n >= 0 && n <= 36) tally[n]++;
  }

  const allStats: PocketStat[] = tally.map((c, n) => ({ number: n, count: c }));

  const hot = allStats
    .filter((s) => s.count > 0)
    .sort((a, b) => b.count - a.count || a.number - b.number)
    .slice(0, count);

  const hotSet = new Set(hot.map((s) => s.number));

  const cold = allStats
    .filter((s) => !hotSet.has(s.number))
    .sort((a, b) => a.count - b.count || a.number - b.number)
    .slice(0, count);

  return { hot, cold };
}
