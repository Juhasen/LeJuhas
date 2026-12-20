import './lucky-wheel.css';
import { useCallback, useEffect, useRef, useState } from 'react';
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
  BonusStage,
  CRATE_REVEAL_MS,
  CRATE_REVEAL_REDUCED_MS,
  DROP_ZONE_DROP_MS,
} from './BonusStage.tsx';
import {
  CRATE_PICK_TIMEOUT_MS,
  drawBonusOutcome,
  resolveCratePick,
  type BonusOutcome,
} from './bonusRounds.ts';
import {
  BONUS_TYPES,
  CHIP_VALUES,
  DEFAULT_CHIP,
  NUMBER_TYPES,
  PAYOUT_ODDS,
  createRandomSeed,
  createRng,
  drawRound,
  isBonusType,
  isNumberType,
  segmentLabel,
  settleBets,
  sumBets,
  topMultiplierLabel,
  type Bets,
  type RoundOutcome,
  type SegmentType,
  type TopMultiplier,
} from './math.ts';
import {
  DEFAULT_DURATIONS_MS,
  REDUCED_MOTION_DURATIONS_MS,
  createRoundMachine,
  type PhaseDurations,
  type RoundMachine,
  type RoundPhase,
} from './roundMachine.ts';
import { TopMultiplierReel, Wheel } from './Wheel.tsx';
import { computeTargetRotation } from './wheelGeometry.ts';

const HISTORY_LIMIT = 20;

interface HistoryEntry {
  readonly id: number;
  readonly type: SegmentType;
  readonly multiplier?: number;
  readonly topMultiplier?: number;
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

/** Applied multiplier for display: matching Top Multiplier on numbers, total bonus multiplier on bonus rounds. */
function displayedMultiplier(
  outcome: RoundOutcome,
  bonusOutcome: BonusOutcome | null,
): number | undefined {
  const { winningType, topMultiplier } = outcome;
  if (isBonusType(winningType) && bonusOutcome !== null) {
    const top =
      topMultiplier.type === winningType ? topMultiplier.multiplier : 1;
    return bonusOutcome.baseMultiplier * top;
  }
  return isNumberType(winningType) && topMultiplier.type === winningType
    ? topMultiplier.multiplier
    : undefined;
}

function resultLabel(
  type: SegmentType,
  multiplier?: number,
  topMultiplier?: number,
): string {
  const base =
    multiplier === undefined
      ? segmentLabel(type)
      : `${segmentLabel(type)} ×${multiplier}`;
  return topMultiplier !== undefined && topMultiplier > 1
    ? `${base} (Top ×${topMultiplier})`
    : base;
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
  const [bonusOutcome, setBonusOutcome] = useState<BonusOutcome | null>(null);
  const [bonusTopApplied, setBonusTopApplied] = useState<number | null>(null);
  const [bonusIsSpectator, setBonusIsSpectator] = useState(true);
  const [cratePickActive, setCratePickActive] = useState(false);
  const [crateSecondsLeft, setCrateSecondsLeft] = useState(
    Math.ceil(CRATE_PICK_TIMEOUT_MS / 1000),
  );
  const [crateDeadline, setCrateDeadline] = useState(0);
  const [cratesRevealed, setCratesRevealed] = useState(false);

  const boardRef = useRef<Board>([]);
  const lastBetsRef = useRef<Bets>({});
  const pendingReturnRef = useRef(0);
  const createRoundRngRef = useRef(createRoundRng);
  const machineRef = useRef<RoundMachine | null>(null);
  const outcomeRef = useRef<RoundOutcome | null>(null);
  const acceptedRef = useRef<Bets | null>(null);
  const bonusOutcomeRef = useRef<BonusOutcome | null>(null);
  const cratesRevealedRef = useRef(false);
  const crateTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    createRoundRngRef.current = createRoundRng;
  }, [createRoundRng]);

  function clearCrateTimeout() {
    if (crateTimeoutRef.current !== null) {
      clearTimeout(crateTimeoutRef.current);
      crateTimeoutRef.current = null;
    }
  }

  function updateBoard(next: Board) {
    boardRef.current = next;
    setBoard(next);
  }

  useEffect(() => {
    const { withdraw, credit } = useWallet.getState();
    let outcome: RoundOutcome | null = null;
    let bonus: BonusOutcome | null = null;
    let accepted: Bets | null = null;
    let rotationDeg = 0;
    let historyId = 0;

    function clearBoard() {
      boardRef.current = [];
      setBoard([]);
    }

    const machine = createRoundMachine({
      durations,
      shouldSkipPhase(next) {
        return (
          next === 'bonus' &&
          (outcome === null || !isBonusType(outcome.winningType))
        );
      },
      getPhaseDuration(next) {
        if (next !== 'bonus' || bonus === null) return durations[next];
        if (bonus.kind === 'crateHunt') {
          const revealMs = reducedMotion
            ? CRATE_REVEAL_REDUCED_MS
            : CRATE_REVEAL_MS;
          const active = accepted !== null && (accepted.crateHunt ?? 0) > 0;
          return active ? CRATE_PICK_TIMEOUT_MS + revealMs : revealMs;
        }
        if (bonus.kind === 'dropZone') {
          return reducedMotion
            ? durations.bonus
            : DROP_ZONE_DROP_MS * bonus.drops.length;
        }
        return durations.bonus;
      },
      onEnter(next, state) {
        setPhase(next);
        setPhaseEndsAt(state.phaseEndsAt);
        setRoundNumber(state.roundNumber);
        if (next === 'betting') {
          clearCrateTimeout();
          bonus = null;
          bonusOutcomeRef.current = null;
          setBonusOutcome(null);
          setBonusTopApplied(null);
          setCratePickActive(false);
          setCratesRevealed(false);
          cratesRevealedRef.current = false;
          setSecondsLeft(Math.ceil(durations.betting / 1000));
          setWinningIndex(null);
          setAnnouncement('Betting open');
        } else if (next === 'closed') {
          clearCrateTimeout();
          const total = totalPlaced(boardRef.current);
          const bets = toBets(boardRef.current);
          const result = total > 0 ? withdraw(total) : null;
          accepted = result === 'ok' ? bets : null;
          acceptedRef.current = accepted;
          const roundRng = createRoundRngRef.current();
          outcome = drawRound(roundRng);
          outcomeRef.current = outcome;
          bonus = isBonusType(outcome.winningType)
            ? drawBonusOutcome(outcome.winningType, roundRng)
            : null;
          bonusOutcomeRef.current = bonus;
          pendingReturnRef.current = accepted
            ? settleBets(accepted, outcome, bonus?.baseMultiplier).totalReturn
            : 0;
          if (accepted) {
            lastBetsRef.current = accepted;
            setLastBets(accepted);
          } else {
            clearBoard();
          }
          setTopMultiplier(null);
          setBonusOutcome(null);
          setBonusTopApplied(null);
          setCratePickActive(false);
          setCratesRevealed(false);
          cratesRevealedRef.current = false;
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
        } else if (next === 'bonus') {
          if (bonus === null) return;
          setWinningIndex(outcome.winningIndex);
          const hasMatchingBet =
            accepted !== null && (accepted[outcome.winningType] ?? 0) > 0;
          const topApplied =
            outcome.topMultiplier.type === outcome.winningType
              ? outcome.topMultiplier.multiplier
              : null;
          setBonusOutcome(bonus);
          setBonusTopApplied(topApplied);
          setBonusIsSpectator(!hasMatchingBet);

          if (bonus.kind === 'crateHunt') {
            if (hasMatchingBet) {
              setCratePickActive(true);
              setCratesRevealed(false);
              cratesRevealedRef.current = false;
              setCrateSecondsLeft(Math.ceil(CRATE_PICK_TIMEOUT_MS / 1000));
              setCrateDeadline(Date.now() + CRATE_PICK_TIMEOUT_MS);
              setAnnouncement(
                'Bonus round: Crate Hunt! Pick a crate within 10 seconds.',
              );
              const autoPickOutcome = bonus;
              crateTimeoutRef.current = setTimeout(() => {
                crateTimeoutRef.current = null;
                if (cratesRevealedRef.current) return;
                cratesRevealedRef.current = true;
                setCratesRevealed(true);
                setCratePickActive(false);
                setAnnouncement(
                  `Time is up. Crate #${autoPickOutcome.pickedIndex + 1} auto-picked: ×${autoPickOutcome.baseMultiplier}.`,
                );
              }, CRATE_PICK_TIMEOUT_MS);
            } else {
              cratesRevealedRef.current = true;
              setCratesRevealed(true);
              setCratePickActive(false);
              setAnnouncement(
                `Bonus round: Crate Hunt! Crate #${bonus.pickedIndex + 1} auto-picked: ×${bonus.baseMultiplier}.`,
              );
            }
          } else if (bonus.kind === 'doubleOrSplit') {
            if (reducedMotion) {
              const side = bonus.winningSide === 'red' ? 'Red' : 'Blue';
              setAnnouncement(
                `Bonus round: Double or Split! ${side} wins ×${bonus.baseMultiplier}.`,
              );
            } else {
              setAnnouncement('Bonus round: Double or Split!');
            }
          } else {
            setAnnouncement('Bonus round: Drop Zone!');
          }
        } else {
          clearCrateTimeout();
          setCratePickActive(false);
          const resolvedBonus = bonusOutcomeRef.current ?? bonus;
          if (resolvedBonus?.kind === 'crateHunt') {
            cratesRevealedRef.current = true;
            setCratesRevealed(true);
          }
          const pending = pendingReturnRef.current;
          pendingReturnRef.current = 0;
          if (pending > 0) credit(pending);
          const multiplier = displayedMultiplier(outcome, resolvedBonus);
          const bonusTop =
            isBonusType(outcome.winningType) &&
            outcome.topMultiplier.type === outcome.winningType
              ? outcome.topMultiplier.multiplier
              : undefined;
          const entry: HistoryEntry = {
            id: historyId++,
            type: outcome.winningType,
            multiplier,
            topMultiplier: bonusTop,
          };
          setHistory((h) => [entry, ...h].slice(0, HISTORY_LIMIT));
          setWinningIndex(outcome.winningIndex);
          const currencyNow = useWallet.getState().currency;
          const stopped = `Wheel stopped on ${resultLabel(outcome.winningType, multiplier, bonusTop)}.`;
          const tail =
            pending > 0
              ? `You won ${formatBalance(pending, currencyNow)}.`
              : accepted
                ? `You lost ${formatBalance(sumBets(accepted), currencyNow)}.`
                : 'No bets this round.';
          setAnnouncement(`${stopped} ${tail}`);
          clearBoard();
          outcome = null;
          outcomeRef.current = null;
          accepted = null;
          acceptedRef.current = null;
        }
      },
    });
    machineRef.current = machine;
    machine.start();
    return () => {
      clearCrateTimeout();
      machine.stop();
      machineRef.current = null;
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

  useEffect(() => {
    if (phase !== 'bonus' || !cratePickActive) return;
    const id = window.setInterval(() => {
      setCrateSecondsLeft(
        Math.max(0, Math.ceil((crateDeadline - Date.now()) / 1000)),
      );
    }, 250);
    return () => window.clearInterval(id);
  }, [phase, cratePickActive, crateDeadline]);

  const isBetting = phase === 'betting';
  const bets = toBets(board);
  const showLowBalance = isBetting && balance < CHIP_VALUES[0];

  function handleSpot(type: SegmentType) {
    updateBoard(placeChip(boardRef.current, type, chip, balance));
  }

  function handlePickCrate(index: number) {
    if (phase !== 'bonus' || !cratePickActive || cratesRevealedRef.current) {
      return;
    }
    const current = bonusOutcomeRef.current;
    if (!current || current.kind !== 'crateHunt') return;
    clearCrateTimeout();
    const resolved = resolveCratePick(current, index);
    bonusOutcomeRef.current = resolved;
    cratesRevealedRef.current = true;
    setBonusOutcome(resolved);
    setCratesRevealed(true);
    setCratePickActive(false);
    pendingReturnRef.current =
      acceptedRef.current && outcomeRef.current
        ? settleBets(
            acceptedRef.current,
            outcomeRef.current,
            resolved.baseMultiplier,
          ).totalReturn
        : 0;
    setAnnouncement(`Picked Crate #${index + 1}: ×${resolved.baseMultiplier}.`);
    machineRef.current?.reschedule(
      reducedMotion ? CRATE_REVEAL_REDUCED_MS : CRATE_REVEAL_MS,
    );
  }

  const handleCoinLanded = useCallback(
    (side: 'red' | 'blue', baseMultiplier: number) => {
      const sideLabel = side === 'red' ? 'Red' : 'Blue';
      setAnnouncement(`Double or Split! ${sideLabel} wins ×${baseMultiplier}.`);
    },
    [],
  );

  const handleDropDouble = useCallback((slotMultiplierAfter: number) => {
    setAnnouncement(`DOUBLE! All slots doubled (×${slotMultiplierAfter}).`);
  }, []);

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

      {(phase === 'bonus' || phase === 'result') && bonusOutcome !== null && (
        <BonusStage
          outcome={bonusOutcome}
          topMultiplierApplied={bonusTopApplied}
          isSpectator={bonusIsSpectator}
          isResult={phase === 'result'}
          reducedMotion={reducedMotion}
          cratePickActive={phase === 'bonus' && cratePickActive}
          crateSecondsLeft={crateSecondsLeft}
          cratesRevealed={phase === 'result' || cratesRevealed}
          onPickCrate={handlePickCrate}
          onCoinLanded={handleCoinLanded}
          onDropDouble={handleDropDouble}
        />
      )}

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

      <div className="wheel__spots-group" role="group" aria-label="Bets">
        <div className="wheel__spots">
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
        <div className="wheel__spots wheel__spots--bonus">
          {BONUS_TYPES.map((type) => {
            const amount = bets[type] ?? 0;
            const label = segmentLabel(type);
            return (
              <button
                key={type}
                type="button"
                className={`wheel__spot wheel__spot--bonus wheel__spot--${type}`}
                disabled={!isBetting}
                aria-label={`Bet on ${label}, bonus round, current bet ${formatBalance(amount, currency)}`}
                onClick={() => handleSpot(type)}
              >
                <span className="wheel__spot-type wheel__spot-type--bonus">
                  {label}
                </span>
                <span className="wheel__spot-amount">
                  {amount > 0 ? formatBalance(amount, currency) : '—'}
                </span>
              </button>
            );
          })}
        </div>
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
              {resultLabel(entry.type, entry.multiplier, entry.topMultiplier)}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
