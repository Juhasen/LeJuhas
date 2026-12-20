import { describe, expect, it } from 'vitest';
import {
  CRATE_COUNT,
  CRATE_PICK_TIMEOUT_MS,
  DROP_ZONE_MAX_DOUBLES,
  DROP_ZONE_ROWS,
  DROP_ZONE_SLOTS,
  drawBonusOutcome,
  playCrateHunt,
  playDoubleOrSplit,
  playDropZone,
  resolveCratePick,
} from './bonusRounds.ts';
import { createRng } from './math.ts';

function sequence(...values: number[]): () => number {
  let i = 0;
  return () => values[i++];
}

describe('playDoubleOrSplit', () => {
  it('is deterministic for a given seed', () => {
    expect(playDoubleOrSplit(createRng(42))).toEqual(
      playDoubleOrSplit(createRng(42)),
    );
  });

  it('draws red and blue multipliers in [2, 50] and sets baseMultiplier to the winning side', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const result = playDoubleOrSplit(createRng(seed));
      expect(result.kind).toBe('doubleOrSplit');
      expect(result.red).toBeGreaterThanOrEqual(2);
      expect(result.red).toBeLessThanOrEqual(50);
      expect(result.blue).toBeGreaterThanOrEqual(2);
      expect(result.blue).toBeLessThanOrEqual(50);
      expect(['red', 'blue']).toContain(result.winningSide);
      expect(result.baseMultiplier).toBe(
        result.winningSide === 'red' ? result.red : result.blue,
      );
    }
  });
});

describe('playCrateHunt', () => {
  it('exposes 48 crates and a 10s pick timeout', () => {
    expect(CRATE_COUNT).toBe(48);
    expect(CRATE_PICK_TIMEOUT_MS).toBe(10_000);
  });

  it('is deterministic for a given seed', () => {
    expect(playCrateHunt(createRng(7))).toEqual(playCrateHunt(createRng(7)));
  });

  it('uses autoPickIndex when pickedIndex is omitted or out of range', () => {
    const omitted = playCrateHunt(createRng(11));
    expect(omitted.crates).toHaveLength(48);
    expect(omitted.autoPicked).toBe(true);
    expect(omitted.pickedIndex).toBeGreaterThanOrEqual(0);
    expect(omitted.pickedIndex).toBeLessThan(48);
    expect(omitted.baseMultiplier).toBe(omitted.crates[omitted.pickedIndex]);
    for (const value of omitted.crates) {
      expect(value).toBeGreaterThanOrEqual(5);
      expect(value).toBeLessThanOrEqual(500);
    }

    const outOfRange = playCrateHunt(createRng(11), 99);
    expect(outOfRange.autoPicked).toBe(true);
    expect(outOfRange.pickedIndex).toBe(omitted.pickedIndex);
  });

  it('uses an explicit pickedIndex with autoPicked: false', () => {
    const result = playCrateHunt(createRng(11), 5);
    expect(result.autoPicked).toBe(false);
    expect(result.pickedIndex).toBe(5);
    expect(result.baseMultiplier).toBe(result.crates[5]);
  });

  it('resolveCratePick keeps the same 48-crate board and updates the picked crate', () => {
    const initial = playCrateHunt(createRng(19));
    expect(initial.autoPicked).toBe(true);
    const chosen = (initial.pickedIndex + 1) % CRATE_COUNT;
    const resolved = resolveCratePick(initial, chosen);
    expect(resolved.crates).toBe(initial.crates);
    expect(resolved.pickedIndex).toBe(chosen);
    expect(resolved.autoPicked).toBe(false);
    expect(resolved.baseMultiplier).toBe(initial.crates[chosen]);
  });
});

describe('playDropZone', () => {
  it('has 15 rows and 16 slots including 2, 1000, and DOUBLE', () => {
    expect(DROP_ZONE_ROWS).toBe(15);
    expect(DROP_ZONE_SLOTS).toHaveLength(16);
    expect(DROP_ZONE_SLOTS).toContain(2);
    expect(DROP_ZONE_SLOTS).toContain(1000);
    expect(DROP_ZONE_SLOTS[8]).toBe('DOUBLE');
    expect(DROP_ZONE_MAX_DOUBLES).toBe(5);
  });

  it('is deterministic for a given seed including directions', () => {
    expect(playDropZone(createRng(123))).toEqual(playDropZone(createRng(123)));
  });

  it('produces 15 binary directions summing to slotIndex for every drop', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const result = playDropZone(createRng(seed));
      expect(result.kind).toBe('dropZone');
      expect(result.drops.length).toBeGreaterThanOrEqual(1);
      expect(result.drops.length).toBeLessThanOrEqual(
        DROP_ZONE_MAX_DOUBLES + 1,
      );
      expect(result.doubleCount).toBe(result.drops.length - 1);
      for (const drop of result.drops) {
        expect(drop.directions).toHaveLength(DROP_ZONE_ROWS);
        const sum = drop.directions.reduce<number>((a, b) => a + b, 0);
        expect(sum).toBe(drop.slotIndex);
      }
      const last = result.drops[result.drops.length - 1];
      expect(last.landed).toBe(result.baseMultiplier);
      expect(last.slotIndex).toBe(result.finalSlotIndex);
      const raw = DROP_ZONE_SLOTS[last.slotIndex];
      expect(typeof raw).toBe('number');
      expect(result.baseMultiplier).toBe(
        (raw as number) * 2 ** result.doubleCount,
      );
    }
  });

  it('doubles all slots on DOUBLE and terminates cleanly on a numeric slot at DROP_ZONE_MAX_DOUBLES', () => {
    // Slot 8 is DOUBLE: 8 ones followed by 7 zeros.
    const doublePath = [1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0];
    // Slot 9 is 7: 9 ones followed by 6 zeros.
    const sevenPath = [1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0];
    const seq = sequence(
      // 6 consecutive DOUBLE paths (6th should be excluded and re-drawn)
      ...Array.from({ length: 6 }, () =>
        doublePath.map((d) => (d === 1 ? 0.9 : 0.1)),
      ).flat(),
      ...sevenPath.map((d) => (d === 1 ? 0.9 : 0.1)),
    );
    const result = playDropZone(seq);
    expect(result.doubleCount).toBe(DROP_ZONE_MAX_DOUBLES);
    expect(result.drops).toHaveLength(DROP_ZONE_MAX_DOUBLES + 1);
    for (let i = 0; i < DROP_ZONE_MAX_DOUBLES; i++) {
      expect(result.drops[i].landed).toBe('DOUBLE');
      expect(result.drops[i].slotMultiplierBefore).toBe(2 ** i);
    }
    const finalDrop = result.drops[DROP_ZONE_MAX_DOUBLES];
    expect(finalDrop.slotIndex).toBe(9);
    expect(finalDrop.slotMultiplierBefore).toBe(2 ** DROP_ZONE_MAX_DOUBLES);
    expect(result.baseMultiplier).toBe(7 * 2 ** DROP_ZONE_MAX_DOUBLES);
  });
});

describe('drawBonusOutcome', () => {
  it('dispatches to the matching bonus generator', () => {
    expect(drawBonusOutcome('doubleOrSplit', createRng(1)).kind).toBe(
      'doubleOrSplit',
    );
    expect(drawBonusOutcome('crateHunt', createRng(1)).kind).toBe('crateHunt');
    expect(drawBonusOutcome('dropZone', createRng(1)).kind).toBe('dropZone');
  });
});
