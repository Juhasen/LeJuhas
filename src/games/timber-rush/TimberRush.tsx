import './timber-rush.css';
import { useEffect, useRef, useState } from 'react';
import { Link, useOutletContext } from 'react-router';
import { formatBalance } from '../../lib/formatBalance.ts';
import { createRandomSeed, createRng } from '../../lib/rng.ts';
import type { AppShellContext } from '../../shell/shellContext.ts';
import { useWallet } from '../../wallet/walletStore.ts';
import {
  clearFeatureState,
  loadFeatureState,
  saveFeatureState,
  type PersistedFeatureState,
} from './featureStorage.ts';
import {
  BET_PRESETS,
  DEFAULT_BET,
  GRID_COLS,
  GRID_ROWS,
  PAYLINES,
  SYMBOL_MAP,
  generateGrid,
  spin,
  type Grid,
  type PaylineWin,
  type ScatterWin,
  type SpinResult,
  type SymbolId,
} from './math.ts';
import { PaytableDialog } from './PaytableDialog.tsx';
import {
  REDUCED_MOTION_SPIN_MS,
  REEL_DURATIONS_MS,
  REEL_FILLER_COUNTS,
  buildReelStrip,
  getPaylineSvgPoints,
  getWinningCellKeys,
} from './reelAnimation.ts';
import { SymbolIcon } from './SymbolIcon.tsx';

const INITIAL_GRID: Grid = generateGrid(createRng(1));
const COLUMN_INDICES = Array.from({ length: GRID_COLS }, (_, i) => i);
const ROW_INDICES = Array.from({ length: GRID_ROWS }, (_, i) => i);
const PAYLINE_LABEL_MAP = Object.fromEntries(
  PAYLINES.map((payline) => [payline.id, payline.label]),
);

function defaultCreateSpinRng(): () => number {
  return createRng(createRandomSeed());
}

function getColumn(
  grid: Grid,
  colIndex: number,
): readonly [SymbolId, SymbolId, SymbolId] {
  return [grid[0][colIndex], grid[1][colIndex], grid[2][colIndex]];
}

interface FeatureSummary {
  readonly spinsCompleted: number;
  readonly multiplier: number;
  readonly totalWin: number;
}

export interface TimberRushProps {
  createSpinRng?: () => () => number;
  onOpenSettings?: () => void;
  reelDurationsMs?: readonly [number, number, number, number, number];
}

export function TimberRush({
  createSpinRng = defaultCreateSpinRng,
  onOpenSettings,
  reelDurationsMs = REEL_DURATIONS_MS,
}: TimberRushProps) {
  const outletContext = useOutletContext<AppShellContext | null>();
  const openSettings = onOpenSettings ?? outletContext?.openSettings;

  const balance = useWallet((s) => s.balance);
  const currency = useWallet((s) => s.currency);
  const withdraw = useWallet((s) => s.withdraw);
  const credit = useWallet((s) => s.credit);

  const [initialPersisted] = useState<PersistedFeatureState | null>(() =>
    loadFeatureState(),
  );
  const [bet, setBet] = useState<number>(
    () => initialPersisted?.bet ?? DEFAULT_BET,
  );
  const [grid, setGrid] = useState<Grid>(INITIAL_GRID);
  const [lastResult, setLastResult] = useState<SpinResult | null>(null);
  const [spinCount, setSpinCount] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [reelStrips, setReelStrips] = useState<
    | readonly [
        readonly SymbolId[],
        readonly SymbolId[],
        readonly SymbolId[],
        readonly SymbolId[],
        readonly SymbolId[],
      ]
    | null
  >(null);
  const [activePaylineWins, setActivePaylineWins] = useState<
    readonly PaylineWin[]
  >([]);
  const [activeScatterWin, setActiveScatterWin] = useState<ScatterWin | null>(
    null,
  );
  const [spinId, setSpinId] = useState(0);
  const [activeFeature, setActiveFeature] =
    useState<PersistedFeatureState | null>(() =>
      initialPersisted && initialPersisted.remainingSpins > 0
        ? initialPersisted
        : null,
    );
  const [featureSummary, setFeatureSummary] = useState<FeatureSummary | null>(
    () =>
      initialPersisted && initialPersisted.remainingSpins === 0
        ? {
            spinsCompleted: initialPersisted.spinsCompleted,
            multiplier: initialPersisted.multiplier,
            totalWin: initialPersisted.totalWin,
          }
        : null,
  );

  const paytableRef = useRef<HTMLDialogElement>(null);
  const summaryDialogRef = useRef<HTMLDialogElement>(null);
  const spinButtonRef = useRef<HTMLButtonElement>(null);
  const addFundsButtonRef = useRef<HTMLButtonElement>(null);
  const betsFieldsetRef = useRef<HTMLFieldSetElement>(null);

  const settleTimerRef = useRef<number | null>(null);
  const pendingPayoutRef = useRef<number>(0);
  const hydratedRef = useRef(false);

  // Ref-guarded StrictMode-safe pending settlement for a reloaded final Free Spin.
  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;

    if (!initialPersisted || initialPersisted.remainingSpins !== 0) return;

    if (initialPersisted.totalWin > 0) {
      credit(initialPersisted.totalWin);
    }
    clearFeatureState();
  }, [credit, initialPersisted]);

  // Open the Free Spins summary dialog whenever featureSummary is set.
  useEffect(() => {
    const dialog = summaryDialogRef.current;
    if (featureSummary && dialog && !dialog.open) {
      dialog.showModal();
    }
  }, [featureSummary]);

  // Clear timers and settle pending base-game payout on unmount.
  useEffect(() => {
    return () => {
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }
      if (pendingPayoutRef.current > 0) {
        credit(pendingPayoutRef.current);
        pendingPayoutRef.current = 0;
      }
    };
  }, [credit]);

  const insufficientBalance = balance < bet;
  const showInsufficientFunds =
    !isSpinning && !activeFeature && insufficientBalance;
  const hasWins = activePaylineWins.length > 0 || activeScatterWin !== null;
  const winningCells = getWinningCellKeys(activePaylineWins, activeScatterWin);

  function handleSummaryClose() {
    setFeatureSummary(null);
    const spinButton = spinButtonRef.current;
    if (spinButton && !spinButton.disabled) {
      spinButton.focus();
      return;
    }
    const addFundsButton = addFundsButtonRef.current;
    if (addFundsButton && !addFundsButton.disabled) {
      addFundsButton.focus();
      return;
    }
    const activeBetRadio =
      betsFieldsetRef.current?.querySelector<HTMLInputElement>(
        'input[type="radio"]:checked:not(:disabled)',
      );
    activeBetRadio?.focus();
  }

  function handleSpin() {
    if (isSpinning || settleTimerRef.current !== null) return;

    const isFreeSpin = activeFeature !== null;
    if (!isFreeSpin) {
      if (withdraw(bet) !== 'ok') return;
    }

    const rng = createSpinRng();
    const result = isFreeSpin
      ? spin(activeFeature.bet, rng, {
          isFreeSpin: true,
          multiplier: activeFeature.multiplier,
        })
      : spin(bet, rng);

    let nextFeature: PersistedFeatureState | null = null;
    if (isFreeSpin) {
      nextFeature = {
        version: 1,
        bet: activeFeature.bet,
        remainingSpins:
          activeFeature.remainingSpins - 1 + result.freeSpinsAwarded,
        totalSpinsAwarded:
          activeFeature.totalSpinsAwarded + result.freeSpinsAwarded,
        spinsCompleted: activeFeature.spinsCompleted + 1,
        multiplier: result.appliedMultiplier,
        totalWin: activeFeature.totalWin + result.totalPayout,
      };
      saveFeatureState(nextFeature);
    } else {
      pendingPayoutRef.current = result.totalPayout;
      if (result.freeSpinsAwarded > 0) {
        nextFeature = {
          version: 1,
          bet,
          remainingSpins: result.freeSpinsAwarded,
          totalSpinsAwarded: result.freeSpinsAwarded,
          spinsCompleted: 0,
          multiplier: 1,
          totalWin: 0,
        };
        saveFeatureState(nextFeature);
      }
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const settleMs = reducedMotion
      ? REDUCED_MOTION_SPIN_MS
      : Math.max(...reelDurationsMs);

    setActivePaylineWins([]);
    setActiveScatterWin(null);
    setIsSpinning(true);
    setSpinId((id) => id + 1);
    setReelStrips(
      reducedMotion
        ? null
        : [
            buildReelStrip(
              getColumn(grid, 0),
              getColumn(result.grid, 0),
              REEL_FILLER_COUNTS[0],
              rng,
            ),
            buildReelStrip(
              getColumn(grid, 1),
              getColumn(result.grid, 1),
              REEL_FILLER_COUNTS[1],
              rng,
            ),
            buildReelStrip(
              getColumn(grid, 2),
              getColumn(result.grid, 2),
              REEL_FILLER_COUNTS[2],
              rng,
            ),
            buildReelStrip(
              getColumn(grid, 3),
              getColumn(result.grid, 3),
              REEL_FILLER_COUNTS[3],
              rng,
            ),
            buildReelStrip(
              getColumn(grid, 4),
              getColumn(result.grid, 4),
              REEL_FILLER_COUNTS[4],
              rng,
            ),
          ],
    );

    settleTimerRef.current = window.setTimeout(() => {
      settleTimerRef.current = null;

      if (!isFreeSpin && pendingPayoutRef.current > 0) {
        credit(pendingPayoutRef.current);
        pendingPayoutRef.current = 0;
      }

      setGrid(result.grid);
      setLastResult(result);
      setActivePaylineWins(result.paylineWins);
      setActiveScatterWin(result.scatterWin);
      setReelStrips(null);
      setIsSpinning(false);
      setSpinCount((count) => count + 1);

      if (isFreeSpin && nextFeature) {
        if (nextFeature.remainingSpins === 0) {
          if (nextFeature.totalWin > 0) {
            credit(nextFeature.totalWin);
          }
          clearFeatureState();
          setActiveFeature(null);
          setFeatureSummary({
            spinsCompleted: nextFeature.spinsCompleted,
            multiplier: nextFeature.multiplier,
            totalWin: nextFeature.totalWin,
          });
        } else {
          setActiveFeature(nextFeature);
        }
      } else if (!isFreeSpin && nextFeature) {
        setActiveFeature(nextFeature);
      }
    }, settleMs);
  }

  const paylineNames = lastResult
    ? lastResult.paylineWins
        .map((win) => PAYLINE_LABEL_MAP[win.paylineId] ?? win.paylineId)
        .join(', ')
    : '';

  return (
    <section className="timber">
      <div className="timber__header">
        <Link to="/">Back to Lobby</Link>
        <div className="timber__header-row">
          <h1>Timber Rush</h1>
          <button
            type="button"
            className="timber__paytable-trigger"
            aria-haspopup="dialog"
            onClick={() => paytableRef.current?.showModal()}
          >
            Paytable
          </button>
        </div>
      </div>

      {activeFeature && (
        <div
          className="timber__feature-bar"
          role="region"
          aria-label="Free Spins status"
        >
          <div className="timber__feature-stat">
            <span className="timber__feature-label">Free Spins</span>
            <strong className="timber__feature-value">
              {activeFeature.remainingSpins} left
            </strong>
          </div>
          <div className="timber__feature-stat">
            <span className="timber__feature-label">Multiplier</span>
            <strong className="timber__feature-value timber__feature-value--accent">
              ×{activeFeature.multiplier}
            </strong>
          </div>
          <div className="timber__feature-stat">
            <span className="timber__feature-label">Feature Win</span>
            <strong className="timber__feature-value">
              {formatBalance(activeFeature.totalWin, currency)}
            </strong>
          </div>
        </div>
      )}

      <div className="timber__grid-frame">
        <div
          className={
            activeFeature
              ? 'timber__grid timber__grid--feature'
              : 'timber__grid'
          }
          role="group"
          aria-label="Timber Rush reels"
          aria-busy={isSpinning || undefined}
        >
          {COLUMN_INDICES.map((colIndex) => (
            <div key={colIndex} className="timber__reel" data-reel={colIndex}>
              {isSpinning && reelStrips ? (
                <div
                  key={`${colIndex}-${spinId}`}
                  className={`timber__reel-strip timber__reel-strip--col-${colIndex}`}
                  style={{
                    animationDuration: `${reelDurationsMs[colIndex]}ms`,
                  }}
                >
                  {reelStrips[colIndex].map((symbolId, itemIndex) => {
                    const symbol = SYMBOL_MAP[symbolId];
                    const isFiller =
                      itemIndex >= GRID_ROWS &&
                      itemIndex < reelStrips[colIndex].length - GRID_ROWS;
                    return (
                      <div
                        key={itemIndex}
                        className="timber__cell-slot"
                        aria-hidden={isFiller || undefined}
                      >
                        <div
                          className={`timber__cell timber__cell--${symbol.tier}`}
                          data-symbol={symbol.id}
                        >
                          <SymbolIcon id={symbol.id} />
                          {!isFiller && (
                            <span className="visually-hidden">
                              {symbol.label}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                ROW_INDICES.map((rowIndex) => {
                  const symbol = SYMBOL_MAP[grid[rowIndex][colIndex]];
                  const isWinning = winningCells.has(`${rowIndex}-${colIndex}`);
                  const cellClass = isWinning
                    ? `timber__cell timber__cell--${symbol.tier} timber__cell--win`
                    : hasWins
                      ? `timber__cell timber__cell--${symbol.tier} timber__cell--dim`
                      : `timber__cell timber__cell--${symbol.tier}`;
                  return (
                    <div key={rowIndex} className="timber__cell-slot">
                      <div
                        className={cellClass}
                        data-row={rowIndex}
                        data-col={colIndex}
                        data-symbol={symbol.id}
                        data-winning={isWinning ? 'true' : undefined}
                      >
                        <SymbolIcon id={symbol.id} />
                        <span className="visually-hidden">{symbol.label}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ))}
        </div>

        {!isSpinning && activePaylineWins.length > 0 && (
          <svg
            className="timber__paylines"
            viewBox="0 0 500 300"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {activePaylineWins.map((win) => (
              <polyline
                key={win.paylineId}
                data-payline={win.paylineId}
                points={getPaylineSvgPoints(win.positions)}
              />
            ))}
          </svg>
        )}
      </div>

      <p
        role="status"
        className={
          !isSpinning && lastResult && lastResult.totalPayout > 0
            ? 'timber__status timber__status--win'
            : 'timber__status'
        }
      >
        {isSpinning ? (
          'Spinning…'
        ) : lastResult === null ? (
          activeFeature ? (
            `Free Spins active: ${activeFeature.remainingSpins} spins remaining at ×${activeFeature.multiplier}.`
          ) : (
            'Select a bet and press Spin.'
          )
        ) : lastResult.freeSpinsAwarded > 0 ? (
          <>
            <span className="visually-hidden">Spin {spinCount}: </span>
            {lastResult.isFreeSpin
              ? `Retrigger! +${lastResult.freeSpinsAwarded} Free Spins`
              : `${lastResult.freeSpinsAwarded} Free Spins triggered`}
            {lastResult.totalPayout > 0
              ? ` · Won ${formatBalance(lastResult.totalPayout, currency)}!`
              : '!'}
          </>
        ) : lastResult.totalPayout > 0 ? (
          <>
            <span className="visually-hidden">Spin {spinCount}: </span>
            Won {formatBalance(lastResult.totalPayout, currency)}
            {lastResult.paylineWins.length > 0
              ? ` on ${lastResult.paylineWins.length} ${lastResult.paylineWins.length === 1 ? 'payline' : 'paylines'}`
              : ''}
            {lastResult.appliedMultiplier > 1
              ? ` (×${lastResult.appliedMultiplier})`
              : ''}
            !
            {paylineNames && (
              <span className="visually-hidden">
                {' '}
                Winning paylines: {paylineNames}.
              </span>
            )}
          </>
        ) : (
          <>
            <span className="visually-hidden">Spin {spinCount}: </span>
            No win. Try again.
          </>
        )}
      </p>

      <div className="timber__hint">
        <span role="status" className="timber__hint-text">
          {showInsufficientFunds ? 'Not enough balance for this bet.' : ''}
        </span>
        {showInsufficientFunds && (
          <button
            ref={addFundsButtonRef}
            type="button"
            className="timber__add-funds"
            aria-haspopup="dialog"
            onClick={() => openSettings?.()}
          >
            Add money
          </button>
        )}
      </div>

      <fieldset ref={betsFieldsetRef} className="timber__bets">
        <legend>Bet</legend>
        {BET_PRESETS.map((preset) => (
          <label key={preset}>
            <input
              type="radio"
              name="timber-bet"
              value={preset}
              checked={bet === preset}
              disabled={isSpinning || activeFeature !== null}
              onChange={() => setBet(preset)}
            />
            {preset}
          </label>
        ))}
      </fieldset>

      <button
        ref={spinButtonRef}
        type="button"
        className={
          activeFeature ? 'timber__spin timber__spin--feature' : 'timber__spin'
        }
        disabled={isSpinning || (!activeFeature && insufficientBalance)}
        aria-busy={isSpinning || undefined}
        onClick={handleSpin}
      >
        {isSpinning ? 'Spinning…' : activeFeature ? 'Free Spin' : 'Spin'}
      </button>

      <PaytableDialog ref={paytableRef} bet={bet} currency={currency} />

      <dialog
        ref={summaryDialogRef}
        aria-labelledby="timber-summary-title"
        className="timber-summary"
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        onClose={handleSummaryClose}
      >
        {featureSummary && (
          <div className="timber-summary__panel">
            <h2 id="timber-summary-title">Free Spins Complete</h2>
            <dl className="timber-summary__stats">
              <div>
                <dt>Spins played</dt>
                <dd>{featureSummary.spinsCompleted}</dd>
              </div>
              <div>
                <dt>Final multiplier</dt>
                <dd>×{featureSummary.multiplier}</dd>
              </div>
              <div className="timber-summary__total">
                <dt>Total win</dt>
                <dd>{formatBalance(featureSummary.totalWin, currency)}</dd>
              </div>
            </dl>
            <form method="dialog">
              <button type="submit" className="timber__spin">
                Continue
              </button>
            </form>
          </div>
        )}
      </dialog>
    </section>
  );
}
