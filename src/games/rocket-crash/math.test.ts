import { describe, expect, it } from 'vitest';
import { createRng } from '../../lib/rng.ts';
import {
  MAX_AUTO_CASH_OUT,
  MAX_CRASH,
  MIN_AUTO_CASH_OUT,
  MIN_CRASH,
  RTP,
  classifyCrash,
  drawCrashPoint,
  multiplierAt,
  parseAutoCashOut,
  payout,
  resolveAutoCashOut,
  settle,
  settleOnLeave,
  timeForMultiplier,
} from './math.ts';

describe('drawCrashPoint', () => {
  it('returns instant crash 1.00 for u = 0 and u <= 0.03', () => {
    expect(drawCrashPoint(() => 0)).toBe(MIN_CRASH);
    expect(drawCrashPoint(() => 0.03)).toBe(MIN_CRASH);
  });

  it('computes exact unrounded RTP / (1 - u) for mid values', () => {
    expect(drawCrashPoint(() => 0.5)).toBeCloseTo(1.94, 10);
  });

  it('caps at MAX_CRASH for high u and guards u >= 1', () => {
    expect(drawCrashPoint(() => 0.9999)).toBe(MAX_CRASH);
    expect(drawCrashPoint(() => 1)).toBe(MAX_CRASH);
  });
});

describe('multiplierAt and timeForMultiplier', () => {
  it('returns 1 at or before 0ms and grows strictly', () => {
    expect(multiplierAt(-100)).toBe(1);
    expect(multiplierAt(0)).toBe(1);
    expect(multiplierAt(2000)).toBeGreaterThan(multiplierAt(1000));
    expect(multiplierAt(10000)).toBeGreaterThan(multiplierAt(2000));
  });

  it('returns 0 for multipliers <= 1 and round-trips cleanly', () => {
    expect(timeForMultiplier(0.5)).toBe(0);
    expect(timeForMultiplier(1)).toBe(0);
    for (const m of [1.01, 1.5, 2, 5, 10, 100, 1000]) {
      expect(multiplierAt(timeForMultiplier(m))).toBeCloseTo(m, 8);
    }
  });
});

describe('payout and settle', () => {
  it('floors payout to an integer', () => {
    expect(payout(10, 1.999)).toBe(19);
    expect(payout(100, 1.5)).toBe(150);
  });

  it('wins strictly when cashOutMultiplier < crashPoint', () => {
    expect(settle(10, 1.5, 2.0)).toEqual({
      won: true,
      payout: 15,
      multiplier: 1.5,
    });
  });

  it('loses on tie, overshoot, or null', () => {
    expect(settle(10, 2.0, 2.0)).toEqual({
      won: false,
      payout: 0,
      multiplier: null,
    });
    expect(settle(10, 2.5, 2.0)).toEqual({
      won: false,
      payout: 0,
      multiplier: null,
    });
    expect(settle(10, null, 2.0)).toEqual({
      won: false,
      payout: 0,
      multiplier: null,
    });
  });
});

describe('resolveAutoCashOut', () => {
  it('fires at exact target even when elapsedMs jumps past target time', () => {
    const target = 2.0;
    const crash = 10.0;
    const targetTime = timeForMultiplier(target);
    expect(resolveAutoCashOut(target, crash, targetTime)).toBe(target);
    expect(resolveAutoCashOut(target, crash, targetTime + 15000)).toBe(target);
  });

  it('returns null before target time, when disabled, or when target >= crashPoint', () => {
    const target = 2.0;
    const targetTime = timeForMultiplier(target);
    expect(resolveAutoCashOut(null, 10, targetTime + 100)).toBeNull();
    expect(resolveAutoCashOut(target, 10, targetTime - 1)).toBeNull();
    expect(resolveAutoCashOut(target, 2.0, targetTime + 100)).toBeNull();
    expect(resolveAutoCashOut(target, 1.5, targetTime + 100)).toBeNull();
  });
});

describe('settleOnLeave', () => {
  it('preserves manual cash-out when already cashed out', () => {
    expect(settleOnLeave(10, 1.5, 3.0, 5.0)).toEqual({
      won: true,
      payout: 15,
      multiplier: 1.5,
    });
  });

  it('applies auto cash-out when strictly below crashPoint', () => {
    expect(settleOnLeave(10, null, 2.5, 3.0)).toEqual({
      won: true,
      payout: 25,
      multiplier: 2.5,
    });
  });

  it('loses bet when no cash-out beats crashPoint', () => {
    expect(settleOnLeave(10, null, null, 5.0)).toEqual({
      won: false,
      payout: 0,
      multiplier: null,
    });
    expect(settleOnLeave(10, null, 5.0, 5.0)).toEqual({
      won: false,
      payout: 0,
      multiplier: null,
    });
    expect(settleOnLeave(10, null, 6.0, 5.0)).toEqual({
      won: false,
      payout: 0,
      multiplier: null,
    });
  });
});

describe('parseAutoCashOut', () => {
  it('treats empty or whitespace as disabled', () => {
    expect(parseAutoCashOut('')).toEqual({ ok: true, value: null });
    expect(parseAutoCashOut('   ')).toEqual({ ok: true, value: null });
  });

  it('accepts valid bounds and normalizes comma decimals', () => {
    expect(parseAutoCashOut(String(MIN_AUTO_CASH_OUT))).toEqual({
      ok: true,
      value: 1.01,
    });
    expect(parseAutoCashOut(String(MAX_AUTO_CASH_OUT))).toEqual({
      ok: true,
      value: 999.99,
    });
    expect(parseAutoCashOut('2,50')).toEqual({ ok: true, value: 2.5 });
    expect(parseAutoCashOut(' 12.3 ')).toEqual({ ok: true, value: 12.3 });
  });

  it('rejects out-of-range, non-numeric, and >2 decimal inputs', () => {
    for (const bad of ['1', '1.00', '0.5', '1000', 'abc', '2.345', '-2']) {
      const res = parseAutoCashOut(bad);
      expect(res.ok).toBe(false);
    }
  });
});

describe('classifyCrash', () => {
  it('classifies crash points into low, mid, and high tiers', () => {
    expect(classifyCrash(1.0)).toBe('low');
    expect(classifyCrash(1.99)).toBe('low');
    expect(classifyCrash(2.0)).toBe('mid');
    expect(classifyCrash(9.99)).toBe('mid');
    expect(classifyCrash(10.0)).toBe('high');
    expect(classifyCrash(1000)).toBe('high');
  });
});

describe('Monte Carlo RTP', () => {
  it('stays within 97% ± 0.5% across 200,000 rounds for each target', () => {
    const rounds = 200_000;
    const bet = 100;
    const targets = [1.5, 2.0, 5.0, 10.0];
    const totals = new Array<number>(targets.length).fill(0);
    const unflooredTotals = new Array<number>(targets.length).fill(0);
    const rng = createRng(42);

    for (let i = 0; i < rounds; i++) {
      const crash = drawCrashPoint(rng);
      for (let t = 0; t < targets.length; t++) {
        const target = targets[t];
        const res = settle(bet, target, crash);
        totals[t] += res.payout;
        if (target < crash) {
          unflooredTotals[t] += bet * target;
        }
      }
    }

    for (let t = 0; t < targets.length; t++) {
      const rtp = totals[t] / (rounds * bet);
      expect(rtp).toBeGreaterThanOrEqual(RTP - 0.005);
      expect(rtp).toBeLessThanOrEqual(RTP + 0.005);

      const unflooredRtp = unflooredTotals[t] / (rounds * bet);
      expect(unflooredRtp).toBeGreaterThanOrEqual(RTP - 0.005);
      expect(unflooredRtp).toBeLessThanOrEqual(RTP + 0.005);
    }
  });
});
