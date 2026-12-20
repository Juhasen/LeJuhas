import './blackjack.css';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router';
import { formatBalance } from '../../lib/formatBalance.ts';
import { createRandomSeed } from '../../lib/rng.ts';
import { useWallet } from '../../wallet/walletStore.ts';
import {
  CHIPS,
  MAX_BET,
  MIN_BET,
  canDeal,
  handNet,
  holeCardHidden,
  initialState,
  legalActions,
  reduce,
  roundNet,
  type Action,
  type HandResult,
  type PlayerHand,
  type State,
} from './game.ts';
import { formatTotal } from './hand.ts';
import type { Card } from './shoe.ts';

const SUIT_GLYPH = { S: '♠', H: '♥', D: '♦', C: '♣' } as const;
const SUIT_NAME = {
  S: 'spades',
  H: 'hearts',
  D: 'diamonds',
  C: 'clubs',
} as const;
const RANK_NAME: Record<string, string> = {
  A: 'Ace',
  J: 'Jack',
  Q: 'Queen',
  K: 'King',
};
const RESULT_WORD: Record<HandResult, string> = {
  blackjack: 'Blackjack',
  win: 'Win',
  push: 'Push',
  lose: 'Lose',
  bust: 'Bust',
};
const SHORTCUTS: Record<string, 'hit' | 'stand' | 'double' | 'split'> = {
  h: 'hit',
  s: 'stand',
  d: 'double',
  p: 'split',
};
const NOT_PLAYED = 'Balance changed; that move was not played.';

export interface BlackjackProps {
  createSeed?: () => number;
  createInitialState?: () => State;
}

function CardView({ card, delayMs }: { card: Card | null; delayMs: number }) {
  if (card === null) {
    return (
      <span
        className="bj__card bj__card--down deal-in"
        style={{ animationDelay: `${delayMs}ms` }}
      >
        <span className="visually-hidden">Hidden card</span>
      </span>
    );
  }
  const red = card.suit === 'H' || card.suit === 'D';
  return (
    <span
      className={`bj__card deal-in${red ? ' bj__card--red' : ''}`}
      style={{ animationDelay: `${delayMs}ms` }}
    >
      <span aria-hidden="true">
        {card.rank}
        {SUIT_GLYPH[card.suit]}
      </span>
      <span className="visually-hidden">
        {RANK_NAME[card.rank] ?? card.rank} of {SUIT_NAME[card.suit]}
      </span>
    </span>
  );
}

export function Blackjack({
  createSeed = createRandomSeed,
  createInitialState,
}: BlackjackProps) {
  const balance = useWallet((s) => s.balance);
  const currency = useWallet((s) => s.currency);

  const [state, setState] = useState<State>(
    () => createInitialState?.() ?? initialState(createSeed()),
  );
  const stateRef = useRef(state);
  const tableRef = useRef<HTMLElement>(null);
  const [pendingBet, setPendingBet] = useState(0);
  const [notice, setNotice] = useState('');
  // Keys the card containers so every new round remounts cards and replays deal-in.
  const [round, setRound] = useState(0);

  const money = (n: number) => formatBalance(n, currency);
  const signed = (n: number) => (n > 0 ? `+${money(n)}` : money(n));

  /** All Wallet traffic happens here, never inside a React reducer. */
  function play(action: Action) {
    const prev = stateRef.current;
    const next = reduce(prev, action);
    if (next === prev) return;
    const { withdraw, credit } = useWallet.getState();
    // A new deal resets `staked`, so it is measured from zero.
    const delta = next.staked - (action.type === 'deal' ? 0 : prev.staked);
    if (delta > 0 && withdraw(delta) !== 'ok') {
      setNotice(NOT_PLAYED);
      return;
    }
    if (next.phase === 'settled' && next.returned > 0) credit(next.returned);
    stateRef.current = next;
    if (action.type === 'deal') setRound((r) => r + 1);
    setNotice('');
    setState(next);
  }

  const liveBalance = () => useWallet.getState().balance;

  function handleDeal() {
    const bet = pendingBet;
    play({
      type: 'deal',
      bet,
      balance: liveBalance(),
      reshuffleSeed: createSeed(),
    });
    if (stateRef.current !== state) setPendingBet(0);
  }

  function playMove(move: 'hit' | 'stand' | 'double' | 'split') {
    play(
      move === 'double' || move === 'split'
        ? { type: move, balance: liveBalance() }
        : { type: move },
    );
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target as HTMLElement;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
    const move = SHORTCUTS[event.key.toLowerCase()];
    if (!move) return;
    if (!legalActions(stateRef.current, liveBalance())[move]) return;
    event.preventDefault();
    playMove(move);
  }

  // Chips are staked mid-round and not persisted: warn before leaving.
  const inRound = state.phase === 'insurance' || state.phase === 'player';
  useEffect(() => {
    if (!inRound) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [inRound]);

  // A pressed button may vanish or become disabled; keep shortcuts reachable.
  useEffect(() => {
    if (state.phase === 'betting') return;
    const active = document.activeElement;
    if (
      !active ||
      active === document.body ||
      (active as HTMLButtonElement).disabled
    ) {
      tableRef.current?.focus();
    }
  }, [state]);

  const legal = legalActions(state, balance);
  const betting = state.phase === 'betting' || state.phase === 'settled';
  const maxPending = Math.min(MAX_BET, balance);
  const hidden = holeCardHidden(state);
  const dealt = state.dealer.length > 0;
  const poor = betting && balance < MIN_BET;
  const insuranceCost = Math.floor((state.hands[0]?.bet ?? 0) / 2);
  const insuranceNet = state.insurancePayout - state.insurance;

  let status = 'Place your bet.';
  if (notice) status = notice;
  else if (state.phase === 'insurance') {
    status = 'Dealer shows an ace. Take insurance?';
  } else if (state.phase === 'player') {
    status =
      state.hands.length > 1
        ? `Hand ${state.active + 1}: ${formatTotal(state.hands[state.active].cards)}`
        : `Your total: ${formatTotal(state.hands[0].cards)}`;
  } else if (state.phase === 'settled') {
    status = state.hands
      .map((hand, i) => {
        const net = handNet(hand);
        const word = {
          blackjack: `has blackjack, wins ${money(net)}`,
          win: `wins ${money(net)}`,
          push: 'pushes',
          lose: `loses ${money(-net)}`,
          bust: `busts, loses ${money(-net)}`,
        }[hand.result ?? 'lose'];
        return `Hand ${i + 1} ${word}`;
      })
      .join('. ');
  }

  function renderHand(hand: PlayerHand, index: number) {
    const isActive = state.phase === 'player' && index === state.active;
    const net = handNet(hand);
    return (
      <div
        key={index}
        className={`bj__hand${isActive ? ' bj__hand--active' : ''}`}
        aria-current={isActive || undefined}
      >
        <h2 className="bj__hand-title">
          {state.hands.length > 1 ? `Hand ${index + 1}` : 'Your hand'}
          {isActive && state.hands.length > 1 && ' (active)'}
        </h2>
        <div className="bj__cards">
          {hand.cards.map((card, i) => (
            <CardView key={i} card={card} delayMs={i < 2 ? i * 160 : 0} />
          ))}
        </div>
        <p className="bj__meta">
          Total {formatTotal(hand.cards)} · Bet {money(hand.bet)}
        </p>
        {hand.result && (
          <p className={`bj__banner bj__banner--${hand.result}`}>
            {RESULT_WORD[hand.result]} {signed(net)}
          </p>
        )}
      </div>
    );
  }

  return (
    <section className="bj">
      <div className="bj__header">
        <Link to="/">Back to Lobby</Link>
        <h1>Blackjack</h1>
      </div>

      <section
        ref={tableRef}
        className="bj__table"
        tabIndex={-1}
        aria-label="Blackjack table"
        onKeyDown={handleKeyDown}
      >
        {dealt && (
          <div key={`dealer-${round}`} className="bj__hand">
            <h2 className="bj__hand-title">Dealer</h2>
            <div className="bj__cards">
              {state.dealer.map((card, i) => (
                <CardView
                  key={i}
                  card={hidden && i === 1 ? null : card}
                  delayMs={i < 2 ? (i * 2 + 1) * 80 : 0}
                />
              ))}
            </div>
            <p className="bj__meta">
              Total{' '}
              {formatTotal(hidden ? state.dealer.slice(0, 1) : state.dealer)}
            </p>
          </div>
        )}

        {dealt && (
          <div key={`hands-${round}`} className="bj__hands">
            {state.hands.map(renderHand)}
          </div>
        )}

        <p role="status" className="bj__status">
          {status}
        </p>

        {state.phase === 'insurance' && (
          <div className="bj__actions">
            <button
              type="button"
              className="bj__button"
              disabled={!legal.takeInsurance}
              onClick={() =>
                play({
                  type: 'insurance',
                  take: true,
                  balance: liveBalance(),
                })
              }
            >
              Take insurance ({money(insuranceCost)})
            </button>
            <button
              type="button"
              className="bj__button"
              disabled={!legal.declineInsurance}
              onClick={() =>
                play({
                  type: 'insurance',
                  take: false,
                  balance: liveBalance(),
                })
              }
            >
              No insurance
            </button>
          </div>
        )}

        {state.phase === 'player' && (
          <div className="bj__actions">
            <button
              type="button"
              className="bj__button"
              aria-keyshortcuts="H"
              disabled={!legal.hit}
              onClick={() => playMove('hit')}
            >
              Hit (H)
            </button>
            <button
              type="button"
              className="bj__button"
              aria-keyshortcuts="S"
              disabled={!legal.stand}
              onClick={() => playMove('stand')}
            >
              Stand (S)
            </button>
            <button
              type="button"
              className="bj__button"
              aria-keyshortcuts="D"
              disabled={!legal.double}
              onClick={() => playMove('double')}
            >
              Double (D)
            </button>
            <button
              type="button"
              className="bj__button"
              aria-keyshortcuts="P"
              disabled={!legal.split}
              onClick={() => playMove('split')}
            >
              Split (P)
            </button>
          </div>
        )}

        {state.phase === 'settled' && (
          <div className="bj__summary">
            {state.insurance > 0 && <p>Insurance {signed(insuranceNet)}</p>}
            <p>Round net {signed(roundNet(state))}</p>
          </div>
        )}

        {betting && (
          <div className="bj__bet">
            <p className="bj__meta">
              Bet <strong>{money(pendingBet)}</strong>
            </p>
            <div className="bj__chips">
              {CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  className="bj__chip"
                  disabled={pendingBet + chip > maxPending}
                  onClick={() => setPendingBet((b) => b + chip)}
                >
                  {chip}
                </button>
              ))}
            </div>
            <div className="bj__actions">
              <button
                type="button"
                className="bj__button"
                disabled={pendingBet === 0}
                onClick={() => setPendingBet(0)}
              >
                Clear
              </button>
              <button
                type="button"
                className="bj__button"
                disabled={state.initialBet === 0 || state.initialBet > balance}
                onClick={() => setPendingBet(state.initialBet)}
              >
                Rebet
              </button>
              <button
                type="button"
                className="bj__button"
                disabled={
                  state.initialBet === 0 || 2 * state.initialBet > maxPending
                }
                onClick={() => setPendingBet(2 * state.initialBet)}
              >
                Rebet x2
              </button>
              <button
                type="button"
                className="bj__button bj__deal"
                disabled={!canDeal(state, pendingBet, balance)}
                onClick={handleDeal}
              >
                Deal
              </button>
            </div>
            <p className="bj__note">
              Blackjack pays 3:2 (rounded down on odd Bets).
            </p>
          </div>
        )}
      </section>

      <p role="status" className="bj__hint">
        {poor ? 'Not enough balance to play. Add funds in Settings.' : ''}
      </p>
    </section>
  );
}
