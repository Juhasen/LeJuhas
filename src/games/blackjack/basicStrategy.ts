import { legalActions, type State } from './game.ts';
import { cardValue, evaluate } from './hand.ts';

type Move = 'hit' | 'stand' | 'double' | 'split';
type Legal = ReturnType<typeof legalActions>;

const inRange = (n: number, lo: number, hi: number) => n >= lo && n <= hi;

/** Basic strategy: 6 decks, dealer stands soft 17, DAS, one split, no surrender. */
export function basicStrategy(state: State, legal: Legal): Move {
  const hand = state.hands[state.active];
  // Ace counts as 11 for the upcard.
  const up = state.dealer[0].rank === 'A' ? 11 : cardValue(state.dealer[0]);
  const { hard, total, soft } = evaluate(hand.cards);

  if (legal.split) {
    const pair = cardValue(hand.cards[0]);
    const splits =
      pair === 1 ||
      pair === 8 ||
      (pair === 9 && (inRange(up, 2, 6) || up === 8 || up === 9)) ||
      (pair === 7 && inRange(up, 2, 7)) ||
      (pair === 6 && inRange(up, 2, 6)) ||
      (pair === 4 && inRange(up, 5, 6)) ||
      ((pair === 3 || pair === 2) && inRange(up, 2, 7));
    if (splits) return 'split';
  }

  if (soft) {
    // total is 13..21 here; the other card is total - 11.
    const other = total - 11;
    let wantDouble = false;
    let fallback: Move = 'hit';
    if (other <= 3) wantDouble = inRange(up, 5, 6);
    else if (other <= 5) wantDouble = inRange(up, 4, 6);
    else if (other === 6) wantDouble = inRange(up, 3, 6);
    else if (other === 7) {
      wantDouble = inRange(up, 3, 6);
      fallback = up === 2 || up === 7 || up === 8 ? 'stand' : 'hit';
      if (wantDouble) fallback = 'stand';
    } else return 'stand';
    return wantDouble && legal.double ? 'double' : fallback;
  }

  if (hard <= 8) return 'hit';
  if (hard === 9) return inRange(up, 3, 6) && legal.double ? 'double' : 'hit';
  if (hard === 10) return up <= 9 && legal.double ? 'double' : 'hit';
  if (hard === 11) return up <= 10 && legal.double ? 'double' : 'hit';
  if (hard === 12) return inRange(up, 4, 6) ? 'stand' : 'hit';
  if (hard <= 16) return inRange(up, 2, 6) ? 'stand' : 'hit';
  return 'stand';
}
