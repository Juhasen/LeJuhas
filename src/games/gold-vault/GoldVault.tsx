import './gold-vault.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useOutletContext } from 'react-router';
import { formatBalance } from '../../lib/formatBalance.ts';
import { createRandomSeed, createRng } from '../../lib/rng.ts';
import { PixiStage } from '../../pixi/PixiStage.tsx';
import { useReducedMotion } from '../../pixi/reducedMotion.ts';
import type { AppShellContext } from '../../shell/shellContext.ts';
import { useWallet } from '../../wallet/walletStore.ts';
import { GOLD_VAULT_ASSETS } from './assets.ts';
import { GoldVaultScene, type JackpotRevealState } from './GoldVaultScene.tsx';
import {
  BET_PRESETS,
  DEFAULT_BET,
  GRID_CELLS,
  JACKPOTS,
  PAYLINES,
  generateGrid,
  respin,
  spin,
  startBonus,
  type BaseSpinResult,
  type BonusState,
  type Cell,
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
} from './reelAnimation.ts';
import { createGoldVaultSounds, type GoldVaultSoundBank } from './sounds.ts';

const INITIAL_GRID: Grid = generateGrid(createRng(7));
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

function resolveBonusJackpotReveal(
  bonus: BonusState,
  isEntry: boolean,
): JackpotId | null {
  if (bonus.grandAwarded) return 'grand';

  const candidates = new Set<JackpotId>();
  if (isEntry) {
    for (const row of bonus.grid) {
      for (const cell of row) {
        if (cell && cell.kind === 'jackpot') {
          candidates.add(cell.jackpot);
        }
      }
    }
  } else {
    for (const [r, c] of bonus.lastNewCells) {
      const cell = bonus.grid[r][c];
      if (cell && cell.kind === 'jackpot') {
        candidates.add(cell.jackpot);
      }
    }
  }

  for (const tier of JACKPOT_TIERS) {
    if (candidates.has(tier)) return tier;
  }
  return null;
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
  const reducedMotion = useReducedMotion();

  const [stageReady, setStageReady] = useState(false);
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
  const [jackpotReveal, setJackpotReveal] = useState<{
    readonly id: number;
    readonly tier: JackpotId;
    readonly amount: number;
  } | null>(null);

  const paytableRef = useRef<HTMLDialogElement>(null);
  const settleTimerRef = useRef<number | null>(null);
  const pendingPayoutRef = useRef<number>(0);
  const soundBankRef = useRef<GoldVaultSoundBank | null>(null);
  const revealSeqRef = useRef(0);

  useEffect(() => {
    const bank = createGoldVaultSounds();
    soundBankRef.current = bank;
    return () => {
      bank.unload();
      soundBankRef.current = null;
    };
  }, []);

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

  const handleReelStop = useCallback(() => {
    soundBankRef.current?.play('reelStop');
  }, []);

  const inBonus = bonus !== null;
  const activeBet = bonus ? bonus.bet : bet;
  const isBusy = isSpinning || isRespinning;
  const insufficientBalance = balance < bet;
  const showInsufficientFunds = !isBusy && !inBonus && insufficientBalance;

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

  function triggerJackpotReveal(tier: JackpotId, betAmount: number) {
    revealSeqRef.current += 1;
    setJackpotReveal({
      id: revealSeqRef.current,
      tier,
      amount: betAmount * JACKPOTS[tier].multiplier,
    });
    soundBankRef.current?.play('jackpotReveal');
  }

  const sceneJackpotReveal = useMemo<JackpotRevealState | null>(
    () =>
      jackpotReveal
        ? {
            id: jackpotReveal.id,
            tier: jackpotReveal.tier,
            amountText: formatBalance(jackpotReveal.amount, currency),
          }
        : null,
    [jackpotReveal, currency],
  );

  function handleSpin() {
    if (!stageReady || isBusy || inBonus || settleTimerRef.current !== null) {
      return;
    }
    if (withdraw(bet) !== 'ok') return;

    const rng = createSpinRng();
    const result = spin(bet, rng);
    const initialBonus = result.triggersBonus
      ? startBonus(result.grid, bet)
      : null;

    pendingPayoutRef.current =
      result.basePayout + (initialBonus ? initialBonus.totalPayout : 0);

    const settleMs = reducedMotion
      ? REDUCED_MOTION_SPIN_MS
      : Math.max(...reelDurationsMs);

    soundBankRef.current?.play('spinStart');
    setJackpotReveal(null);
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
        soundBankRef.current?.play('paylineWin');
      }

      if (initialBonus) {
        if (initialBonus.status === 'ended') {
          if (initialBonus.totalPayout > 0) {
            credit(initialBonus.totalPayout);
          }
          pendingPayoutRef.current = 0;
        }
        soundBankRef.current?.play('bonusTrigger');
        soundBankRef.current?.play('coinLock');
        const revealTier = resolveBonusJackpotReveal(initialBonus, true);
        if (revealTier) {
          triggerJackpotReveal(revealTier, initialBonus.bet);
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

    const settleMs = reducedMotion ? REDUCED_MOTION_SPIN_MS : respinDurationMs;

    soundBankRef.current?.play('respinStart');
    setJackpotReveal(null);
    setIsRespinning(true);
    settleTimerRef.current = window.setTimeout(() => {
      settleTimerRef.current = null;

      if (nextBonus.status === 'ended') {
        if (nextBonus.totalPayout > 0) {
          credit(nextBonus.totalPayout);
        }
        pendingPayoutRef.current = 0;
      }

      if (nextBonus.lastNewCells.length > 0) {
        soundBankRef.current?.play('coinLock');
      }

      const revealTier = resolveBonusJackpotReveal(nextBonus, false);
      if (revealTier) {
        triggerJackpotReveal(revealTier, nextBonus.bet);
      }

      setBonus(nextBonus);
      setIsRespinning(false);
      setStatusSeq((seq) => seq + 1);
    }, settleMs);
  }

  function handleContinue() {
    if (!bonus || bonus.status !== 'ended' || isBusy) return;
    setJackpotReveal(null);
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
    <section
      className={inBonus ? 'vault vault--bonus' : 'vault'}
      data-reduced-motion={reducedMotion ? 'true' : undefined}
      data-jackpot-reveal={jackpotReveal?.tier}
    >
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

      <PixiStage
        ariaLabel={inBonus ? 'Vault Bonus reels' : 'Gold Vault reels'}
        assets={GOLD_VAULT_ASSETS}
        background="#0b0e12"
        loadingLabel="Unlocking Gold Vault…"
        className="vault__stage"
      >
        <GoldVaultScene
          grid={grid}
          bonus={bonus}
          activeWins={activeWins}
          isSpinning={isSpinning}
          isRespinning={isRespinning}
          reelStrips={reelStrips}
          reelDurationsMs={reelDurationsMs}
          spinId={spinId}
          reducedMotion={reducedMotion}
          jackpotReveal={sceneJackpotReveal}
          onReelStop={handleReelStop}
          onReadyChange={setStageReady}
        />
      </PixiStage>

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
          disabled={!stageReady || isSpinning || insufficientBalance}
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
