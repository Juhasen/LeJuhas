export const NUMBER_TYPES = ['1', '2', '5', '10'] as const;
export type NumberType = (typeof NUMBER_TYPES)[number];

export const BONUS_TYPES = ['doubleOrSplit', 'crateHunt', 'dropZone'] as const;
export type BonusType = (typeof BONUS_TYPES)[number];

export const SEGMENT_TYPES = [...NUMBER_TYPES, ...BONUS_TYPES] as const;
export type SegmentType = (typeof SEGMENT_TYPES)[number];

/** k:1 odds per number type. */
export const PAYOUT_ODDS: Record<NumberType, number> = {
  '1': 1,
  '2': 2,
  '5': 5,
  '10': 10,
};

export const SEGMENT_COUNTS: Record<SegmentType, number> = {
  '1': 21,
  '2': 13,
  '5': 7,
  '10': 4,
  doubleOrSplit: 4,
  crateHunt: 3,
  dropZone: 2,
};

/** Fixed hand-ordered layout: no adjacent 5, 10 or bonus pair (circular). */
// prettier-ignore
export const WHEEL_SEGMENTS: readonly SegmentType[] = [
  '2', '2', '1', '2', '2', '1', '2', '1', 'doubleOrSplit', '2',
  '1', 'crateHunt', '1', '2', '5', '1', 'dropZone', '1', '2', '5',
  '1', 'doubleOrSplit', '2', '1', '5', '1', 'crateHunt', '2', '1', '5',
  '1', '10', 'doubleOrSplit', '1', '2', '1', '5', '10', '1', 'crateHunt',
  '2', '1', '5', '1', '10', 'doubleOrSplit', '1', '2', '1', '5',
  '10', '1', 'dropZone', '1',
];

export const CHIP_VALUES = [1, 5, 10, 25, 50] as const;
export const DEFAULT_CHIP = 5;

export const TOP_MULTIPLIER_TYPE_WEIGHTS: Record<SegmentType, number> = {
  '1': 135,
  '2': 140,
  '5': 80,
  '10': 55,
  doubleOrSplit: 220,
  crateHunt: 200,
  dropZone: 170,
};

export const TOP_MULTIPLIER_VALUES = [
  { value: 2, weight: 50 },
  { value: 3, weight: 25 },
  { value: 5, weight: 13 },
  { value: 10, weight: 7 },
  { value: 20, weight: 4 },
  { value: 50, weight: 1 },
] as const;

export interface TopMultiplier {
  readonly type: SegmentType;
  readonly multiplier: number;
}

export interface RoundOutcome {
  readonly topMultiplier: TopMultiplier;
  readonly winningIndex: number;
  readonly winningType: SegmentType;
}

/** Positive integer stakes per segment type. */
export type Bets = Partial<Record<SegmentType, number>>;

export interface Settlement {
  readonly totalStake: number;
  readonly totalReturn: number;
  readonly winningStake: number;
  readonly appliedMultiplier: number;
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

function pickWeighted<T>(
  items: readonly T[],
  weightOf: (item: T) => number,
  rng: () => number,
): T {
  const value = rng();
  if (value <= 0) return items[0];
  if (value >= 1) return items[items.length - 1];
  let threshold = value * items.reduce((sum, item) => sum + weightOf(item), 0);
  for (const item of items) {
    threshold -= weightOf(item);
    if (threshold < 0) return item;
  }
  return items[items.length - 1];
}

export function pickWinningIndex(rng: () => number): number {
  const index = Math.floor(rng() * WHEEL_SEGMENTS.length);
  return Math.min(WHEEL_SEGMENTS.length - 1, Math.max(0, index));
}

export function drawTopMultiplier(rng: () => number): TopMultiplier {
  const type = pickWeighted(
    SEGMENT_TYPES,
    (t) => TOP_MULTIPLIER_TYPE_WEIGHTS[t],
    rng,
  );
  const { value } = pickWeighted(TOP_MULTIPLIER_VALUES, (v) => v.weight, rng);
  return { type, multiplier: value };
}

/** Fixed draw order (Top Multiplier, then winning index) so a seed reproduces a Round. */
export function drawRound(rng: () => number): RoundOutcome {
  const topMultiplier = drawTopMultiplier(rng);
  const winningIndex = pickWinningIndex(rng);
  return {
    topMultiplier,
    winningIndex,
    winningType: WHEEL_SEGMENTS[winningIndex],
  };
}

export function isBonusType(type: SegmentType): type is BonusType {
  return (BONUS_TYPES as readonly string[]).includes(type);
}

export function isNumberType(type: SegmentType): type is NumberType {
  return !isBonusType(type);
}

export function sumBets(bets: Bets): number {
  return SEGMENT_TYPES.reduce((sum, t) => sum + (bets[t] ?? 0), 0);
}

export function settleBets(
  bets: Bets,
  outcome: RoundOutcome,
  bonusBaseMultiplier?: number,
): Settlement {
  const totalStake = sumBets(bets);
  const { winningType, topMultiplier } = outcome;
  const winningStake = bets[winningType] ?? 0;
  const appliedMultiplier =
    winningStake > 0 && topMultiplier.type === winningType
      ? topMultiplier.multiplier
      : 1;
  if (isBonusType(winningType)) {
    const totalReturn =
      winningStake * ((bonusBaseMultiplier ?? 0) * appliedMultiplier);
    return { totalStake, totalReturn, winningStake, appliedMultiplier };
  }
  const totalReturn =
    winningStake * (PAYOUT_ODDS[winningType] * appliedMultiplier + 1);
  return { totalStake, totalReturn, winningStake, appliedMultiplier };
}

export function segmentLabel(type: SegmentType): string {
  switch (type) {
    case 'doubleOrSplit':
      return 'Double or Split';
    case 'crateHunt':
      return 'Crate Hunt';
    case 'dropZone':
      return 'Drop Zone';
    default:
      return type;
  }
}

export function topMultiplierLabel({
  type,
  multiplier,
}: TopMultiplier): string {
  return `${segmentLabel(type)} ×${multiplier}`;
}
