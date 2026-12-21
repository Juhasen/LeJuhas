import './slot-machine.css';
import { useEffect, useRef, useState } from 'react';
import { Link, useOutletContext } from 'react-router';
import { createSoundBank, type SoundBank } from '../../audio/soundManager.ts';
import { formatBalance } from '../../lib/formatBalance.ts';
import { PixiStage } from '../../pixi/PixiStage.tsx';
import { useReducedMotion } from '../../pixi/reducedMotion.ts';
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
  REDUCED_MOTION_SPIN_MS,
  REEL_DURATIONS_MS,
  REEL_FILLER_COUNTS,
  buildReelStrip,
  getWinningCellKeys,
} from './reelAnimation.ts';
import { SLOT_SOUNDS, SLOT_TEXTURES, type SlotSoundKey } from './slotAssets.ts';
import { SlotScene } from './SlotScene.tsx';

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
  const soundRef = useRef<SoundBank<SlotSoundKey> | null>(null);
  const stopTimersRef = useRef<number[]>([]);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const bank = createSoundBank(SLOT_SOUNDS);
    soundRef.current = bank;
    return () => {
      for (const timer of stopTimersRef.current) window.clearTimeout(timer);
      stopTimersRef.current = [];
      bank.stop();
      bank.unload();
      soundRef.current = null;
    };
  }, []);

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

    const settleMs = reducedMotion
      ? REDUCED_MOTION_SPIN_MS
      : Math.max(...reelDurationsMs);

    const sound = soundRef.current;
    sound?.play('reel-spin');
    const stopTimes = reducedMotion
      ? [REDUCED_MOTION_SPIN_MS]
      : [...reelDurationsMs];
    stopTimersRef.current = stopTimes.map((ms) =>
      window.setTimeout(() => sound?.play('reel-stop'), ms),
    );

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
      sound?.stop('reel-spin');
      if (result.totalPayout > 0) {
        sound?.play('win-bell');
        sound?.play('coin-payout');
      }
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

      <PixiStage
        ariaLabel="Slot machine cabinet"
        assets={SLOT_TEXTURES}
        background="#07040f"
        className="slot__stage"
      >
        <SlotScene
          grid={grid}
          reelStrips={reelStrips}
          isSpinning={isSpinning}
          spinId={spinId}
          activeWins={activeWins}
          reelDurationsMs={reelDurationsMs}
          reducedMotion={reducedMotion}
        />
      </PixiStage>

      <div
        role="group"
        aria-label="Slot machine reels"
        aria-busy={isSpinning || undefined}
        className="visually-hidden"
      >
        {COLUMN_INDICES.map((colIndex) =>
          ROW_INDICES.map((rowIndex) => {
            const symbol = SYMBOL_MAP[grid[rowIndex][colIndex]];
            const isWinning = winningCells.has(`${rowIndex}-${colIndex}`);
            return (
              <span
                key={`${rowIndex}-${colIndex}`}
                data-row={rowIndex}
                data-col={colIndex}
                data-symbol={symbol.id}
                data-winning={isWinning ? 'true' : undefined}
              >
                {symbol.label}{' '}
              </span>
            );
          }),
        )}
      </div>

      <p
        role="status"
        data-testid="slot-status"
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
