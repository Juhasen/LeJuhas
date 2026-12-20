import './roulette.css';
import { useEffect, useRef, useState } from 'react';
import { Link, useOutletContext } from 'react-router';
import { formatBalance } from '../../lib/formatBalance.ts';
import { createRandomSeed, createRng } from '../../lib/rng.ts';
import type { AppShellContext } from '../../shell/shellContext.ts';
import { useWallet } from '../../wallet/walletStore.ts';
import {
  CHIP_VALUES,
  DEFAULT_CHIP,
  HISTORY_LIMIT,
  TABLE_LIMIT,
  canRebet,
  clearBets,
  placeChip,
  rebet,
  toBets,
  totalPlaced,
  undoLast,
  type Board,
} from './bets.ts';
import { BettingTable } from './BettingTable.tsx';
import {
  computeHotCold,
  drawPocket,
  pocketColor,
  settleBets,
  type Bets,
  type Settlement,
} from './math.ts';
import { RouletteWheel } from './RouletteWheel.tsx';
import {
  computeBallTargetRotation,
  computeTargetRotation,
} from './wheelGeometry.ts';

type RoundPhase = 'betting' | 'spinning' | 'result';

function defaultCreateRoundRng(): () => number {
  return createRng(createRandomSeed());
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function colorWord(n: number): string {
  const c = pocketColor(n);
  return c.charAt(0).toUpperCase() + c.slice(1);
}

function hitsLabel(count: number): string {
  return count === 1 ? '1 hit' : `${count} hits`;
}

export interface RouletteProps {
  createRoundRng?: () => () => number;
  spinDurationMs?: number;
  onOpenSettings?: () => void;
}

export function Roulette({
  createRoundRng = defaultCreateRoundRng,
  spinDurationMs = 3600,
  onOpenSettings,
}: RouletteProps) {
  const outletContext = useOutletContext<AppShellContext | null>();
  const openSettings = onOpenSettings ?? outletContext?.openSettings;

  const balance = useWallet((s) => s.balance);
  const currency = useWallet((s) => s.currency);

  const [reducedMotion] = useState(prefersReducedMotion);
  const effectiveSpinMs =
    reducedMotion || spinDurationMs <= 0 ? null : spinDurationMs;

  const [phase, setPhase] = useState<RoundPhase>('betting');
  const [chip, setChip] = useState<number>(DEFAULT_CHIP);
  const [board, setBoard] = useState<Board>([]);
  const [lastBets, setLastBets] = useState<Bets>({});
  const [wheelRotation, setWheelRotation] = useState(0);
  const [ballRotation, setBallRotation] = useState(0);
  const [winningNumber, setWinningNumber] = useState<number | null>(null);
  const [winningSpotIds, setWinningSpotIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [history, setHistory] = useState<readonly number[]>([]);
  const [announcement, setAnnouncement] = useState(
    'Place your bets on the table, then spin the wheel.',
  );

  const boardRef = useRef<Board>([]);
  const lastBetsRef = useRef<Bets>({});
  const wheelRotationRef = useRef(0);
  const ballRotationRef = useRef(0);
  const pendingReturnRef = useRef(0);
  const spinTimeoutRef = useRef<number | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (spinTimeoutRef.current !== null) {
        window.clearTimeout(spinTimeoutRef.current);
        spinTimeoutRef.current = null;
      }
      if (pendingReturnRef.current > 0) {
        useWallet.getState().credit(pendingReturnRef.current);
        pendingReturnRef.current = 0;
      }
    };
  }, []);

  function updateBoard(next: Board) {
    boardRef.current = next;
    setBoard(next);
  }

  function clearResultHighlight() {
    if (phase === 'result') {
      setWinningNumber(null);
      setWinningSpotIds(new Set());
      setPhase('betting');
    }
  }

  function finalizeRound(settlement: Settlement, placedBets: Bets) {
    const payout = pendingReturnRef.current;
    pendingReturnRef.current = 0;
    if (payout > 0) {
      useWallet.getState().credit(payout);
    }
    if (!isMountedRef.current) return;

    lastBetsRef.current = placedBets;
    setLastBets(placedBets);
    updateBoard(clearBets());
    setHistory((prev) => [settlement.winningNumber, ...prev]);
    setWinningNumber(settlement.winningNumber);
    setWinningSpotIds(new Set(settlement.winningSpotIds));
    setPhase('result');

    const currencyNow = useWallet.getState().currency;
    const pocketText = `${settlement.winningNumber} ${colorWord(settlement.winningNumber)}`;
    const netSign = settlement.net > 0 ? '+' : '';
    const outcomeText =
      settlement.totalReturn > 0
        ? `Won ${formatBalance(settlement.totalReturn, currencyNow)} (net ${netSign}${formatBalance(settlement.net, currencyNow)}).`
        : `No win (−${formatBalance(settlement.totalStaked, currencyNow)}).`;
    setAnnouncement(`Ball landed on ${pocketText}. ${outcomeText}`);
  }

  function handlePlace(spotId: string) {
    if (phase === 'spinning') return;

    const currentTotal = totalPlaced(boardRef.current);
    const next = placeChip(
      boardRef.current,
      spotId,
      chip,
      balance,
      TABLE_LIMIT,
    );
    if (next === boardRef.current) {
      if (currentTotal + chip > TABLE_LIMIT) {
        setAnnouncement(
          `Bet exceeds table limit of ${formatBalance(TABLE_LIMIT, useWallet.getState().currency)}.`,
        );
      } else if (currentTotal + chip > balance) {
        setAnnouncement('Insufficient balance for that chip.');
      }
      return;
    }
    clearResultHighlight();
    updateBoard(next);
  }

  function handleUndo() {
    if (phase === 'spinning') return;
    clearResultHighlight();
    updateBoard(undoLast(boardRef.current));
  }

  function handleClear() {
    if (phase === 'spinning') return;
    clearResultHighlight();
    updateBoard(clearBets());
  }

  function handleRebet() {
    if (phase === 'spinning') return;
    clearResultHighlight();
    const next = rebet(lastBetsRef.current, balance, TABLE_LIMIT);
    if (next.length > 0) updateBoard(next);
  }

  function handleSpin() {
    if (phase === 'spinning') return;
    const placedBets = toBets(boardRef.current);
    const total = totalPlaced(boardRef.current);
    if (total <= 0) return;

    const withdrawResult = useWallet.getState().withdraw(total);
    if (withdrawResult !== 'ok') {
      setAnnouncement('Insufficient balance to start this round.');
      return;
    }

    const drawn = drawPocket(createRoundRng());
    const settlement = settleBets(placedBets, drawn);
    pendingReturnRef.current = settlement.totalReturn;

    const nextWheel = computeTargetRotation(wheelRotationRef.current, drawn);
    const nextBall = computeBallTargetRotation(ballRotationRef.current);
    wheelRotationRef.current = nextWheel;
    ballRotationRef.current = nextBall;
    setWheelRotation(nextWheel);
    setBallRotation(nextBall);

    if (effectiveSpinMs === null) {
      finalizeRound(settlement, placedBets);
      return;
    }

    setWinningNumber(null);
    setWinningSpotIds(new Set());
    setPhase('spinning');
    setAnnouncement('Wheel spinning…');

    spinTimeoutRef.current = window.setTimeout(() => {
      spinTimeoutRef.current = null;
      finalizeRound(settlement, placedBets);
    }, effectiveSpinMs);
  }

  const isSpinning = phase === 'spinning';
  const currentStake = totalPlaced(board);
  const bets = toBets(board);
  const recentHistory = history.slice(0, HISTORY_LIMIT);
  const showLowBalance = !isSpinning && balance < CHIP_VALUES[0];
  const stats = history.length > 0 ? computeHotCold(history, 4) : null;

  return (
    <section className="roulette">
      <div className="roulette__header">
        <Link to="/">Back to Lobby</Link>
        <h1>European Roulette</h1>
      </div>

      <div className="roulette__stage">
        <RouletteWheel
          wheelRotation={wheelRotation}
          ballRotation={ballRotation}
          isSpinning={isSpinning}
          spinMs={effectiveSpinMs}
          winningNumber={winningNumber}
        />

        <div className="roulette__hud">
          <p className="roulette__status" role="status" aria-live="polite">
            {announcement}
          </p>

          <div className="roulette__history">
            <h2 className="roulette__subheading">Last 20</h2>
            {recentHistory.length === 0 ? (
              <p className="roulette__muted">No rounds yet.</p>
            ) : (
              <ol
                className="roulette__history-list"
                aria-label="Recent numbers"
              >
                {recentHistory.map((num, i) => {
                  const color = pocketColor(num);
                  return (
                    <li
                      key={`${i}-${num}`}
                      className={`roulette__badge roulette__badge--${color}`}
                      aria-label={`${num} ${colorWord(num)}`}
                    >
                      {num}
                    </li>
                  );
                })}
              </ol>
            )}
          </div>

          {stats && (
            <div className="roulette__stats">
              <div>
                <h2 className="roulette__subheading">Hot numbers</h2>
                <ul className="roulette__stat-list" aria-label="Hot numbers">
                  {stats.hot.map((entry) => {
                    const color = pocketColor(entry.number);
                    return (
                      <li
                        key={entry.number}
                        className="roulette__stat-item"
                        aria-label={`${entry.number} ${colorWord(entry.number)}, ${hitsLabel(entry.count)}`}
                      >
                        <span
                          className={`roulette__badge roulette__badge--${color}`}
                        >
                          {entry.number}
                        </span>
                        <span>×{entry.count}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
              <div>
                <h2 className="roulette__subheading">Cold numbers</h2>
                <ul className="roulette__stat-list" aria-label="Cold numbers">
                  {stats.cold.map((entry) => {
                    const color = pocketColor(entry.number);
                    return (
                      <li
                        key={entry.number}
                        className="roulette__stat-item"
                        aria-label={`${entry.number} ${colorWord(entry.number)}, ${hitsLabel(entry.count)}`}
                      >
                        <span
                          className={`roulette__badge roulette__badge--${color}`}
                        >
                          {entry.number}
                        </span>
                        <span>×{entry.count}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="roulette__controls">
        <fieldset className="roulette__chips">
          <legend>Chip value</legend>
          {CHIP_VALUES.map((value) => (
            <label
              key={value}
              className={`roulette__chip${chip === value ? ' roulette__chip--selected' : ''}`}
            >
              <input
                type="radio"
                name="roulette-chip"
                value={value}
                checked={chip === value}
                disabled={isSpinning}
                onChange={() => setChip(value)}
              />
              <span>{value}</span>
            </label>
          ))}
        </fieldset>

        <div className="roulette__actions">
          <span className="roulette__stake">
            Total bet: {formatBalance(currentStake, currency)}
          </span>
          <button
            type="button"
            className="roulette__btn"
            disabled={isSpinning || board.length === 0}
            onClick={handleUndo}
          >
            Undo
          </button>
          <button
            type="button"
            className="roulette__btn"
            disabled={isSpinning || board.length === 0}
            onClick={handleClear}
          >
            Clear
          </button>
          <button
            type="button"
            className="roulette__btn"
            disabled={isSpinning || !canRebet(lastBets, balance, TABLE_LIMIT)}
            onClick={handleRebet}
          >
            Rebet
          </button>
          <button
            type="button"
            className="roulette__btn roulette__btn--primary"
            disabled={isSpinning || currentStake === 0}
            onClick={handleSpin}
          >
            Spin wheel
          </button>
          {showLowBalance && (
            <button
              type="button"
              className="roulette__btn"
              aria-haspopup="dialog"
              onClick={() => openSettings?.()}
            >
              Add money
            </button>
          )}
        </div>
      </div>

      <BettingTable
        bets={bets}
        winningSpotIds={winningSpotIds}
        disabled={isSpinning}
        onPlace={handlePlace}
      />

      <p className="roulette__limit-note">
        Table limit: {formatBalance(TABLE_LIMIT, currency)} per round · Single
        zero · 36/37 RTP
      </p>
    </section>
  );
}
