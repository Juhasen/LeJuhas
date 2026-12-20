import './slot-machine.css';
import { useEffect, useRef, useState } from 'react';
import { Link, useOutletContext } from 'react-router';
import { formatBalance } from '../../lib/formatBalance.ts';
import { createRandomSeed, createRng } from '../../lib/rng.ts';
import type { AppShellContext } from '../../shell/shellContext.ts';
import { recordRound } from '../../wallet/historyStore.ts';
import { useWallet } from '../../wallet/walletStore.ts';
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
  type SpinResult,
  type SymbolId,
} from './math.ts';
import { PaytableDialog } from './PaytableDialog.tsx';
import {
  PAYLINE_SVG_COORDS,
  REDUCED_MOTION_SPIN_MS,
  REEL_DURATIONS_MS,
  REEL_FILLER_COUNTS,
  buildReelStrip,
  getWinningCellKeys,
} from './reelAnimation.ts';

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

export interface SlotMachineProps {
  createSpinRng?: () => () => number;
  onOpenSettings?: () => void;
  reelDurationsMs?: readonly [number, number, number];
}

export function SlotMachine({
  createSpinRng = defaultCreateSpinRng,
  onOpenSettings,
  reelDurationsMs = REEL_DURATIONS_MS,
}: SlotMachineProps) {
  const outletContext = useOutletContext<AppShellContext | null>();
  const openSettings = onOpenSettings ?? outletContext?.openSettings;

  const balance = useWallet((s) => s.balance);
  const currency = useWallet((s) => s.currency);
  const withdraw = useWallet((s) => s.withdraw);
  const credit = useWallet((s) => s.credit);

  const [bet, setBet] = useState<number>(DEFAULT_BET);
  const [grid, setGrid] = useState<Grid>(INITIAL_GRID);
  const [lastResult, setLastResult] = useState<SpinResult | null>(null);
  const [spinCount, setSpinCount] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [reelStrips, setReelStrips] = useState<
    | readonly [readonly SymbolId[], readonly SymbolId[], readonly SymbolId[]]
    | null
  >(null);
  const [activeWins, setActiveWins] = useState<readonly PaylineWin[]>([]);
  const [spinId, setSpinId] = useState(0);

  const paytableRef = useRef<HTMLDialogElement>(null);
  const settleTimerRef = useRef<number | null>(null);
  const pendingPayoutRef = useRef<number>(0);
  const pendingBetRef = useRef<number>(0);
  const pendingSummaryRef = useRef<string>('');

  useEffect(() => {
    return () => {
      const pending = settleTimerRef.current !== null;
      if (pending) {
        window.clearTimeout(settleTimerRef.current!);
        settleTimerRef.current = null;
        recordRound({
          gameSlug: 'slot-machine',
          bet: pendingBetRef.current,
          payout: pendingPayoutRef.current,
          summary: pendingSummaryRef.current,
        });
      }
      if (pendingPayoutRef.current > 0) {
        credit(pendingPayoutRef.current);
        pendingPayoutRef.current = 0;
      }
    };
  }, [credit]);

  const insufficientBalance = balance < bet;
  const showInsufficientFunds = !isSpinning && insufficientBalance;
  const winningCells = getWinningCellKeys(activeWins);

  function handleSpin() {
    if (isSpinning || settleTimerRef.current !== null) return;
    if (withdraw(bet) !== 'ok') return;

    const rng = createSpinRng();
    const result = spin(bet, rng);
    pendingPayoutRef.current = result.totalPayout;
    pendingBetRef.current = bet;
    pendingSummaryRef.current =
      result.wins.length === 0
        ? 'No win'
        : `Win: ${result.wins
            .map((win) => PAYLINE_LABEL_MAP[win.paylineId] ?? win.paylineId)
            .join(', ')}`;

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const settleMs = reducedMotion
      ? REDUCED_MOTION_SPIN_MS
      : Math.max(...reelDurationsMs);

    setActiveWins([]);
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
          ],
    );

    settleTimerRef.current = window.setTimeout(() => {
      settleTimerRef.current = null;
      recordRound({
        gameSlug: 'slot-machine',
        bet: pendingBetRef.current,
        payout: pendingPayoutRef.current,
        summary: pendingSummaryRef.current,
      });
      if (pendingPayoutRef.current > 0) {
        credit(pendingPayoutRef.current);
        pendingPayoutRef.current = 0;
      }
      setGrid(result.grid);
      setLastResult(result);
      setActiveWins(result.wins);
      setReelStrips(null);
      setIsSpinning(false);
      setSpinCount((count) => count + 1);
    }, settleMs);
  }

  const paylineNames = lastResult
    ? lastResult.wins
        .map((win) => PAYLINE_LABEL_MAP[win.paylineId] ?? win.paylineId)
        .join(', ')
    : '';

  return (
    <section className="slot">
      <div className="slot__header">
        <Link to="/">Back to Lobby</Link>
        <div className="slot__header-row">
          <h1>Slot Machine</h1>
          <button
            type="button"
            className="slot__paytable-trigger"
            aria-haspopup="dialog"
            onClick={() => paytableRef.current?.showModal()}
          >
            Paytable
          </button>
        </div>
      </div>

      <div className="slot__grid-frame">
        <div
          className="slot__grid"
          role="group"
          aria-label="Slot machine reels"
          aria-busy={isSpinning || undefined}
        >
          {COLUMN_INDICES.map((colIndex) => (
            <div key={colIndex} className="slot__reel" data-reel={colIndex}>
              {isSpinning && reelStrips ? (
                <div
                  key={`${colIndex}-${spinId}`}
                  className={`slot__reel-strip slot__reel-strip--col-${colIndex}`}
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
                        className="slot__cell-slot"
                        aria-hidden={isFiller || undefined}
                      >
                        <div className="slot__cell" data-symbol={symbol.id}>
                          <span aria-hidden="true">{symbol.glyph}</span>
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
                    ? 'slot__cell slot__cell--win'
                    : activeWins.length > 0
                      ? 'slot__cell slot__cell--dim'
                      : 'slot__cell';
                  return (
                    <div key={rowIndex} className="slot__cell-slot">
                      <div
                        className={cellClass}
                        data-row={rowIndex}
                        data-col={colIndex}
                        data-symbol={symbol.id}
                        data-winning={isWinning ? 'true' : undefined}
                      >
                        <span aria-hidden="true">{symbol.glyph}</span>
                        <span className="visually-hidden">{symbol.label}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ))}
        </div>

        {!isSpinning && activeWins.length > 0 && (
          <svg
            className="slot__paylines"
            viewBox="0 0 300 300"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {activeWins.map((win) => {
              const coords = PAYLINE_SVG_COORDS[win.paylineId];
              return (
                <line
                  key={win.paylineId}
                  data-payline={win.paylineId}
                  x1={coords.x1}
                  y1={coords.y1}
                  x2={coords.x2}
                  y2={coords.y2}
                />
              );
            })}
          </svg>
        )}
      </div>

      <p
        role="status"
        className={
          !isSpinning && lastResult && lastResult.totalPayout > 0
            ? 'slot__status slot__status--win'
            : 'slot__status'
        }
      >
        {isSpinning ? (
          'Spinning…'
        ) : lastResult === null ? (
          'Select a bet and press Spin.'
        ) : lastResult.totalPayout > 0 ? (
          <>
            <span className="visually-hidden">Spin {spinCount}: </span>
            Won {formatBalance(lastResult.totalPayout, currency)} on{' '}
            {lastResult.wins.length}{' '}
            {lastResult.wins.length === 1 ? 'payline' : 'paylines'}!
            <span className="visually-hidden">
              {' '}
              Winning paylines: {paylineNames}.
            </span>
          </>
        ) : (
          <>
            <span className="visually-hidden">Spin {spinCount}: </span>
            No win. Try again.
          </>
        )}
      </p>

      <div className="slot__hint">
        <span role="status" className="slot__hint-text">
          {showInsufficientFunds ? 'Not enough balance for this bet.' : ''}
        </span>
        {showInsufficientFunds && (
          <button
            type="button"
            className="slot__add-funds"
            aria-haspopup="dialog"
            onClick={() => openSettings?.()}
          >
            Add money
          </button>
        )}
      </div>

      <fieldset className="slot__bets">
        <legend>Bet</legend>
        {BET_PRESETS.map((preset) => (
          <label key={preset}>
            <input
              type="radio"
              name="bet"
              value={preset}
              checked={bet === preset}
              disabled={isSpinning}
              onChange={() => setBet(preset)}
            />
            {preset}
          </label>
        ))}
      </fieldset>

      <button
        type="button"
        className="slot__spin"
        disabled={isSpinning || insufficientBalance}
        aria-busy={isSpinning || undefined}
        onClick={handleSpin}
      >
        {isSpinning ? 'Spinning…' : 'Spin'}
      </button>

      <PaytableDialog ref={paytableRef} bet={bet} currency={currency} />
    </section>
  );
}
