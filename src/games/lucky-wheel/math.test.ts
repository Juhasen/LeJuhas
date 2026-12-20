import { describe, expect, it } from 'vitest';
import {
  NUMBER_TYPES,
  PAYOUT_ODDS,
  SEGMENT_COUNTS,
  TOP_MULTIPLIER_TYPE_WEIGHTS,
  TOP_MULTIPLIER_VALUES,
  WHEEL_SEGMENTS,
  createRng,
  drawRound,
  drawTopMultiplier,
  pickWinningIndex,
  settleBets,
  type RoundOutcome,
  type SegmentType,
} from './math.ts';

function sequence(...values: number[]): () => number {
  let i = 0;
  return () => values[i++];
}

function outcome(
  winningType: SegmentType,
  topType: SegmentType,
  multiplier: number,
): RoundOutcome {
  return {
    topMultiplier: { type: topType, multiplier },
    winningIndex: WHEEL_SEGMENTS.indexOf(winningType),
    winningType,
  };
}

describe('WHEEL_SEGMENTS', () => {
  it('has 54 segments with counts 21/13/7/4/9', () => {
    expect(WHEEL_SEGMENTS).toHaveLength(54);
    const counts: Record<string, number> = {};
    for (const s of WHEEL_SEGMENTS) counts[s] = (counts[s] ?? 0) + 1;
    expect(counts).toEqual({ '1': 21, '2': 13, '5': 7, '10': 4, bonus: 9 });
    expect(counts).toEqual(SEGMENT_COUNTS);
  });

  it('never puts two 10, 5 or bonus segments next to each other (circular)', () => {
    for (let i = 0; i < 54; i++) {
      const a = WHEEL_SEGMENTS[i];
      const b = WHEEL_SEGMENTS[(i + 1) % 54];
      if (a === '10' || a === '5' || a === 'bonus') expect(b).not.toBe(a);
    }
  });
});

describe('rng and draws', () => {
  it('same seed gives same sequence and same Round', () => {
    const a = createRng(42);
    const b = createRng(42);
    for (let i = 0; i < 5; i++) expect(a()).toBe(b());
    expect(drawRound(createRng(7))).toEqual(drawRound(createRng(7)));
  });

  it('pickWinningIndex clamps to 0..53', () => {
    expect(pickWinningIndex(() => 0)).toBe(0);
    expect(pickWinningIndex(() => 0.999999)).toBe(53);
    expect(pickWinningIndex(() => -0.1)).toBe(0);
    expect(pickWinningIndex(() => 1)).toBe(53);
  });

  it('drawTopMultiplier maps boundary values', () => {
    expect(drawTopMultiplier(() => 0)).toEqual({ type: '1', multiplier: 2 });
    expect(drawTopMultiplier(() => -0.1)).toEqual({ type: '1', multiplier: 2 });
    expect(drawTopMultiplier(() => 0.999999)).toEqual({
      type: 'bonus',
      multiplier: 50,
    });
    expect(drawTopMultiplier(() => 1)).toEqual({
      type: 'bonus',
      multiplier: 50,
    });
  });

  it('drawTopMultiplier respects weight thresholds', () => {
    // type thresholds per 1000: 1 <135, 2 <275, 5 <355, 10 <410, bonus rest
    // value thresholds per 100: 2 <50, 3 <75, 5 <88, 10 <95, 20 <99, 50 rest
    expect(drawTopMultiplier(sequence(0.1349, 0.4999))).toEqual({
      type: '1',
      multiplier: 2,
    });
    expect(drawTopMultiplier(sequence(0.135, 0.5))).toEqual({
      type: '2',
      multiplier: 3,
    });
    expect(drawTopMultiplier(sequence(0.275, 0.75))).toEqual({
      type: '5',
      multiplier: 5,
    });
    expect(drawTopMultiplier(sequence(0.355, 0.88))).toEqual({
      type: '10',
      multiplier: 10,
    });
    expect(drawTopMultiplier(sequence(0.41, 0.95))).toEqual({
      type: 'bonus',
      multiplier: 20,
    });
    expect(drawTopMultiplier(sequence(0.5, 0.99))).toEqual({
      type: 'bonus',
      multiplier: 50,
    });
  });

  it('drawRound draws Top Multiplier first, then the winning index', () => {
    const round = drawRound(sequence(0.3, 0.9, 0));
    expect(round.topMultiplier).toEqual({ type: '5', multiplier: 10 });
    expect(round.winningIndex).toBe(0);
    expect(round.winningType).toBe(WHEEL_SEGMENTS[0]);
  });
});

describe('settleBets', () => {
  it('pays stake * (k + 1) on a plain win', () => {
    expect(settleBets({ '2': 10 }, outcome('2', '1', 3))).toEqual({
      totalStake: 10,
      totalReturn: 30,
      winningStake: 10,
      appliedMultiplier: 1,
    });
  });

  it('applies the Top Multiplier to the odds when its type wins', () => {
    const result = settleBets({ '5': 5 }, outcome('5', '5', 10));
    expect(result.totalReturn).toBe(255);
    expect(result.appliedMultiplier).toBe(10);
  });

  it('ignores a Top Multiplier on a losing type', () => {
    const result = settleBets({ '1': 10, '10': 10 }, outcome('1', '10', 50));
    expect(result.totalStake).toBe(20);
    expect(result.totalReturn).toBe(20);
  });

  it('returns 0 on a bonus winner and for empty Bets', () => {
    expect(
      settleBets({ '1': 10, '2': 5 }, outcome('bonus', 'bonus', 5)).totalReturn,
    ).toBe(0);
    expect(settleBets({}, outcome('1', '1', 2))).toEqual({
      totalStake: 0,
      totalReturn: 0,
      winningStake: 0,
      appliedMultiplier: 1,
    });
  });
});

describe('RTP', () => {
  it('analytic RTP per number type is within [0.94, 0.97]', () => {
    const totalTypeWeight = Object.values(TOP_MULTIPLIER_TYPE_WEIGHTS).reduce(
      (a, b) => a + b,
      0,
    );
    const valueWeight = TOP_MULTIPLIER_VALUES.reduce((a, v) => a + v.weight, 0);
    const meanMultiplier =
      TOP_MULTIPLIER_VALUES.reduce((a, v) => a + v.value * v.weight, 0) /
      valueWeight;
    const expected = { '1': 0.9563, '2': 0.9514, '5': 0.9541, '10': 0.9533 };
    for (const t of NUMBER_TYPES) {
      const p = TOP_MULTIPLIER_TYPE_WEIGHTS[t] / totalTypeWeight;
      const meanM = 1 + p * (meanMultiplier - 1);
      const rtp = (SEGMENT_COUNTS[t] / 54) * (PAYOUT_ODDS[t] * meanM + 1);
      expect(rtp).toBeGreaterThanOrEqual(0.94);
      expect(rtp).toBeLessThanOrEqual(0.97);
      expect(rtp).toBeCloseTo(expected[t], 4);
    }
  });

  // 1,000,000 Rounds take ~1.5 s alone; allow for a loaded machine.
  it(
    'Monte Carlo aggregate RTP over 1,000,000 Rounds is within [0.94, 0.97]',
    { timeout: 30_000 },
    () => {
      const rng = createRng(20261220);
      const bets = { '1': 1, '2': 1, '5': 1, '10': 1 };
      let staked = 0;
      let returned = 0;
      for (let i = 0; i < 1_000_000; i++) {
        const result = settleBets(bets, drawRound(rng));
        staked += result.totalStake;
        returned += result.totalReturn;
      }
      const rtp = returned / staked;
      expect(rtp).toBeGreaterThanOrEqual(0.94);
      expect(rtp).toBeLessThanOrEqual(0.97);
    },
  );
});
