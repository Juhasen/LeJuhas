import type { Card } from './shoe.ts';

export function cardValue(card: Card): number {
  if (card.rank === 'A') return 1;
  if (card.rank === 'J' || card.rank === 'Q' || card.rank === 'K') return 10;
  return Number(card.rank);
}

export interface Evaluation {
  hard: number;
  total: number;
  soft: boolean;
  bust: boolean;
  blackjack: boolean;
}

export function evaluate(cards: readonly Card[]): Evaluation {
  const hard = cards.reduce((sum, c) => sum + cardValue(c), 0);
  const soft = cards.some((c) => c.rank === 'A') && hard + 10 <= 21;
  const total = soft ? hard + 10 : hard;
  return {
    hard,
    total,
    soft,
    bust: hard > 21,
    blackjack: cards.length === 2 && total === 21,
  };
}

export function formatTotal(cards: readonly Card[]): string {
  const { hard, total, soft } = evaluate(cards);
  return soft && total !== 21 ? `${hard} / ${total}` : String(total);
}
