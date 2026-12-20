import { describe, expect, it } from 'vitest';
import { evaluate, formatTotal } from './hand.ts';
import type { Card, Rank } from './shoe.ts';

const h = (...ranks: Rank[]): Card[] =>
  ranks.map((rank) => ({ rank, suit: 'S' }));

describe('hand evaluation', () => {
  it('hard total', () => {
    expect(evaluate(h('10', '6'))).toMatchObject({ total: 16, soft: false });
    expect(formatTotal(h('10', '6'))).toBe('16');
  });
  it('soft total shows hard / total', () => {
    expect(evaluate(h('A', '6'))).toMatchObject({
      hard: 7,
      total: 17,
      soft: true,
    });
    expect(formatTotal(h('A', '6'))).toBe('7 / 17');
  });
  it('two aces are 2 / 12', () => {
    expect(formatTotal(h('A', 'A'))).toBe('2 / 12');
  });
  it('soft hand turns hard after a hit', () => {
    expect(evaluate(h('A', '6', '10'))).toMatchObject({
      total: 17,
      soft: false,
    });
    expect(formatTotal(h('A', '6', '10'))).toBe('17');
  });
  it('busts at 22', () => {
    expect(evaluate(h('10', '6', '6')).bust).toBe(true);
    expect(evaluate(h('10', '6', '5')).bust).toBe(false);
  });
  it('21 shows just 21', () => {
    expect(formatTotal(h('A', 'K'))).toBe('21');
    expect(formatTotal(h('A', '5', '5'))).toBe('21');
  });
  it('blackjack only with two cards', () => {
    expect(evaluate(h('A', 'K')).blackjack).toBe(true);
    expect(evaluate(h('7', '7', '7')).blackjack).toBe(false);
  });
});
