import type { BonusType } from './math.ts';

export const DOUBLE_OR_SPLIT_TABLE = [
  { value: 2, weight: 24 },
  { value: 3, weight: 21 },
  { value: 5, weight: 19 },
  { value: 7, weight: 13 },
  { value: 10, weight: 10 },
  { value: 15, weight: 6 },
  { value: 25, weight: 4 },
  { value: 50, weight: 3 },
] as const;

export const CRATE_COUNT = 48;
export const CRATE_PICK_TIMEOUT_MS = 10_000;

export const CRATE_HUNT_TABLE = [
  { value: 5, weight: 530 },
  { value: 7, weight: 235 },
  { value: 10, weight: 120 },
  { value: 15, weight: 53 },
  { value: 20, weight: 31 },
  { value: 50, weight: 17 },
  { value: 100, weight: 9 },
  { value: 200, weight: 3 },
  { value: 500, weight: 2 },
] as const;

export const DROP_ZONE_ROWS = 15;
export const DROP_ZONE_MAX_DOUBLES = 5;

export type DropZoneSlot = number | 'DOUBLE';

export const DROP_ZONE_SLOTS: readonly DropZoneSlot[] = [
  1000,
  500,
  200,
  50,
  25,
  15,
  10,
  7,
  'DOUBLE',
  7,
  10,
  15,
  25,
  50,
  2,
  1000,
];

export type CoinSide = 'red' | 'blue';

export interface DoubleOrSplitOutcome {
  readonly kind: 'doubleOrSplit';
  readonly red: number;
  readonly blue: number;
  readonly winningSide: CoinSide;
  readonly baseMultiplier: number;
}

export interface CrateHuntOutcome {
  readonly kind: 'crateHunt';
  readonly crates: readonly number[];
  readonly pickedIndex: number;
  readonly autoPicked: boolean;
  readonly baseMultiplier: number;
}

export interface DropZoneDrop {
  readonly directions: readonly (0 | 1)[];
  readonly slotIndex: number;
  readonly landed: number | 'DOUBLE';
  readonly slotMultiplierBefore: number;
}

export interface DropZoneOutcome {
  readonly kind: 'dropZone';
  readonly drops: readonly DropZoneDrop[];
  readonly doubleCount: number;
  readonly finalSlotIndex: number;
  readonly baseMultiplier: number;
}

export type BonusOutcome =
  | DoubleOrSplitOutcome
  | CrateHuntOutcome
  | DropZoneOutcome;

function pickWeightedValue(
  table: readonly { readonly value: number; readonly weight: number }[],
  rng: () => number,
): number {
  const value = rng();
  if (value <= 0) return table[0].value;
  if (value >= 1) return table[table.length - 1].value;
  const total = table.reduce((sum, item) => sum + item.weight, 0);
  let threshold = value * total;
  for (const item of table) {
    threshold -= item.weight;
    if (threshold < 0) return item.value;
  }
  return table[table.length - 1].value;
}

function isValidCrateIndex(index: number | undefined): index is number {
  return (
    typeof index === 'number' &&
    Number.isInteger(index) &&
    index >= 0 &&
    index < CRATE_COUNT
  );
}

export function playDoubleOrSplit(rng: () => number): DoubleOrSplitOutcome {
  const red = pickWeightedValue(DOUBLE_OR_SPLIT_TABLE, rng);
  const blue = pickWeightedValue(DOUBLE_OR_SPLIT_TABLE, rng);
  const winningSide: CoinSide = rng() < 0.5 ? 'red' : 'blue';
  return {
    kind: 'doubleOrSplit',
    red,
    blue,
    winningSide,
    baseMultiplier: winningSide === 'red' ? red : blue,
  };
}

export function playCrateHunt(
  rng: () => number,
  pickedIndex?: number,
): CrateHuntOutcome {
  const crates = Array.from({ length: CRATE_COUNT }, () =>
    pickWeightedValue(CRATE_HUNT_TABLE, rng),
  );
  const autoPickIndex = Math.min(
    CRATE_COUNT - 1,
    Math.max(0, Math.floor(rng() * CRATE_COUNT)),
  );
  const hasValidPick = isValidCrateIndex(pickedIndex);
  const chosenIndex = hasValidPick ? pickedIndex : autoPickIndex;
  return {
    kind: 'crateHunt',
    crates,
    pickedIndex: chosenIndex,
    autoPicked: !hasValidPick,
    baseMultiplier: crates[chosenIndex],
  };
}

export function resolveCratePick(
  outcome: CrateHuntOutcome,
  pickedIndex: number,
): CrateHuntOutcome {
  if (!isValidCrateIndex(pickedIndex)) return outcome;
  return {
    kind: 'crateHunt',
    crates: outcome.crates,
    pickedIndex,
    autoPicked: false,
    baseMultiplier: outcome.crates[pickedIndex],
  };
}

function drawDropDirections(rng: () => number): {
  directions: readonly (0 | 1)[];
  slotIndex: number;
} {
  const directions: (0 | 1)[] = [];
  let slotIndex = 0;
  for (let row = 0; row < DROP_ZONE_ROWS; row++) {
    const step: 0 | 1 = rng() < 0.5 ? 0 : 1;
    directions.push(step);
    slotIndex += step;
  }
  return { directions, slotIndex };
}

export function playDropZone(rng: () => number): DropZoneOutcome {
  const drops: DropZoneDrop[] = [];
  let doubleCount = 0;

  while (true) {
    const { directions, slotIndex } = drawDropDirections(rng);
    const slot = DROP_ZONE_SLOTS[slotIndex];
    const slotMultiplierBefore = 2 ** doubleCount;

    if (slot === 'DOUBLE') {
      if (doubleCount >= DROP_ZONE_MAX_DOUBLES) {
        continue;
      }
      drops.push({
        directions,
        slotIndex,
        landed: 'DOUBLE',
        slotMultiplierBefore,
      });
      doubleCount += 1;
      continue;
    }

    const baseMultiplier = slot * slotMultiplierBefore;
    drops.push({
      directions,
      slotIndex,
      landed: baseMultiplier,
      slotMultiplierBefore,
    });
    return {
      kind: 'dropZone',
      drops,
      doubleCount,
      finalSlotIndex: slotIndex,
      baseMultiplier,
    };
  }
}

export function drawBonusOutcome(
  type: BonusType,
  rng: () => number,
): BonusOutcome {
  switch (type) {
    case 'doubleOrSplit':
      return playDoubleOrSplit(rng);
    case 'crateHunt':
      return playCrateHunt(rng);
    case 'dropZone':
      return playDropZone(rng);
  }
}
