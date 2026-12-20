import { WHEEL_SEGMENTS } from './math.ts';

const SEGMENTS = WHEEL_SEGMENTS.length;
export const SEGMENT_ANGLE = 360 / SEGMENTS;

function mod(value: number, n: number): number {
  return ((value % n) + n) % n;
}

/** Index under the pointer (12 o'clock) for a clockwise wheel rotation. */
export function segmentAtRotation(rotationDeg: number): number {
  return mod(Math.round(-rotationDeg / SEGMENT_ANGLE), SEGMENTS);
}

/** Smallest rotation above current + extraTurns turns that puts winningIndex under the pointer. */
export function computeTargetRotation(
  currentDeg: number,
  winningIndex: number,
  extraTurns = 5,
): number {
  const base = currentDeg + extraTurns * 360;
  const offset = mod(-winningIndex * SEGMENT_ANGLE - base, 360);
  return base + (offset === 0 ? 360 : offset);
}
