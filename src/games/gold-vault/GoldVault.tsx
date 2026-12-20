import './gold-vault.css';
import { useEffect, useRef, useState } from 'react';
import { Link, useOutletContext } from 'react-router';
import { formatBalance, type Currency } from '../../lib/formatBalance.ts';
import { createRandomSeed, createRng } from '../../lib/rng.ts';
import type { AppShellContext } from '../../shell/shellContext.ts';
import { useWallet } from '../../wallet/walletStore.ts';
import {
  BET_PRESETS,
  DEFAULT_BET,
  GRID_CELLS,
  GRID_COLS,
  GRID_ROWS,
  JACKPOTS,
  PAYLINES,
  REGULAR_SYMBOL_MAP,
  generateGrid,
  respin,
  spin,
  startBonus,
  type BaseSpinResult,
  type BonusState,
  type Cell,
  type CoinValue,
  type Grid,
  type JackpotId,
  type PaylineWin,
} from './math.ts';
import { PaytableDialog } from './PaytableDialog.tsx';
import {
  REDUCED_MOTION_SPIN_MS,
  REEL_DURATIONS_MS,
  REEL_FILLER_COUNTS,
  RESPIN_DURATION_MS,
  buildReelStrip,
  getPaylineSvgPoints,
  getWinningCellKeys,
} from './reelAnimation.ts';

const INITIAL_GRID: Grid = generateGrid(createRng(7));
const COLUMN_INDICES = Array.from({ length: GRID_COLS }, (_, i) => i);
const ROW_INDICES = Array.from({ length: GRID_ROWS }, (_, i) => i);
const PAYLINE_LABEL_MAP = Object.fromEntries(
  PAYLINES.map((payline) => [payline.id, payline.label]),
);
const JACKPOT_TIERS: readonly JackpotId[] = ['grand', 'major', 'minor', 'mini'];

function defaultCreateSpinRng(): () => number {
  return createRng(createRandomSeed());
}

function getColumn(grid: Grid, colIndex: number): readonly [Cell, Cell, Cell] {
  return [grid[0][colIndex], grid[1][colIndex], grid[2][colIndex]];
}

function isReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function CoinBadge({
  coin,
  bet,
  currency,
  isFiller = false,
}: {
  coin: CoinValue;
  bet: number;
  currency: Currency;
  isFiller?: boolean;
}) {
  const formatted = formatBalance(bet * coin.multiplier, currency);
  if (coin.kind === 'jackpot') {
    const label = JACKPOTS[coin.jackpot].label;
    return (
      <span
        className={`vault__coin vault__coin--${coin.jackpot}`}
        data-coin-kind="jackpot"
      >
        <span className="vault__coin-tag" aria-hidden="true">
          {label}
        </span>
        {!isFiller && (
          <span className="visually-hidden">
            {label} Jackpot Coin, {formatted}
          </span>
        )}
      </span>
    );
  }
  return (
    <span className="vault__coin vault__coin--cash" data-coin-kind="cash">
      <span className="vault__coin-mult" aria-hidden="true">
        {coin.multiplier}×
      </span>
      {!isFiller && (
        <span className="visually-hidden">Gold Coin, {formatted}</span>
      )}
    </span>
  );
}

export interface GoldVaultProps {
  createSpinRng?: () => () => number;
  onOpenSettings?: () => void;
  reelDurationsMs?: readonly [number, number, number, number, number];
  respinDurationMs?: number;
}

export function GoldVault({
  createSpinRng = defaultCreateSpinRng,
  onOpenSettings,
  reelDurationsMs = REEL_DURATIONS_MS,
  respinDurationMs = RESPIN_DURATION_MS,
}: GoldVaultProps) {
  const outletContext = useOutletContext<AppShellContext | null>();
  const openSettings = onOpenSettings ?? outletContext?.openSettings;

  const balance = useWallet((s) => s.balance);
  const currency = useWallet((s) => s.currency);
  const withdraw = useWallet((s) => s.withdraw);
  const credit = useWallet((s) => s.credit);

  const [bet, setBet] = useState<number>(DEFAULT_BET);
  const [grid, setGrid] = useState<Grid>(INITIAL_GRID);
  const [lastResult, setLastResult] = useState<BaseSpinResult | null>(null);
  const [activeWins, setActiveWins] = useState<readonly PaylineWin[]>([]);
  const [bonus, setBonus] = useState<BonusState | null>(null);
  const [isSpinning, setIsSpinning] = useState(false);
  const [isRespinning, setIsRespinning] = useState(false);
  const [reelStrips, setReelStrips] = useState<
    | readonly [
        readonly Cell[],
        readonly Cell[],
        readonly Cell[],
        readonly Cell[],
        readonly Cell[],
      ]
    | null
  >(null);
  const [spinId, setSpinId] = useState(0);
  const [statusSeq, setStatusSeq] = useState(0);
  const [isPaytableOpen, setIsPaytableOpen] = useState(false);

  const paytableRef = useRef<HTMLDialogElement>(null);
  const settleTimerRef = useRef<number | null>(null);
  const pendingPayoutRef = useRef<number>(0);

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

  const inBonus = bonus !== null;
  const activeBet = bonus ? bonus.bet : bet;
  const isBusy = isSpinning || isRespinning;
  const insufficientBalance = balance < bet;
  const showInsufficientFunds = !isBusy && !inBonus && insufficientBalance;
  const winningCells = getWinningCellKeys(activeWins);

  const wonJackpots = new Set<JackpotId>();
  if (bonus) {
    if (bonus.grandAwarded) wonJackpots.add('grand');
    for (const row of bonus.grid) {
      for (const cell of row) {
        if (cell && cell.kind === 'jackpot') {
          wonJackpots.add(cell.jackpot);
        }
      }
    }
  }

  const newBonusCellKeys = new Set(
    bonus ? bonus.lastNewCells.map(([r, c]) => `${r}-${c}`) : [],
  );

  function handleSpin() {
    if (isBusy || inBonus || settleTimerRef.current !== null) return;
    if (withdraw(bet) !== 'ok') return;

    const rng = createSpinRng();
    const result = spin(bet, rng);
    const initialBonus = result.triggersBonus
      ? startBonus(result.grid, bet)
      : null;

    pendingPayoutRef.current =
      result.basePayout + (initialBonus ? initialBonus.totalPayout : 0);

    const reducedMotion = isReducedMotion();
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

      if (result.basePayout > 0) {
        credit(result.basePayout);
        pendingPayoutRef.current -= result.basePayout;
      }

      if (initialBonus) {
        if (initialBonus.status === 'ended') {
          if (initialBonus.totalPayout > 0) {
            credit(initialBonus.totalPayout);
          }
          pendingPayoutRef.current = 0;
        }
        setBonus(initialBonus);
      }

      setGrid(result.grid);
      setLastResult(result);
      setActiveWins(result.wins);
      setReelStrips(null);
      setIsSpinning(false);
      setStatusSeq((seq) => seq + 1);
    }, settleMs);
  }

  function handleRespin() {
    if (
      !bonus ||
      bonus.status !== 'active' ||
      isBusy ||
      settleTimerRef.current !== null
    ) {
      return;
    }

    const rng = createSpinRng();
    const nextBonus = respin(bonus, rng);
    pendingPayoutRef.current = nextBonus.totalPayout;

    const settleMs = isReducedMotion()
      ? REDUCED_MOTION_SPIN_MS
      : respinDurationMs;

    setIsRespinning(true);
    settleTimerRef.current = window.setTimeout(() => {
      settleTimerRef.current = null;

      if (nextBonus.status === 'ended') {
        if (nextBonus.totalPayout > 0) {
          credit(nextBonus.totalPayout);
        }
        pendingPayoutRef.current = 0;
      }

      setBonus(nextBonus);
      setIsRespinning(false);
      setStatusSeq((seq) => seq + 1);
    }, settleMs);
  }

  function handleContinue() {
    if (!bonus || bonus.status !== 'ended' || isBusy) return;
    setBonus(null);
    setActiveWins([]);
    setLastResult(null);
  }

  const paylineNames = lastResult
    ? lastResult.wins
        .map((win) => PAYLINE_LABEL_MAP[win.paylineId] ?? win.paylineId)
        .join(', ')
    : '';

  const statusIsWin =
    !isBusy && (inBonus || (lastResult !== null && lastResult.basePayout > 0));

  return (
    <section className={inBonus ? 'vault vault--bonus' : 'vault'}>
      <div className="slot__header">
        <Link to="/">Back to Lobby</Link>
        <div className="slot__header-row">
          <h1>Gold Vault</h1>
          <button
            type="button"
            className="slot__paytable-trigger"
            aria-haspopup="dialog"
            onClick={() => {
              setIsPaytableOpen(true);
              paytableRef.current?.showModal();
            }}
          >
            Paytable
          </button>
        </div>
      </div>

      <section className="vault__jackpots" aria-label="Fixed jackpots">
        {JACKPOT_TIERS.map((tierId) => {
          const tier = JACKPOTS[tierId];
          const isWon = wonJackpots.has(tierId);
          return (
            <div
              key={tierId}
              className={`vault__jackpot vault__jackpot--${tierId}${isWon ? ' vault__jackpot--won' : ''}`}
              data-jackpot={tierId}
              data-won={isWon ? 'true' : undefined}
            >
              <span className="vault__jackpot-name">{tier.label}</span>
              <span className="vault__jackpot-amount">
                {formatBalance(activeBet * tier.multiplier, currency)}
              </span>
            </div>
          );
        })}
      </section>

      {inBonus && (
        <section className="vault__bonus-hud" aria-label="Vault Bonus status">
          <span>
            Respins left: <strong>{bonus.respinsLeft}</strong>
          </span>
          <span>
            Locked Coins:{' '}
            <strong>
              {bonus.filledCount}/{GRID_CELLS}
            </strong>
          </span>
          <span>
            Bonus total:{' '}
            <strong className="vault__hud-total">
              {formatBalance(bonus.totalPayout, currency)}
            </strong>
          </span>
        </section>
      )}

      <div className="vault__grid-frame">
        <div
          className="vault__grid"
          role="group"
          aria-label={inBonus ? 'Vault Bonus reels' : 'Gold Vault reels'}
          aria-busy={isBusy || undefined}
        >
          {inBonus
            ? COLUMN_INDICES.map((colIndex) => (
                <div
                  key={colIndex}
                  className="vault__reel"
                  data-reel={colIndex}
                >
                  {ROW_INDICES.map((rowIndex) => {
                    const lockedCoin = bonus.grid[rowIndex][colIndex];
                    const isNew = newBonusCellKeys.has(
                      `${rowIndex}-${colIndex}`,
                    );
                    return (
                      <div key={rowIndex} className="vault__cell-slot">
                        {lockedCoin ? (
                          <div
                            className={`vault__cell vault__cell--coin vault__cell--locked${isNew ? ' vault__cell--new' : ''}`}
                            data-cell=""
                            data-row={rowIndex}
                            data-col={colIndex}
                            data-locked="true"
                          >
                            <CoinBadge
                              coin={lockedCoin}
                              bet={bonus.bet}
                              currency={currency}
                            />
                          </div>
                        ) : (
                          <div
                            className={`vault__cell vault__cell--empty${isRespinning ? ' vault__cell--respinning' : ''}`}
                            data-cell=""
                            data-row={rowIndex}
                            data-col={colIndex}
                          >
                            <span className="visually-hidden">Empty slot</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))
            : COLUMN_INDICES.map((colIndex) => (
                <div
                  key={colIndex}
                  className="vault__reel"
                  data-reel={colIndex}
                >
                  {isSpinning && reelStrips ? (
                    <div
                      key={`${colIndex}-${spinId}`}
                      className={`vault__reel-strip vault__reel-strip--col-${colIndex}`}
                      style={{
                        animationDuration: `${reelDurationsMs[colIndex]}ms`,
                      }}
                    >
                      {reelStrips[colIndex].map((cell, itemIndex) => {
                        const isFiller =
                          itemIndex >= GRID_ROWS &&
                          itemIndex < reelStrips[colIndex].length - GRID_ROWS;
                        return (
                          <div
                            key={itemIndex}
                            className="vault__cell-slot"
                            aria-hidden={isFiller || undefined}
                          >
                            {cell.kind === 'coin' ? (
                              <div
                                className="vault__cell vault__cell--coin"
                                data-cell=""
                              >
                                <CoinBadge
                                  coin={cell.coin}
                                  bet={bet}
                                  currency={currency}
                                  isFiller={isFiller}
                                />
                              </div>
                            ) : (
                              <div
                                className="vault__cell"
                                data-cell=""
                                data-symbol={cell.symbol}
                              >
                                <span aria-hidden="true">
                                  {REGULAR_SYMBOL_MAP[cell.symbol].glyph}
                                </span>
                                {!isFiller && (
                                  <span className="visually-hidden">
                                    {REGULAR_SYMBOL_MAP[cell.symbol].label}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    ROW_INDICES.map((rowIndex) => {
                      const cell = grid[rowIndex][colIndex];
                      const isWinning = winningCells.has(
                        `${rowIndex}-${colIndex}`,
                      );
                      const dimClass =
                        activeWins.length > 0 && !isWinning
                          ? ' vault__cell--dim'
                          : '';
                      if (cell.kind === 'coin') {
                        return (
                          <div key={rowIndex} className="vault__cell-slot">
                            <div
                              className={`vault__cell vault__cell--coin${dimClass}`}
                              data-cell=""
                              data-row={rowIndex}
                              data-col={colIndex}
                              data-symbol="coin"
                            >
                              <CoinBadge
                                coin={cell.coin}
                                bet={bet}
                                currency={currency}
                              />
                            </div>
                          </div>
                        );
                      }
                      const symbol = REGULAR_SYMBOL_MAP[cell.symbol];
                      return (
                        <div key={rowIndex} className="vault__cell-slot">
                          <div
                            className={`vault__cell${isWinning ? ' vault__cell--win' : dimClass}`}
                            data-cell=""
                            data-row={rowIndex}
                            data-col={colIndex}
                            data-symbol={symbol.id}
                            data-winning={isWinning ? 'true' : undefined}
                          >
                            <span aria-hidden="true">{symbol.glyph}</span>
                            <span className="visually-hidden">
                              {symbol.label}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              ))}
        </div>

        {!inBonus && !isSpinning && activeWins.length > 0 && (
          <svg
            className="vault__paylines"
            viewBox="0 0 500 300"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {activeWins.map((win) => (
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
          statusIsWin ? 'slot__status slot__status--win' : 'slot__status'
        }
      >
        {isSpinning ? (
          'Spinning…'
        ) : isRespinning ? (
          'Respinning vault…'
        ) : inBonus ? (
          bonus.status === 'ended' ? (
            <>
              <span className="visually-hidden">Update {statusSeq}: </span>
              {bonus.grandAwarded
                ? `Vault Bonus complete! Grand Jackpot awarded! Total win: ${formatBalance(bonus.totalPayout, currency)}.`
                : `Vault Bonus complete! Locked ${bonus.filledCount} of ${GRID_CELLS} Coins for ${formatBalance(bonus.totalPayout, currency)}.`}
            </>
          ) : bonus.respinCount === 0 ? (
            <>
              <span className="visually-hidden">Update {statusSeq}: </span>
              Vault Bonus triggered with {bonus.filledCount} Coins!{' '}
              {bonus.respinsLeft} Respins remaining.
            </>
          ) : bonus.lastNewCells.length > 0 ? (
            <>
              <span className="visually-hidden">
                Respin {bonus.respinCount}:{' '}
              </span>
              Locked {bonus.lastNewCells.length} new{' '}
              {bonus.lastNewCells.length === 1 ? 'Coin' : 'Coins'}! Respins
              reset to {bonus.respinsLeft}. Bonus total:{' '}
              {formatBalance(bonus.totalPayout, currency)}.
            </>
          ) : (
            <>
              <span className="visually-hidden">
                Respin {bonus.respinCount}:{' '}
              </span>
              No new Coins. {bonus.respinsLeft}{' '}
              {bonus.respinsLeft === 1 ? 'Respin' : 'Respins'} remaining.
            </>
          )
        ) : lastResult === null ? (
          'Select a bet and press Spin.'
        ) : lastResult.basePayout > 0 ? (
          <>
            <span className="visually-hidden">Spin {statusSeq}: </span>
            Won {formatBalance(lastResult.basePayout, currency)} on{' '}
            {lastResult.wins.length}{' '}
            {lastResult.wins.length === 1 ? 'payline' : 'paylines'}!
            <span className="visually-hidden">
              {' '}
              Winning paylines: {paylineNames}.
            </span>
          </>
        ) : (
          <>
            <span className="visually-hidden">Spin {statusSeq}: </span>
            No win. Try again.
          </>
        )}
      </p>

      {inBonus && bonus.status === 'ended' && (
        <section
          role="region"
          aria-label="Vault Bonus summary"
          className="vault__summary"
        >
          <h2>Vault Bonus Complete</h2>
          <dl className="vault__summary-list">
            <div>
              <dt>Locked Coins</dt>
              <dd>
                {bonus.filledCount}/{GRID_CELLS}
              </dd>
            </div>
            <div>
              <dt>Coin subtotal</dt>
              <dd>{formatBalance(bonus.coinPayout, currency)}</dd>
            </div>
            {bonus.grandAwarded && (
              <div className="vault__summary-grand">
                <dt>Grand Jackpot</dt>
                <dd>
                  {formatBalance(
                    bonus.bet * JACKPOTS.grand.multiplier,
                    currency,
                  )}
                </dd>
              </div>
            )}
            <div className="vault__summary-total">
              <dt>Total bonus win</dt>
              <dd>{formatBalance(bonus.totalPayout, currency)}</dd>
            </div>
          </dl>
          <button type="button" className="slot__spin" onClick={handleContinue}>
            Continue
          </button>
        </section>
      )}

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
              checked={activeBet === preset}
              disabled={isBusy || inBonus}
              onChange={() => setBet(preset)}
            />
            {preset}
          </label>
        ))}
      </fieldset>

      {!inBonus && (
        <button
          type="button"
          className="slot__spin"
          disabled={isSpinning || insufficientBalance}
          aria-busy={isSpinning || undefined}
          onClick={handleSpin}
        >
          {isSpinning ? 'Spinning…' : 'Spin'}
        </button>
      )}

      {inBonus && bonus.status === 'active' && (
        <button
          type="button"
          className="slot__spin vault__respin"
          disabled={isRespinning}
          aria-busy={isRespinning || undefined}
          onClick={handleRespin}
        >
          {isRespinning ? 'Respinning…' : 'Respin'}
        </button>
      )}

      <PaytableDialog
        ref={paytableRef}
        bet={activeBet}
        currency={currency}
        open={isPaytableOpen}
        onClose={() => setIsPaytableOpen(false)}
      />
    </section>
  );
}
