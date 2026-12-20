import { WHEEL_ORDER } from './math.ts';

const POCKETS = WHEEL_ORDER.length;
export const POCKET_ANGLE = 360 / POCKETS;

const INDEX_BY_POCKET: ReadonlyMap<number, number> = new Map(
  WHEEL_ORDER.map((pocket, index) => [pocket, index]),
);

function mod(value: number, n: number): number {
  return ((value % n) + n) % n;
}

export function pocketIndex(number: number): number {
  const index = INDEX_BY_POCKET.get(number);
  if (index === undefined) {
    throw new RangeError(`Invalid roulette pocket number: ${number}`);
  }
  return index;
}

/** Pocket number under the 12 o'clock pointer for a clockwise wheel rotation. */
export function pocketAtRotation(rotationDeg: number): number {
  const index = mod(Math.round(-rotationDeg / POCKET_ANGLE), POCKETS);
  return WHEEL_ORDER[index];
}

/** Smallest rotation >= currentDeg + extraTurns * 360 that places winningNumber at 12 o'clock. */
export function computeTargetRotation(
  currentDeg: number,
  winningNumber: number,
  extraTurns = 5,
): number {
  const targetIndex = pocketIndex(winningNumber);
  const base = currentDeg + extraTurns * 360;
  const offset = mod(-targetIndex * POCKET_ANGLE - base, 360);
  return base + offset;
}

/** Largest rotation <= currentBallDeg - extraBallTurns * 360 that is 0 deg mod 360. */
export function computeBallTargetRotation(
  currentBallDeg: number,
  extraBallTurns = 5,
): number {
  const base = currentBallDeg - extraBallTurns * 360;
  return base - mod(base, 360);
}
