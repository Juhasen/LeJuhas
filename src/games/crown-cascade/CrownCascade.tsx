import './crown-cascade.css';
import { useEffect, useRef, useState } from 'react';
import { Link, useOutletContext } from 'react-router';
import { formatBalance } from '../../lib/formatBalance.ts';
import { createRandomSeed, createRng } from '../../lib/rng.ts';
import type { AppShellContext } from '../../shell/shellContext.ts';
import { useWallet } from '../../wallet/walletStore.ts';
import { CrownPaytableDialog } from './CrownPaytableDialog.tsx';
import { CrownSymbolIcon } from './CrownSymbolIcon.tsx';
import {
  BET_PRESETS,
  DEFAULT_BET,
  GRID_COLS,
  GRID_ROWS,
  MAX_WIN_MULTIPLIER,
  SYMBOL_MAP,
  emptySpotGrid,
  generateCascadeGrid,
  spinCrownCascade,
  spotMultiplierFromHits,
  type CascadeGrid,
  type CascadeResult,
  type SpotGrid,
  type TumbleStep,
} from './math.ts';

const INITIAL_GRID: CascadeGrid = generateCascadeGrid(createRng(7));
const ROW_INDICES = Array.from({ length: GRID_ROWS }, (_, i) => i);
const COL_INDICES = Array.from({ length: GRID_COLS }, (_, i) => i);

const DEFAULT_STEP_DELAY_MS: CrownCascadeStepDelayMs = {
  highlight: 420,
  drop: 320,
  reduced: 120,
};

type BoardPhase = 'idle' | 'clearing' | 'dropping';

function defaultCreateSpinRng(): () => number {
  return createRng(createRandomSeed());
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function getWinningCellKeys(step: TumbleStep): ReadonlySet<string> {
  const keys = new Set<string>();
  for (const cluster of step.clusters) {
    for (const [row, col] of cluster.cells) {
      keys.add(`${row}-${col}`);
    }
  }
  return keys;
}

export interface CrownCascadeStepDelayMs {
  readonly highlight: number;
  readonly drop: number;
  readonly reduced: number;
}

export interface CrownCascadeProps {
  createSpinRng?: () => () => number;
  onOpenSettings?: () => void;
  stepDelayMs?: Partial<CrownCascadeStepDelayMs>;
}

export function CrownCascade({
  createSpinRng = defaultCreateSpinRng,
  onOpenSettings,
  stepDelayMs,
}: CrownCascadeProps) {
  const outletContext = useOutletContext<AppShellContext | null>();
  const openSettings = onOpenSettings ?? outletContext?.openSettings;

  const delays: CrownCascadeStepDelayMs = {
    highlight: stepDelayMs?.highlight ?? DEFAULT_STEP_DELAY_MS.highlight,
    drop: stepDelayMs?.drop ?? DEFAULT_STEP_DELAY_MS.drop,
    reduced: stepDelayMs?.reduced ?? DEFAULT_STEP_DELAY_MS.reduced,
  };

  const balance = useWallet((s) => s.balance);
  const currency = useWallet((s) => s.currency);
  const withdraw = useWallet((s) => s.withdraw);
  const credit = useWallet((s) => s.credit);

  const [bet, setBet] = useState<number>(DEFAULT_BET);
  const [grid, setGrid] = useState<CascadeGrid>(INITIAL_GRID);
  const [spots, setSpots] = useState<SpotGrid>(() => emptySpotGrid());
  const [phase, setPhase] = useState<BoardPhase>('idle');
  const [winningKeys, setWinningKeys] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [isSpinning, setIsSpinning] = useState(false);
  const [spinCount, setSpinCount] = useState(0);
  const [tumbleIndex, setTumbleIndex] = useState(0);
  const [runningTotal, setRunningTotal] = useState(0);
  const [lastResult, setLastResult] = useState<CascadeResult | null>(null);

  const [freeSpinsRemaining, setFreeSpinsRemaining] = useState(0);
  const [freeSpinSpots, setFreeSpinSpots] = useState<SpotGrid>(() =>
    emptySpotGrid(),
  );
  const [bonusRemainingCap, setBonusRemainingCap] = useState(0);
  const [bonusTotalPayout, setBonusTotalPayout] = useState(0);

  const paytableRef = useRef<HTMLDialogElement>(null);
  const timerRef = useRef<number | null>(null);
  const pendingPayoutRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (pendingPayoutRef.current > 0) {
        credit(pendingPayoutRef.current);
        pendingPayoutRef.current = 0;
      }
    };
  }, [credit]);

  const inFreeSpins = freeSpinsRemaining > 0;
  const insufficientBalance = !inFreeSpins && balance < bet;
  const showInsufficientFunds = !isSpinning && insufficientBalance;

  function schedule(ms: number, fn: () => void) {
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      fn();
    }, ms);
  }

  function handleSpin() {
    if (isSpinning || timerRef.current !== null) return;

    const playingFreeSpin = freeSpinsRemaining > 0;
    if (!playingFreeSpin && withdraw(bet) !== 'ok') return;

    const rng = createSpinRng();
    const result = playingFreeSpin
      ? spinCrownCascade(bet, rng, {
          initialSpots: freeSpinSpots,
          maxPayoutRemaining: bonusRemainingCap,
        })
      : spinCrownCascade(bet, rng);

    pendingPayoutRef.current = result.totalPayout;

    const reduced = prefersReducedMotion();
    const highlightMs = reduced ? delays.reduced : delays.highlight;
    const dropMs = reduced ? delays.reduced : delays.drop;

    setIsSpinning(true);
    setRunningTotal(0);
    setTumbleIndex(0);
    setWinningKeys(new Set());
    setSpots(playingFreeSpin ? freeSpinSpots : emptySpotGrid());

    function finishSpin() {
      if (pendingPayoutRef.current > 0) {
        credit(pendingPayoutRef.current);
        pendingPayoutRef.current = 0;
      }

      setGrid(result.finalGrid);
      setSpots(result.finalSpots);
      setWinningKeys(new Set());
      setPhase('idle');
      setLastResult(result);
      setRunningTotal(result.totalPayout);
      setIsSpinning(false);
      setSpinCount((count) => count + 1);

      if (playingFreeSpin) {
        const nextCap = Math.max(0, bonusRemainingCap - result.totalPayout);
        const nextFreeSpins = freeSpinsRemaining - 1 + result.freeSpinsAwarded;
        const nextBonusTotal = bonusTotalPayout + result.totalPayout;

        if (result.maxWinCapped || nextCap <= 0 || nextFreeSpins <= 0) {
          setFreeSpinsRemaining(0);
          setFreeSpinSpots(emptySpotGrid());
          setBonusRemainingCap(0);
          setBonusTotalPayout(0);
        } else {
          setFreeSpinsRemaining(nextFreeSpins);
          setFreeSpinSpots(result.finalSpots);
          setBonusRemainingCap(nextCap);
          setBonusTotalPayout(nextBonusTotal);
        }
      } else if (result.freeSpinsAwarded > 0 && !result.maxWinCapped) {
        const nextCap = Math.max(
          0,
          bet * MAX_WIN_MULTIPLIER - result.totalPayout,
        );
        if (nextCap > 0) {
          setFreeSpinsRemaining(result.freeSpinsAwarded);
          setFreeSpinSpots(emptySpotGrid());
          setBonusRemainingCap(nextCap);
          setBonusTotalPayout(0);
        }
      }
    }

    if (result.steps.length === 0) {
      setGrid(result.initialGrid);
      setPhase('dropping');
      schedule(dropMs, finishSpin);
      return;
    }

    function playStep(index: number) {
      const step = result.steps[index];
      setTumbleIndex(index + 1);
      setGrid(step.gridBefore);
      setWinningKeys(getWinningCellKeys(step));
      setSpots(step.spotsAfter);
      setRunningTotal(step.runningTotal);
      setPhase('clearing');

      schedule(highlightMs, () => {
        if (step.capped) {
          finishSpin();
          return;
        }
        setGrid(step.gridAfter);
        setWinningKeys(new Set());
        setPhase('dropping');

        schedule(dropMs, () => {
          if (index + 1 < result.steps.length) {
            playStep(index + 1);
          } else {
            finishSpin();
          }
        });
      });
    }

    playStep(0);
  }

  return (
    <section className="cascade">
      <div className="cascade__header">
        <Link to="/">Back to Lobby</Link>
        <div className="cascade__header-row">
          <h1>Crown Cascade</h1>
          <button
            type="button"
            className="cascade__paytable-trigger"
            aria-haspopup="dialog"
            onClick={() => paytableRef.current?.showModal()}
          >
            Paytable
          </button>
        </div>
      </div>

      {inFreeSpins && (
        <div className="cascade__bonus-banner" aria-live="polite">
          <span className="cascade__bonus-count">
            Free Spins: {freeSpinsRemaining} left
          </span>
          <span className="cascade__bonus-total">
            Bonus total: {formatBalance(bonusTotalPayout, currency)}
          </span>
        </div>
      )}

      <div className="cascade__board">
        <div
          className="cascade__grid"
          role="group"
          aria-label="Crown Cascade grid"
          aria-busy={isSpinning || undefined}
          data-phase={phase}
        >
          {ROW_INDICES.map((rowIndex) =>
            COL_INDICES.map((colIndex) => {
              const symbolId = grid[rowIndex][colIndex];
              const symbol = SYMBOL_MAP[symbolId];
              const key = `${rowIndex}-${colIndex}`;
              const isWinning = winningKeys.has(key);
              const spotHits = spots[rowIndex][colIndex];
              const spotMult = spotMultiplierFromHits(spotHits);
              const cellClasses = [
                'cascade__cell',
                `cascade__cell--${symbol.id}`,
                spotHits === 1 ? 'cascade__cell--marked' : '',
                spotMult > 0 ? 'cascade__cell--multiplied' : '',
                isWinning ? 'cascade__cell--win' : '',
              ]
                .filter(Boolean)
                .join(' ');

              return (
                <div
                  key={key}
                  className={cellClasses}
                  data-row={rowIndex}
                  data-col={colIndex}
                  data-symbol={symbol.id}
                  data-winning={isWinning ? 'true' : undefined}
                  data-spot-hits={spotHits > 0 ? String(spotHits) : undefined}
                  data-spot-multiplier={
                    spotMult > 0 ? String(spotMult) : undefined
                  }
                >
                  <CrownSymbolIcon symbol={symbol.id} />
                  {spotMult > 0 && (
                    <span className="cascade__spot-badge" aria-hidden="true">
                      ×{spotMult}
                    </span>
                  )}
                  <span className="visually-hidden">
                    {symbol.label}
                    {spotMult > 0
                      ? `, ${spotMult}× multiplier spot`
                      : spotHits === 1
                        ? ', marked spot'
                        : ''}
                  </span>
                </div>
              );
            }),
          )}
        </div>
      </div>

      <p
        role="status"
        className={
          (!isSpinning && lastResult && lastResult.totalPayout > 0) ||
          (isSpinning && runningTotal > 0)
            ? 'cascade__status cascade__status--win'
            : 'cascade__status'
        }
      >
        {isSpinning ? (
          tumbleIndex > 0 ? (
            <>
              Tumble {tumbleIndex} — Spin total:{' '}
              {formatBalance(runningTotal, currency)}
            </>
          ) : (
            'Spinning…'
          )
        ) : lastResult === null ? (
          'Select a bet and press Spin.'
        ) : lastResult.maxWinCapped ? (
          <>
            <span className="visually-hidden">Spin {spinCount}: </span>
            Max win cap reached! Won{' '}
            {formatBalance(lastResult.totalPayout, currency)}.
          </>
        ) : lastResult.freeSpinsAwarded > 0 ? (
          <>
            <span className="visually-hidden">Spin {spinCount}: </span>
            {lastResult.totalPayout > 0
              ? `Won ${formatBalance(lastResult.totalPayout, currency)} and triggered ${lastResult.freeSpinsAwarded} Free Spins!`
              : `${lastResult.scatterCount} Crown Scatters — ${lastResult.freeSpinsAwarded} Free Spins awarded!`}
          </>
        ) : lastResult.totalPayout > 0 ? (
          <>
            <span className="visually-hidden">Spin {spinCount}: </span>
            Won {formatBalance(lastResult.totalPayout, currency)} in{' '}
            {lastResult.steps.length}{' '}
            {lastResult.steps.length === 1 ? 'tumble' : 'tumbles'}!
          </>
        ) : (
          <>
            <span className="visually-hidden">Spin {spinCount}: </span>
            No win. Try again.
          </>
        )}
      </p>

      <div className="cascade__hint">
        <span role="status" className="cascade__hint-text">
          {showInsufficientFunds ? 'Not enough balance for this bet.' : ''}
        </span>
        {showInsufficientFunds && (
          <button
            type="button"
            className="cascade__add-funds"
            aria-haspopup="dialog"
            onClick={() => openSettings?.()}
          >
            Add money
          </button>
        )}
      </div>

      <fieldset className="cascade__bets">
        <legend>Bet</legend>
        {BET_PRESETS.map((preset) => (
          <label key={preset}>
            <input
              type="radio"
              name="cascade-bet"
              value={preset}
              checked={bet === preset}
              disabled={isSpinning || inFreeSpins}
              onChange={() => setBet(preset)}
            />
            {preset}
          </label>
        ))}
      </fieldset>

      <button
        type="button"
        className="cascade__spin"
        disabled={isSpinning || insufficientBalance}
        aria-busy={isSpinning || undefined}
        onClick={handleSpin}
      >
        {isSpinning
          ? 'Spinning…'
          : inFreeSpins
            ? `Free Spin (${freeSpinsRemaining} left)`
            : 'Spin'}
      </button>

      <CrownPaytableDialog ref={paytableRef} bet={bet} currency={currency} />
    </section>
  );
}
