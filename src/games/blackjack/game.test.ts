import { describe, expect, it } from 'vitest';
import {
  canDeal,
  handNet,
  initialState,
  legalActions,
  reduce,
  roundNet,
  type Action,
  type State,
} from './game.ts';
import type { Card, Rank } from './shoe.ts';

const BAL = 1000;

/** Stack a Shoe in draw order: player, dealer, player, dealer(hole), then draws. */
function shoe(...ranks: Rank[]): Card[] {
  return ranks.map((rank) => ({ rank, suit: 'S' }));
}

function run(state: State, ...actions: Action[]): State {
  return actions.reduce(reduce, state);
}

function deal(ranks: Rank[], bet = 10, balance = BAL): State {
  return reduce(initialState(1, { shoe: shoe(...ranks) }), {
    type: 'deal',
    bet,
    balance,
    reshuffleSeed: 9,
  });
}

const hit: Action = { type: 'hit' };
const stand: Action = { type: 'stand' };
const dbl: Action = { type: 'double', balance: BAL };
const split: Action = { type: 'split', balance: BAL };
const noIns: Action = { type: 'insurance', take: false, balance: BAL };
const takeIns: Action = { type: 'insurance', take: true, balance: BAL };

describe('blackjack and peek', () => {
  it('player blackjack alone pays 3:2', () => {
    const s = deal(['A', '9', 'K', '7']);
    expect(s.phase).toBe('settled');
    expect(s.hands[0].result).toBe('blackjack');
    expect([s.staked, s.returned]).toEqual([10, 25]);
  });

  it('odd bet rounds the bonus down', () => {
    expect(deal(['A', '9', 'K', '7'], 5).returned).toBe(12);
  });

  it('player blackjack vs dealer ten-up blackjack is a push', () => {
    const s = deal(['A', 'K', 'K', 'A']);
    expect(s.hands[0].result).toBe('push');
    expect(s.returned).toBe(10);
  });

  it('dealer blackjack beats a normal hand after the peek', () => {
    const s = deal(['10', 'K', '9', 'A']);
    expect(s.phase).toBe('settled');
    expect(s.hands[0].result).toBe('lose');
    expect(roundNet(s)).toBe(-10);
  });
});

describe('dealer play', () => {
  it('stands on soft 17', () => {
    const s = run(deal(['10', '6', '8', 'A']), stand);
    expect(s.dealer).toHaveLength(2);
    expect(s.hands[0].result).toBe('win');
  });

  it('draws on hard 16', () => {
    const s = run(deal(['10', '10', '8', '6', '5']), stand);
    expect(s.dealer).toHaveLength(3);
    expect(s.hands[0].result).toBe('lose');
  });

  it('does not draw when every hand busts', () => {
    const s = run(deal(['10', '10', '6', '6', 'K']), hit);
    expect(s.hands[0].result).toBe('bust');
    expect(s.dealer).toHaveLength(2);
    expect(s.returned).toBe(0);
  });
});

describe('hit, 21 and bust', () => {
  it('21 by hit ends the hand automatically', () => {
    const s = run(deal(['5', '10', '6', '7', '10']), hit);
    expect(s.phase).toBe('settled');
    expect(s.hands[0].done).toBe(true);
    expect(legalActions(s, BAL).hit).toBe(false);
  });
});

describe('double', () => {
  it('stakes extra, draws one card, pays 2x on a win', () => {
    const s = run(deal(['5', '10', '6', '7', '10']), dbl);
    expect(s.hands[0].cards).toHaveLength(3);
    expect(s.hands[0].bet).toBe(20);
    expect(s.staked).toBe(20);
    expect(s.returned).toBe(40);
    expect(roundNet(s)).toBe(20);
  });

  it('is illegal with 3 cards or a short balance', () => {
    const s = deal(['2', '10', '3', '7', '2', '2']);
    expect(legalActions(s, 9).double).toBe(false);
    expect(legalActions(s, 10).double).toBe(true);
    const s3 = run(s, hit);
    expect(legalActions(s3, BAL).double).toBe(false);
    expect(reduce(s3, dbl)).toBe(s3);
  });
});

describe('split', () => {
  it('settles two hands separately', () => {
    // 8,8 vs dealer 10,7; hand1 8+K=18 wins, hand2 8+2=10 stands loses
    const s = run(deal(['8', '10', '8', '7', 'K', '2']), split, stand, stand);
    expect(s.staked).toBe(20);
    expect(s.hands.map((h) => h.result)).toEqual(['win', 'lose']);
    expect(s.returned).toBe(20);
  });

  it('21 after split pays 1:1', () => {
    const s = run(deal(['K', '10', 'K', '7', 'A', '5']), split, stand);
    expect(s.hands[0].result).toBe('win');
    expect(s.hands[0].payout).toBe(20);
  });

  it('10 + A on a split hand is done at once and the other hand is active', () => {
    const s = deal(['K', '10', 'K', '7', 'A', '2']);
    const after = reduce(s, split);
    expect(after.hands[0].done).toBe(true);
    expect(after.active).toBe(1);
  });

  it('split aces get one card each and cannot hit', () => {
    const s = run(deal(['A', '10', 'A', '7', '5', '4']), split);
    expect(s.phase).toBe('settled');
    expect(s.hands.map((h) => h.cards.length)).toEqual([2, 2]);
  });

  it('cannot resplit', () => {
    const s = run(deal(['8', '10', '8', '7', '8', '2']), split);
    expect(legalActions(s, BAL).split).toBe(false);
  });

  it('is illegal when the balance is short; K + Q may split', () => {
    const s = deal(['K', '10', 'Q', '7', '2', '3']);
    expect(legalActions(s, 9).split).toBe(false);
    expect(legalActions(s, 10).split).toBe(true);
  });
});

describe('insurance', () => {
  it('is offered with an ace up; dealer blackjack returns 3x cost', () => {
    const s = deal(['10', 'A', '9', 'K']);
    expect(s.phase).toBe('insurance');
    const t = reduce(s, takeIns);
    expect(t.phase).toBe('settled');
    expect(t.insurancePayout).toBe(15);
    expect(t.staked).toBe(15);
    expect(roundNet(t)).toBe(0);
  });

  it('is lost without dealer blackjack and play continues', () => {
    const t = reduce(deal(['10', 'A', '9', '6']), takeIns);
    expect(t.phase).toBe('player');
    expect(t.staked).toBe(15);
    expect(t.insurancePayout).toBe(0);
    const end = reduce(t, stand);
    expect(roundNet(end)).toBe(-5 + (end.hands[0].payout - 10));
  });

  it('cost floor(bet/2), unavailable for bet 1 or short balance', () => {
    expect(
      legalActions(deal(['10', 'A', '9', '6'], 1), BAL).takeInsurance,
    ).toBe(false);
    const s = deal(['10', 'A', '9', '6']);
    expect(legalActions(s, 4).takeInsurance).toBe(false);
    expect(legalActions(s, 5).takeInsurance).toBe(true);
    expect(reduce(s, { type: 'insurance', take: true, balance: 4 })).toBe(s);
  });

  it('declining always works, keeps staked, continues play', () => {
    const t = reduce(deal(['10', 'A', '9', '6']), noIns);
    expect(t.phase).toBe('player');
    expect(t.staked).toBe(10);
  });

  it('declined with dealer blackjack settles the hand', () => {
    const t = reduce(deal(['10', 'A', '9', 'K']), noIns);
    expect(t.phase).toBe('settled');
    expect(roundNet(t)).toBe(-10);
  });

  it('player blackjack after declined insurance pays', () => {
    const t = reduce(deal(['A', 'A', 'K', '6']), noIns);
    expect(t.hands[0].result).toBe('blackjack');
    expect(handNet(t.hands[0])).toBe(15);
  });
});

describe('reshuffle', () => {
  it('installs a new Shoe at the cut card and resets dealt', () => {
    const base = initialState(1);
    const s = reduce(
      { ...base, dealt: 234 },
      { type: 'deal', bet: 10, balance: BAL, reshuffleSeed: 77 },
    );
    expect(s.shoe).not.toBe(base.shoe);
    expect(s.dealt).toBeLessThan(20);
  });

  it('does not reshuffle below the cut card', () => {
    const base = initialState(1);
    const s = reduce(
      { ...base, dealt: 233 },
      { type: 'deal', bet: 10, balance: BAL, reshuffleSeed: 77 },
    );
    expect(s.shoe).toBe(base.shoe);
  });
});

describe('legality', () => {
  it('canDeal checks phase, bounds and balance', () => {
    const s = initialState(1);
    expect(canDeal(s, 10, 100)).toBe(true);
    expect(canDeal(s, 0, 100)).toBe(false);
    expect(canDeal(s, 101, 100)).toBe(false);
    expect(canDeal(s, 10_001, 1e9)).toBe(false);
    expect(canDeal(deal(['10', '9', '8', '7']), 10, 100)).toBe(false);
  });

  it('illegal actions return the same state', () => {
    const s = initialState(1);
    expect(reduce(s, hit)).toBe(s);
    expect(
      reduce(s, { type: 'deal', bet: 50, balance: 40, reshuffleSeed: 1 }),
    ).toBe(s);
  });

  it('legalActions per phase', () => {
    const p = deal(['10', '9', '6', '7']);
    expect(legalActions(p, BAL)).toMatchObject({
      hit: true,
      stand: true,
      double: true,
      split: false,
      takeInsurance: false,
      declineInsurance: false,
    });
    expect(legalActions(initialState(1), BAL).hit).toBe(false);
  });

  it('settled round can deal again', () => {
    const s = deal(['A', '9', 'K', '7']);
    expect(canDeal(s, 10, BAL)).toBe(true);
  });
});
