import { useEffect, useRef, useState } from 'react';
import { Link, useOutletContext } from 'react-router';
import { formatBalance } from '../../lib/formatBalance.ts';
import type { AppShellContext } from '../../shell/shellContext.ts';
import { useWallet } from '../../wallet/walletStore.ts';
import {
  canRepeat,
  clearBets,
  placeChip,
  repeatBets,
  toBets,
  totalPlaced,
  undoLast,
  type Board,
} from './bets.ts';
import {
  CHIP_VALUES,
  DEFAULT_CHIP,
  NUMBER_TYPES,
  PAYOUT_ODDS,
  createRandomSeed,
  createRng,
  drawRound,
  isNumberType,
  segmentLabel,
  settleBets,
  sumBets,
  topMultiplierLabel,
  type Bets,
  type NumberType,
  type RoundOutcome,
  type SegmentType,
  type TopMultiplier,
} from './math.ts';
import {
  DEFAULT_DURATIONS_MS,
  REDUCED_MOTION_DURATIONS_MS,
  createRoundMachine,
  type PhaseDurations,
  type RoundPhase,
} from './roundMachine.ts';
import { TopMultiplierReel, Wheel } from './Wheel.tsx';
import { computeTargetRotation } from './wheelGeometry.ts';

const HISTORY_LIMIT = 20;

interface HistoryEntry {
  readonly id: number;
  readonly type: SegmentType;
  readonly multiplier?: number;
}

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

/** Applied Top Multiplier for display: only on a number type that won it. */
function displayedMultiplier(outcome: RoundOutcome): number | undefined {
  const { winningType, topMultiplier } = outcome;
  return isNumberType(winningType) && topMultiplier.type === winningType
    ? topMultiplier.multiplier
    : undefined;
}

function resultLabel(type: SegmentType, multiplier?: number): string {
  return multiplier === undefined
    ? segmentLabel(type)
    : `${segmentLabel(type)} ×${multiplier}`;
}

export interface LuckyWheelProps {
  createRoundRng?: () => () => number;
  durationsMs?: PhaseDurations;
  onOpenSettings?: () => void;
}

export function LuckyWheel({
  createRoundRng = defaultCreateRoundRng,
  durationsMs,
  onOpenSettings,
}: LuckyWheelProps) {
  const outletContext = useOutletContext<AppShellContext | null>();
  const openSettings = onOpenSettings ?? outletContext?.openSettings;

  const balance = useWallet((s) => s.balance);
  const currency = useWallet((s) => s.currency);

  const [reducedMotion] = useState(prefersReducedMotion);
  const [durations] = useState<PhaseDurations>(
    () =>
      durationsMs ??
      (reducedMotion ? REDUCED_MOTION_DURATIONS_MS : DEFAULT_DURATIONS_MS),
  );

  const [chip, setChip] = useState<number>(DEFAULT_CHIP);
  const [board, setBoard] = useState<Board>([]);
  const [lastBets, setLastBets] = useState<Bets>({});
  const [phase, setPhase] = useState<RoundPhase>('betting');
  const [roundNumber, setRoundNumber] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [phaseEndsAt, setPhaseEndsAt] = useState(0);
  const [topMultiplier, setTopMultiplier] = useState<TopMultiplier | null>(
    null,
  );
  const [rotation, setRotation] = useState(0);
  const [winningIndex, setWinningIndex] = useState<number | null>(null);
  const [history, setHistory] = useState<readonly HistoryEntry[]>([]);
  const [announcement, setAnnouncement] = useState('');

  const boardRef = useRef<Board>([]);
  const lastBetsRef = useRef<Bets>({});
  const pendingReturnRef = useRef(0);
  const createRoundRngRef = useRef(createRoundRng);

  useEffect(() => {
    createRoundRngRef.current = createRoundRng;
  }, [createRoundRng]);

  function updateBoard(next: Board) {
    boardRef.current = next;
    setBoard(next);
  }

  useEffect(() => {
    const { withdraw, credit } = useWallet.getState();
    let outcome: RoundOutcome | null = null;
    let accepted: Bets | null = null;
    let rotationDeg = 0;
    let historyId = 0;

    function clearBoard() {
      boardRef.current = [];
      setBoard([]);
    }

    const machine = createRoundMachine({
      durations,
      onEnter(next, state) {
        setPhase(next);
        setPhaseEndsAt(state.phaseEndsAt);
        setRoundNumber(state.roundNumber);
        if (next === 'betting') {
          setSecondsLeft(Math.ceil(durations.betting / 1000));
          setWinningIndex(null);
          setAnnouncement('Betting open');
        } else if (next === 'closed') {
          const total = totalPlaced(boardRef.current);
          const bets = toBets(boardRef.current);
          const result = total > 0 ? withdraw(total) : null;
          accepted = result === 'ok' ? bets : null;
          outcome = drawRound(createRoundRngRef.current());
          pendingReturnRef.current = accepted
            ? settleBets(accepted, outcome).totalReturn
            : 0;
          if (accepted) {
            lastBetsRef.current = accepted;
            setLastBets(accepted);
          } else {
            clearBoard();
          }
          setTopMultiplier(null);
          setAnnouncement(
            result !== null && result !== 'ok'
              ? 'Betting closed. Bet not accepted: not enough balance.'
              : 'Betting closed',
          );
        } else if (outcome === null) {
          return;
        } else if (next === 'topMultiplier') {
          setTopMultiplier(outcome.topMultiplier);
          setAnnouncement(
            `Top Multiplier: ${topMultiplierLabel(outcome.topMultiplier)}`,
          );
        } else if (next === 'spinning') {
          rotationDeg = computeTargetRotation(
            rotationDeg,
            outcome.winningIndex,
          );
          setRotation(rotationDeg);
          if (reducedMotion) setWinningIndex(outcome.winningIndex);
        } else {
          const pending = pendingReturnRef.current;
          pendingReturnRef.current = 0;
          if (pending > 0) credit(pending);
          const multiplier = displayedMultiplier(outcome);
          const entry = {
            id: historyId++,
            type: outcome.winningType,
            multiplier,
          };
          setHistory((h) => [entry, ...h].slice(0, HISTORY_LIMIT));
          setWinningIndex(outcome.winningIndex);
          const currencyNow = useWallet.getState().currency;
          const stopped = `Wheel stopped on ${resultLabel(outcome.winningType, multiplier)}.`;
          const bonus =
            outcome.winningType === 'bonus' ? ' Bonus round coming soon.' : '';
          const tail =
            pending > 0
              ? `You won ${formatBalance(pending, currencyNow)}.`
              : accepted
                ? `You lost ${formatBalance(sumBets(accepted), currencyNow)}.`
                : 'No bets this round.';
          setAnnouncement(`${stopped}${bonus} ${tail}`);
          clearBoard();
          outcome = null;
          accepted = null;
        }
      },
    });
    machine.start();
    return () => {
      machine.stop();
      if (pendingReturnRef.current > 0) {
        credit(pendingReturnRef.current);
        pendingReturnRef.current = 0;
      }
    };
  }, [durations, reducedMotion]);

  useEffect(() => {
    if (phase !== 'betting') return;
    const id = window.setInterval(() => {
      setSecondsLeft(Math.max(0, Math.ceil((phaseEndsAt - Date.now()) / 1000)));
    }, 250);
    return () => window.clearInterval(id);
  }, [phase, phaseEndsAt]);

  const isBetting = phase === 'betting';
  const bets = toBets(board);
  const showLowBalance = isBetting && balance < CHIP_VALUES[0];

  function handleSpot(type: NumberType) {
    updateBoard(placeChip(boardRef.current, type, chip, balance));
  }

  return (
    <section className="wheel">
      <div className="wheel__header">
        <Link to="/">Back to Lobby</Link>
        <h1>Lucky Wheel Show</h1>
      </div>

      <p className="wheel__countdown">
        {isBetting ? `Betting closes in ${secondsLeft} s` : 'Betting closed'}
      </p>

      <div className="wheel__stage">
        <Wheel
          rotation={rotation}
          spinMs={reducedMotion ? null : durations.spinning}
          winningIndex={winningIndex}
        />
        <div className="wheel__top">
          <TopMultiplierReel
            value={topMultiplier}
            roundNumber={roundNumber}
            durationMs={reducedMotion ? null : durations.topMultiplier}
          />
          <p className="wheel__top-text">
            {topMultiplier
              ? `Top Multiplier: ${topMultiplierLabel(topMultiplier)}`
              : ' '}
          </p>
        </div>
      </div>

      <p role="status" className="wheel__status" data-testid="wheel-announcer">
        {announcement}
      </p>

      <div className="wheel__hint">
        <span role="status">
          {showLowBalance
            ? 'Not enough balance to bet. Add money in Settings.'
            : ''}
        </span>
        {showLowBalance && (
          <button
            type="button"
            className="wheel__add-funds"
            aria-haspopup="dialog"
            onClick={() => openSettings?.()}
          >
            Add money
          </button>
        )}
      </div>

      <fieldset className="wheel__chips">
        <legend>Chip</legend>
        {CHIP_VALUES.map((value) => (
          <label key={value}>
            <input
              type="radio"
              name="lucky-wheel-chip"
              value={value}
              checked={chip === value}
              disabled={!isBetting}
              onChange={() => setChip(value)}
            />
            {value}
          </label>
        ))}
      </fieldset>

      <div className="wheel__spots" role="group" aria-label="Bets">
        {NUMBER_TYPES.map((type) => {
          const amount = bets[type] ?? 0;
          return (
            <button
              key={type}
              type="button"
              className={`wheel__spot wheel__spot--${type}`}
              disabled={!isBetting}
              aria-label={`Bet on ${type}, pays ${PAYOUT_ODDS[type]} to 1, current bet ${formatBalance(amount, currency)}`}
              onClick={() => handleSpot(type)}
            >
              <span className="wheel__spot-type">{type}</span>
              <span className="wheel__spot-amount">
                {amount > 0 ? formatBalance(amount, currency) : '—'}
              </span>
            </button>
          );
        })}
      </div>

      <div className="wheel__actions">
        <button
          type="button"
          disabled={!isBetting || board.length === 0}
          onClick={() => updateBoard(undoLast(boardRef.current))}
        >
          Undo
        </button>
        <button
          type="button"
          disabled={!isBetting || board.length === 0}
          onClick={() => updateBoard(clearBets())}
        >
          Clear
        </button>
        <button
          type="button"
          disabled={!isBetting || !canRepeat(lastBets, balance)}
          onClick={() =>
            updateBoard(
              repeatBets(boardRef.current, lastBetsRef.current, balance),
            )
          }
        >
          Repeat
        </button>
      </div>

      <div className="wheel__history">
        <h2>Last results</h2>
        <ol aria-label="Last results">
          {history.map((entry) => (
            <li
              key={entry.id}
              className={`wheel__history-item wheel__history-item--${entry.type}`}
            >
              {resultLabel(entry.type, entry.multiplier)}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
