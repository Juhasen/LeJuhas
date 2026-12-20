import { describe, expect, it } from 'vitest';
import { createRng } from '../../lib/rng.ts';
import { basicStrategy } from './basicStrategy.ts';
import {
  initialState,
  legalActions,
  reduce,
  roundNet,
  type State,
} from './game.ts';

const ROUNDS = 1_000_000;
const BET = 10;
const BALANCE = 1_000_000;

describe('blackjack RTP', () => {
  it('basic strategy over 1,000,000 rounds returns 98.5%-99.8%', () => {
    const rng = createRng(20240601);
    let state: State = initialState(rng() * 2 ** 32);
    let net = 0;
    for (let i = 0; i < ROUNDS; i++) {
      state = reduce(state, {
        type: 'deal',
        bet: BET,
        balance: BALANCE,
        reshuffleSeed: Math.floor(rng() * 2 ** 32),
      });
      while (state.phase !== 'settled') {
        if (state.phase === 'insurance') {
          state = reduce(state, {
            type: 'insurance',
            take: false,
            balance: BALANCE,
          });
          continue;
        }
        const move = basicStrategy(state, legalActions(state, BALANCE));
        state = reduce(
          state,
          move === 'double' || move === 'split'
            ? { type: move, balance: BALANCE }
            : { type: move },
        );
      }
      net += roundNet(state);
    }
    // House-edge convention: net result per unit of initial Bet.
    const rtp = 1 + net / (ROUNDS * BET);
    console.log(`blackjack RTP over ${ROUNDS} rounds: ${rtp.toFixed(5)}`);
    expect(rtp).toBeGreaterThanOrEqual(0.985);
    expect(rtp).toBeLessThanOrEqual(0.998);
  }, 120_000);
});
