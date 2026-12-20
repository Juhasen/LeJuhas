import { describe, expect, it } from 'vitest';
import {
  BET_SPOTS,
  BET_SPOT_BY_ID,
  RED_NUMBERS,
  WHEEL_ORDER,
  computeHotCold,
  drawPocket,
  pocketColor,
  settleBets,
} from './math.ts';

describe('wheel order and pocket colours', () => {
  it('has 37 unique pockets matching the standard European clockwise order', () => {
    expect(WHEEL_ORDER).toHaveLength(37);
    expect(new Set(WHEEL_ORDER).size).toBe(37);
    expect(WHEEL_ORDER[0]).toBe(0);
    expect(WHEEL_ORDER).toEqual([
      0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5,
      24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
    ]);
  });

  it('classifies 0 as green, 18 red, and 18 black', () => {
    expect(pocketColor(0)).toBe('green');
    expect(RED_NUMBERS.size).toBe(18);
    let reds = 0;
    let blacks = 0;
    for (let n = 1; n <= 36; n++) {
      const c = pocketColor(n);
      if (c === 'red') reds++;
      else if (c === 'black') blacks++;
    }
    expect(reds).toBe(18);
    expect(blacks).toBe(18);
    expect(pocketColor(1)).toBe('red');
    expect(pocketColor(2)).toBe('black');
    expect(pocketColor(36)).toBe('red');
  });
});

describe('BET_SPOTS catalog', () => {
  it('contains all 151 European bet spots with unique IDs and labels', () => {
    expect(BET_SPOTS).toHaveLength(151);
    expect(BET_SPOT_BY_ID.size).toBe(151);
    expect(new Set(BET_SPOTS.map((s) => s.label)).size).toBe(151);

    const counts: Record<string, number> = {};
    for (const spot of BET_SPOTS) {
      counts[spot.kind] = (counts[spot.kind] ?? 0) + 1;
      expect(spot.numbers.length * (spot.payoutOdds + 1)).toBe(36);
    }

    expect(counts).toEqual({
      straight: 37,
      split: 57,
      street: 12,
      corner: 22,
      sixLine: 11,
      dozen: 3,
      column: 3,
      red: 1,
      black: 1,
      even: 1,
      odd: 1,
      low: 1,
      high: 1,
    });
  });

  it('includes specific documented spots with exact labels and numbers', () => {
    const split1720 = BET_SPOT_BY_ID.get('split-17-20');
    expect(split1720).toBeDefined();
    expect(split1720?.label).toBe('Split 17/20');
    expect(split1720?.numbers).toEqual([17, 20]);
    expect(split1720?.payoutOdds).toBe(17);

    const corner1245 = BET_SPOT_BY_ID.get('corner-1-2-4-5');
    expect(corner1245?.label).toBe('Corner 1/2/4/5');
    expect(corner1245?.numbers).toEqual([1, 2, 4, 5]);
    expect(corner1245?.payoutOdds).toBe(8);

    const street13 = BET_SPOT_BY_ID.get('street-1-3');
    expect(street13?.label).toBe('Street 1–3');
    expect(street13?.numbers).toEqual([1, 2, 3]);
    expect(street13?.payoutOdds).toBe(11);

    const six16 = BET_SPOT_BY_ID.get('sixline-1-6');
    expect(six16?.label).toBe('Six line 1–6');
    expect(six16?.numbers).toEqual([1, 2, 3, 4, 5, 6]);
    expect(six16?.payoutOdds).toBe(5);
  });
});

describe('settleBets', () => {
  it('settles straight 0 win and loses every outside bet on 0', () => {
    const bets = {
      'straight-0': 10,
      red: 5,
      black: 5,
      even: 5,
      odd: 5,
      low: 5,
      high: 5,
      'dozen-1': 5,
      'column-1': 5,
    };
    const res = settleBets(bets, 0);
    expect(res.winningNumber).toBe(0);
    expect(res.totalStaked).toBe(50);
    expect(res.totalReturn).toBe(360);
    expect(res.net).toBe(310);
    expect(res.winningSpotIds).toEqual(['straight-0']);
  });

  it('settles combined inside and outside bets accurately', () => {
    const bets = {
      'straight-17': 10,
      'split-17-20': 10,
      'street-16-18': 5,
      'corner-14-15-17-18': 5,
      'sixline-16-21': 5,
      'dozen-2': 10,
      'column-2': 10,
      black: 10,
      odd: 10,
      low: 10,
      red: 10,
    };
    const res = settleBets(bets, 17);
    // 17 is black, odd, low, 2nd 12, column 2
    const expectedReturn =
      10 * 36 + // straight-17
      10 * 18 + // split-17-20
      5 * 12 + // street-16-18
      5 * 9 + // corner-14-15-17-18
      5 * 6 + // sixline-16-21
      10 * 3 + // dozen-2
      10 * 3 + // column-2
      10 * 2 + // black
      10 * 2 + // odd
      10 * 2; // low
    expect(res.totalStaked).toBe(95);
    expect(res.totalReturn).toBe(expectedReturn);
    expect(res.net).toBe(expectedReturn - 95);
    expect(res.winningSpotIds).not.toContain('red');
    expect(res.winningSpotIds).toContain('straight-17');
  });

  it('ignores zero or missing stakes', () => {
    const res = settleBets({ 'straight-5': 0, red: 10 }, 1);
    expect(res.totalStaked).toBe(10);
    expect(res.totalReturn).toBe(20);
    expect(res.winningSpotIds).toEqual(['red']);
  });

  it('preserves exact 36/37 theoretical RTP for every single spot', () => {
    const stake = 1;
    for (const spot of BET_SPOTS) {
      let totalReturn = 0;
      for (let n = 0; n <= 36; n++) {
        totalReturn += settleBets({ [spot.id]: stake }, n).totalReturn;
      }
      expect(totalReturn).toBe(36 * stake);
    }
  });
});

describe('drawPocket', () => {
  it('maps rng [0, 1) uniformly to 0..36 and clamps edge values', () => {
    expect(drawPocket(() => 0)).toBe(0);
    expect(drawPocket(() => 0.999999)).toBe(36);
    expect(drawPocket(() => 1)).toBe(36);
    expect(drawPocket(() => -0.1)).toBe(0);
    expect(drawPocket(() => 17 / 37 + 1e-6)).toBe(17);
  });
});

describe('computeHotCold', () => {
  it('returns empty hot and 4 ascending cold numbers when history is empty', () => {
    const { hot, cold } = computeHotCold([]);
    expect(hot).toEqual([]);
    expect(cold).toEqual([
      { number: 0, count: 0 },
      { number: 1, count: 0 },
      { number: 2, count: 0 },
      { number: 3, count: 0 },
    ]);
  });

  it('keeps hot and cold disjoint, excludes zero counts from hot, and breaks ties ascending', () => {
    const history = [17, 17, 17, 5, 5, 2, 0];
    const { hot, cold } = computeHotCold(history, 4);
    expect(hot).toEqual([
      { number: 17, count: 3 },
      { number: 5, count: 2 },
      { number: 0, count: 1 },
      { number: 2, count: 1 },
    ]);
    expect(cold).toEqual([
      { number: 1, count: 0 },
      { number: 3, count: 0 },
      { number: 4, count: 0 },
      { number: 6, count: 0 },
    ]);
    const hotNums = new Set(hot.map((h) => h.number));
    for (const c of cold) {
      expect(hotNums.has(c.number)).toBe(false);
    }
  });

  it('returns fewer than count hot numbers early in a session', () => {
    const { hot, cold } = computeHotCold([22, 22], 4);
    expect(hot).toEqual([{ number: 22, count: 2 }]);
    expect(cold).toHaveLength(4);
    expect(cold.map((c) => c.number)).toEqual([0, 1, 2, 3]);
  });
});
