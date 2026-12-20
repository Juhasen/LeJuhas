import { createRng } from '../../lib/rng.ts';
import { cardValue, evaluate } from './hand.ts';
import { createShoe, needsReshuffle, type Card } from './shoe.ts';

export const CHIPS = [1, 5, 10, 25, 50, 100] as const;
export const MIN_BET = 1;
export const MAX_BET = 10_000;

export type Phase = 'betting' | 'insurance' | 'player' | 'settled';
export type HandResult = 'blackjack' | 'win' | 'lose' | 'push' | 'bust';

export interface PlayerHand {
  cards: Card[];
  bet: number;
  doubled: boolean;
  fromSplit: boolean;
  done: boolean;
  result: HandResult | null;
  payout: number;
}

export interface State {
  phase: Phase;
  /** Shared between states, never copied; only `dealt` moves. */
  shoe: Card[];
  dealt: number;
  dealer: Card[];
  hands: PlayerHand[];
  active: number;
  insurance: number;
  insurancePayout: number;
  initialBet: number;
  staked: number;
  returned: number;
}

export type Action =
  | { type: 'deal'; bet: number; balance: number; reshuffleSeed: number }
  | { type: 'insurance'; take: boolean; balance: number }
  | { type: 'hit' }
  | { type: 'stand' }
  | { type: 'double'; balance: number }
  | { type: 'split'; balance: number };

export function initialState(
  seed: number,
  opts: { shoe?: Card[]; initialBet?: number } = {},
): State {
  return {
    phase: 'betting',
    shoe: opts.shoe ?? createShoe(createRng(seed)),
    dealt: 0,
    dealer: [],
    hands: [],
    active: 0,
    insurance: 0,
    insurancePayout: 0,
    initialBet: opts.initialBet ?? 0,
    staked: 0,
    returned: 0,
  };
}

export function canDeal(state: State, bet: number, balance: number): boolean {
  return (
    (state.phase === 'betting' || state.phase === 'settled') &&
    Number.isInteger(bet) &&
    bet >= MIN_BET &&
    bet <= Math.min(MAX_BET, balance)
  );
}

const insuranceCost = (state: State) => Math.floor(state.hands[0].bet / 2);

function activeHand(state: State): PlayerHand | null {
  if (state.phase !== 'player') return null;
  const hand = state.hands[state.active];
  return hand && !hand.done ? hand : null;
}

export function legalActions(state: State, balance: number) {
  const hand = activeHand(state);
  const cost = state.phase === 'insurance' ? insuranceCost(state) : 0;
  const pair =
    hand !== null &&
    state.hands.length === 1 &&
    hand.cards.length === 2 &&
    cardValue(hand.cards[0]) === cardValue(hand.cards[1]);
  return {
    hit: hand !== null,
    stand: hand !== null,
    double: hand !== null && hand.cards.length === 2 && balance >= hand.bet,
    split: pair && balance >= hand.bet,
    takeInsurance: cost > 0 && cost <= balance,
    declineInsurance: state.phase === 'insurance',
  };
}

export function dealerUpcard(state: State): Card | null {
  return state.dealer[0] ?? null;
}

export function holeCardHidden(state: State): boolean {
  return state.phase === 'insurance' || state.phase === 'player';
}

export function handNet(hand: PlayerHand): number {
  return hand.payout - hand.bet;
}

export function roundNet(state: State): number {
  return state.returned - state.staked;
}

function draw(s: State): Card {
  return s.shoe[s.dealt++];
}

function clone(state: State): State {
  return {
    ...state,
    dealer: [...state.dealer],
    hands: state.hands.map((h) => ({ ...h, cards: [...h.cards] })),
  };
}

function settle(s: State): void {
  const dealer = evaluate(s.dealer);
  let returned = s.insurancePayout;
  for (const hand of s.hands) {
    const e = evaluate(hand.cards);
    const playerBJ = !hand.fromSplit && e.blackjack;
    if (e.bust) {
      hand.result = 'bust';
      hand.payout = 0;
    } else if (dealer.blackjack) {
      hand.result = playerBJ ? 'push' : 'lose';
      hand.payout = playerBJ ? hand.bet : 0;
    } else if (playerBJ) {
      hand.result = 'blackjack';
      hand.payout = hand.bet + Math.floor((hand.bet * 3) / 2);
    } else if (dealer.bust || e.total > dealer.total) {
      hand.result = 'win';
      hand.payout = 2 * hand.bet;
    } else if (e.total === dealer.total) {
      hand.result = 'push';
      hand.payout = hand.bet;
    } else {
      hand.result = 'lose';
      hand.payout = 0;
    }
    returned += hand.payout;
  }
  s.returned = returned;
  s.phase = 'settled';
}

/** Dealer reveals and draws (unless every hand busted), then all hands settle. */
function finishRound(s: State): void {
  if (!s.hands.every((h) => evaluate(h.cards).bust)) {
    while (evaluate(s.dealer).total < 17) s.dealer.push(draw(s));
  }
  settle(s);
}

/** Move to the next undone hand, or finish the round when none is left. */
function advance(s: State): void {
  const next = s.hands.findIndex((h) => !h.done);
  if (next === -1) finishRound(s);
  else s.active = next;
}

/** After the dealer peek found no blackjack: player blackjack pays, else play. */
function afterPeek(s: State): void {
  if (evaluate(s.hands[0].cards).blackjack) settle(s);
  else s.phase = 'player';
}

function markDone(hand: PlayerHand): void {
  const e = evaluate(hand.cards);
  if (e.bust || e.total === 21) hand.done = true;
}

export function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'deal': {
      if (!canDeal(state, action.bet, action.balance)) return state;
      const s = clone(state);
      if (needsReshuffle(s.dealt)) {
        s.shoe = createShoe(createRng(action.reshuffleSeed));
        s.dealt = 0;
      }
      const p1 = draw(s);
      const d1 = draw(s);
      const p2 = draw(s);
      const d2 = draw(s);
      s.dealer = [d1, d2];
      s.hands = [
        {
          cards: [p1, p2],
          bet: action.bet,
          doubled: false,
          fromSplit: false,
          done: false,
          result: null,
          payout: 0,
        },
      ];
      s.active = 0;
      s.insurance = 0;
      s.insurancePayout = 0;
      s.initialBet = action.bet;
      s.staked = action.bet;
      s.returned = 0;
      if (d1.rank === 'A') {
        s.phase = 'insurance';
      } else if (cardValue(d1) === 10 && evaluate(s.dealer).blackjack) {
        settle(s);
      } else {
        afterPeek(s);
      }
      return s;
    }
    case 'insurance': {
      const legal = legalActions(state, action.balance);
      if (action.take ? !legal.takeInsurance : !legal.declineInsurance) {
        return state;
      }
      const s = clone(state);
      if (action.take) {
        s.insurance = insuranceCost(s);
        s.staked += s.insurance;
      }
      if (evaluate(s.dealer).blackjack) {
        s.insurancePayout = 3 * s.insurance;
        settle(s);
      } else {
        s.insurancePayout = 0;
        afterPeek(s);
      }
      return s;
    }
    case 'hit': {
      if (!activeHand(state)) return state;
      const s = clone(state);
      const hand = s.hands[s.active];
      hand.cards.push(draw(s));
      markDone(hand);
      if (hand.done) advance(s);
      return s;
    }
    case 'stand': {
      if (!activeHand(state)) return state;
      const s = clone(state);
      s.hands[s.active].done = true;
      advance(s);
      return s;
    }
    case 'double': {
      if (!legalActions(state, action.balance).double) return state;
      const s = clone(state);
      const hand = s.hands[s.active];
      s.staked += hand.bet;
      hand.bet *= 2;
      hand.doubled = true;
      hand.cards.push(draw(s));
      hand.done = true;
      advance(s);
      return s;
    }
    case 'split': {
      if (!legalActions(state, action.balance).split) return state;
      const s = clone(state);
      const first = s.hands[0];
      const aces = first.cards[0].rank === 'A';
      const [a, b] = first.cards;
      s.staked += first.bet;
      s.hands = [a, b].map((card) => {
        const hand: PlayerHand = {
          ...first,
          cards: [card, draw(s)],
          fromSplit: true,
        };
        markDone(hand);
        if (aces) hand.done = true;
        return hand;
      });
      advance(s);
      return s;
    }
  }
}
