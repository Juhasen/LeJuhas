import { extend, useApplication, useTick } from '@pixi/react';
import {
  Assets,
  Container,
  Graphics,
  Sprite,
  Text,
  Texture,
  type TextStyleOptions,
} from 'pixi.js';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';
import {
  COIN_SPRITE_ALIASES,
  SYMBOL_SPRITE_ALIASES,
  VAULT_SPRITE_ALIASES,
} from './assets.ts';
import {
  GRID_COLS,
  GRID_ROWS,
  INITIAL_RESPINS,
  JACKPOTS,
  type BonusState,
  type Cell,
  type CoinValue,
  type Grid,
  type JackpotId,
  type PaylineWin,
} from './math.ts';
import { getWinningCellKeys } from './reelAnimation.ts';

extend({ Container, Graphics, Sprite, Text });

export const BOARD_W = 1000;
export const BOARD_H = 625;
const WELL_X = 42;
const WELL_Y = 74;
const WELL_W = 916;
const WELL_H = 517;
const COL_W = WELL_W / GRID_COLS;
const ROW_H = WELL_H / GRID_ROWS;
const SYMBOL_SIZE = 138;
const COIN_SIZE = 134;
const LOCK_SIZE = 152;

const SPARK_POOL_SIZE = 36;
const SLAM_DURATION_MS = 240;
const SHAKE_DURATION_MS = 140;
const RESPIN_PULSE_DURATION_MS = 420;
const JACKPOT_REVEAL_DURATION_MS = 1800;

const COLUMN_INDICES = [0, 1, 2, 3, 4] as const;
const ROW_INDICES = [0, 1, 2] as const;
const SPARK_INDICES = Array.from({ length: SPARK_POOL_SIZE }, (_, i) => i);
const PIP_INDICES = Array.from({ length: INITIAL_RESPINS }, (_, i) => i);

const COIN_MULT_STYLE: TextStyleOptions = {
  fontFamily: 'system-ui, -apple-system, Segoe UI, sans-serif',
  fontSize: 34,
  fontWeight: '800',
  fill: '#1b1204',
  stroke: { color: '#fff3c4', width: 4 },
};

const COIN_JACKPOT_STYLE: TextStyleOptions = {
  fontFamily: 'system-ui, -apple-system, Segoe UI, sans-serif',
  fontSize: 24,
  fontWeight: '900',
  fill: '#1b1204',
  stroke: { color: '#fff3c4', width: 4 },
  letterSpacing: 1,
};

const RESPIN_LABEL_STYLE: TextStyleOptions = {
  fontFamily: 'system-ui, -apple-system, Segoe UI, sans-serif',
  fontSize: 18,
  fontWeight: '800',
  fill: '#f2c14e',
  letterSpacing: 2,
};

const REVEAL_TITLE_STYLE: TextStyleOptions = {
  fontFamily: 'system-ui, -apple-system, Segoe UI, sans-serif',
  fontSize: 36,
  fontWeight: '900',
  fill: '#fff0b3',
  stroke: { color: '#3b2404', width: 6 },
  letterSpacing: 2,
};

const REVEAL_AMOUNT_STYLE: TextStyleOptions = {
  fontFamily: 'system-ui, -apple-system, Segoe UI, sans-serif',
  fontSize: 46,
  fontWeight: '900',
  fill: '#f2c14e',
  stroke: { color: '#1a1002', width: 6 },
};

export interface JackpotRevealState {
  readonly id: number;
  readonly tier: JackpotId;
  readonly amountText: string;
}

export interface GoldVaultSceneProps {
  grid: Grid;
  bonus: BonusState | null;
  activeWins: readonly PaylineWin[];
  isSpinning: boolean;
  isRespinning: boolean;
  reelStrips:
    | readonly [
        readonly Cell[],
        readonly Cell[],
        readonly Cell[],
        readonly Cell[],
        readonly Cell[],
      ]
    | null;
  reelDurationsMs: readonly [number, number, number, number, number];
  spinId: number;
  reducedMotion: boolean;
  jackpotReveal: JackpotRevealState | null;
  onReelStop?: (colIndex: number) => void;
  onReadyChange?: (ready: boolean) => void;
}

interface SparkParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  scale: number;
  rotationSpeed: number;
}

function getTexture(alias: string): Texture {
  return Assets.get<Texture>(alias) ?? Texture.EMPTY;
}

function getCoinTexture(coin: CoinValue): Texture {
  if (coin.kind === 'jackpot') {
    return getTexture(COIN_SPRITE_ALIASES[coin.jackpot]);
  }
  return getTexture(COIN_SPRITE_ALIASES.cash);
}

function getCoinLabel(coin: CoinValue): string {
  return coin.kind === 'jackpot'
    ? JACKPOTS[coin.jackpot].label.toUpperCase()
    : `${coin.multiplier}×`;
}

function cellCenterX(col: number): number {
  return WELL_X + col * COL_W + COL_W / 2;
}

function cellCenterY(row: number): number {
  return WELL_Y + row * ROW_H + ROW_H / 2;
}

function evaluateSlamScale(progress: number): number {
  if (progress >= 1) return 1;
  if (progress < 0.55) {
    const t = progress / 0.55;
    return 1.45 - 0.53 * (t * t);
  }
  const t = (progress - 0.55) / 0.45;
  return 0.92 + 0.08 * t;
}

function CellVisual({ cell }: { cell: Cell }) {
  if (cell.kind === 'coin') {
    const isJackpot = cell.coin.kind === 'jackpot';
    return (
      <>
        <pixiSprite
          texture={getCoinTexture(cell.coin)}
          anchor={0.5}
          width={COIN_SIZE}
          height={COIN_SIZE}
        />
        <pixiText
          text={getCoinLabel(cell.coin)}
          anchor={0.5}
          style={isJackpot ? COIN_JACKPOT_STYLE : COIN_MULT_STYLE}
        />
      </>
    );
  }

  return (
    <pixiSprite
      texture={getTexture(SYMBOL_SPRITE_ALIASES[cell.symbol])}
      anchor={0.5}
      width={SYMBOL_SIZE}
      height={SYMBOL_SIZE}
    />
  );
}

export function GoldVaultScene({
  grid,
  bonus,
  activeWins,
  isSpinning,
  isRespinning,
  reelStrips,
  reelDurationsMs,
  spinId,
  reducedMotion,
  jackpotReveal,
  onReelStop,
  onReadyChange,
}: GoldVaultSceneProps) {
  const { app } = useApplication();
  const inBonus = bonus !== null;

  const rootRef = useRef<Container>(null);
  const reelsContainerRef = useRef<Container>(null);
  const maskRef = useRef<Graphics>(null);
  const stripRefs = useRef<(Container | null)[]>([
    null,
    null,
    null,
    null,
    null,
  ]);
  const winCellRefs = useRef<Map<string, Container>>(new Map());
  const lockedCellRefs = useRef<Map<string, Container>>(new Map());
  const emptyGleamRefs = useRef<Map<string, Graphics>>(new Map());
  const pipRefs = useRef<(Graphics | null)[]>([null, null, null]);
  const revealRef = useRef<Container>(null);
  const sparkRefs = useRef<(Sprite | null)[]>(
    Array.from({ length: SPARK_POOL_SIZE }, () => null),
  );

  const lastScreenRef = useRef({ w: 0, h: 0 });
  const baseLayoutRef = useRef({ scale: 1, offsetX: 0, offsetY: 0 });

  const activeSpinIdRef = useRef<number | null>(null);
  const spinStartMsRef = useRef(0);
  const firedStopsRef = useRef<Set<number>>(new Set());
  const slamStartMsRef = useRef<number | null>(null);
  const slamKeysRef = useRef<Set<string>>(new Set());
  const shakeStartMsRef = useRef<number | null>(null);
  const respinPulseStartMsRef = useRef<number | null>(null);
  const revealStartMsRef = useRef<number | null>(null);
  const lastRevealIdRef = useRef<number | null>(null);
  const reducedMotionRef = useRef(reducedMotion);
  const animClockRef = useRef(0);

  const sparkPoolRef = useRef<SparkParticle[]>(
    Array.from({ length: SPARK_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      age: 0,
      life: 0,
      scale: 0.4,
      rotationSpeed: 0,
    })),
  );

  const winningCells = useMemo(
    () => getWinningCellKeys(activeWins),
    [activeWins],
  );

  const emitSparks = useCallback(
    (cx: number, cy: number, count: number, speed = 150) => {
      if (reducedMotion) return;
      const pool = sparkPoolRef.current;
      let spawned = 0;
      for (let i = 0; i < pool.length && spawned < count; i++) {
        if (pool[i].active) continue;
        const angle = (Math.PI * 2 * spawned) / Math.max(1, count) + i * 0.37;
        const mag = speed * (0.55 + ((i * 29) % 10) / 15);
        pool[i].active = true;
        pool[i].x = cx;
        pool[i].y = cy;
        pool[i].vx = Math.cos(angle) * mag;
        pool[i].vy = Math.sin(angle) * mag - 25;
        pool[i].age = 0;
        pool[i].life = 0.42 + ((i * 13) % 7) * 0.05;
        pool[i].scale = 0.42 + ((i * 17) % 5) * 0.1;
        pool[i].rotationSpeed = (i % 2 === 0 ? 1 : -1) * 3.5;
        spawned++;
      }
    },
    [reducedMotion],
  );

  const applyLayout = useCallback((screenW: number, screenH: number) => {
    const root = rootRef.current;
    if (!root || screenW <= 0 || screenH <= 0) return;
    const scale = Math.min(screenW / BOARD_W, screenH / BOARD_H);
    const offsetX = (screenW - BOARD_W * scale) / 2;
    const offsetY = (screenH - BOARD_H * scale) / 2;
    baseLayoutRef.current = { scale, offsetX, offsetY };
    lastScreenRef.current = { w: screenW, h: screenH };
    root.scale?.set?.(scale);
    root.position?.set?.(offsetX, offsetY);
  }, []);

  // Signal parent that PixiStage has finished loading assets and mounted scene
  useEffect(() => {
    onReadyChange?.(true);
    return () => onReadyChange?.(false);
  }, [onReadyChange]);

  // Responsive layout subscription on renderer resize
  useEffect(() => {
    if (app?.screen) {
      applyLayout(app.screen.width, app.screen.height);
    }
    const renderer = app?.renderer as
      | {
          on?: (event: string, fn: () => void) => void;
          off?: (event: string, fn: () => void) => void;
        }
      | undefined;
    if (typeof renderer?.on !== 'function') return;

    const handleResize = () => {
      if (app?.screen) {
        applyLayout(app.screen.width, app.screen.height);
      }
    };
    renderer.on('resize', handleResize);
    return () => {
      renderer.off?.('resize', handleResize);
    };
  }, [app, applyLayout]);

  // Attach graphics mask to base reel columns container
  useEffect(() => {
    const reels = reelsContainerRef.current;
    const mask = maskRef.current;
    if (!reels || !mask) return;
    reels.mask = mask;
    return () => {
      reels.mask = null;
    };
  }, [inBonus]);

  // Synchronously initialize per-spin timing before useTick registers/runs
  useLayoutEffect(() => {
    if (!inBonus && isSpinning && reelStrips && !reducedMotion) {
      if (activeSpinIdRef.current !== spinId) {
        activeSpinIdRef.current = spinId;
        spinStartMsRef.current = performance.now();
        firedStopsRef.current.clear();
      }
    } else if (!isSpinning) {
      activeSpinIdRef.current = null;
    }
  }, [inBonus, isSpinning, reelStrips, spinId, reducedMotion]);

  // Keep reducedMotionRef in sync synchronously without triggering reveal replay
  useLayoutEffect(() => {
    reducedMotionRef.current = reducedMotion;
  }, [reducedMotion]);

  // Reset winning cell scales whenever reducedMotion toggles on or wins clear
  useEffect(() => {
    if (reducedMotion || isSpinning || activeWins.length === 0 || inBonus) {
      for (const [, node] of winCellRefs.current) {
        node.scale?.set?.(1);
      }
    }
  }, [reducedMotion, isSpinning, activeWins.length, inBonus]);

  // Clear all in-flight motion (shake, slam, pip pulse, sparks) when reducedMotion turns on
  useEffect(() => {
    if (!reducedMotion) return;
    shakeStartMsRef.current = null;
    slamStartMsRef.current = null;
    respinPulseStartMsRef.current = null;
    rootRef.current?.position?.set?.(
      baseLayoutRef.current.offsetX,
      baseLayoutRef.current.offsetY,
    );
    for (const [, node] of lockedCellRefs.current) {
      node.scale?.set?.(1);
    }
    for (const pip of pipRefs.current) {
      pip?.scale?.set?.(1);
    }
    const pool = sparkPoolRef.current;
    for (let i = 0; i < SPARK_POOL_SIZE; i++) {
      pool[i].active = false;
      const sprite = sparkRefs.current[i];
      if (sprite) sprite.visible = false;
    }
  }, [reducedMotion]);

  // Emit sparks when base payline wins settle
  useEffect(() => {
    if (inBonus || isSpinning || activeWins.length === 0 || reducedMotion) {
      return;
    }
    const seen = new Set<string>();
    for (const win of activeWins) {
      for (const [r, c] of win.positions) {
        const key = `${r}-${c}`;
        if (seen.has(key)) continue;
        seen.add(key);
        emitSparks(cellCenterX(c), cellCenterY(r), 4, 130);
      }
    }
  }, [activeWins, inBonus, isSpinning, reducedMotion, emitSparks]);

  // Trigger coin slam, micro-shake, sparks, and respin pip pulse on bonus entry / new locks
  useEffect(() => {
    if (!bonus) {
      slamStartMsRef.current = null;
      slamKeysRef.current.clear();
      shakeStartMsRef.current = null;
      respinPulseStartMsRef.current = null;
      return;
    }

    const keys = new Set<string>();
    if (bonus.respinCount === 0) {
      for (let r = 0; r < GRID_ROWS; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
          if (bonus.grid[r][c] !== null) {
            keys.add(`${r}-${c}`);
          }
        }
      }
    } else {
      for (const [r, c] of bonus.lastNewCells) {
        keys.add(`${r}-${c}`);
      }
    }

    if (keys.size > 0 && !reducedMotion) {
      slamKeysRef.current = keys;
      slamStartMsRef.current = performance.now();
      shakeStartMsRef.current = performance.now();
      if (bonus.respinsLeft === INITIAL_RESPINS) {
        respinPulseStartMsRef.current = performance.now();
      }
      for (const key of keys) {
        const [rStr, cStr] = key.split('-');
        emitSparks(cellCenterX(Number(cStr)), cellCenterY(Number(rStr)), 5);
      }
    }
  }, [bonus, reducedMotion, emitSparks]);

  // Track jackpot reveal animation lifecycle strictly once per unique reveal id
  const revealId = jackpotReveal?.id ?? null;
  useEffect(() => {
    if (revealId === null) {
      revealStartMsRef.current = null;
      lastRevealIdRef.current = null;
      return;
    }
    if (lastRevealIdRef.current === revealId) return;
    lastRevealIdRef.current = revealId;
    revealStartMsRef.current = performance.now();
    if (!reducedMotionRef.current) {
      emitSparks(BOARD_W / 2, BOARD_H / 2, 18, 220);
    }
  }, [revealId, emitSparks]);

  useTick((ticker) => {
    const dtSec = Math.min(0.05, ticker.deltaMS / 1000);
    animClockRef.current += dtSec;
    const now = performance.now();

    // Responsive fallback check in case resize event wasn't emitted
    if (
      app?.screen &&
      (app.screen.width !== lastScreenRef.current.w ||
        app.screen.height !== lastScreenRef.current.h)
    ) {
      applyLayout(app.screen.width, app.screen.height);
    }

    // Damped micro-shake on vault root container
    const root = rootRef.current;
    if (root && shakeStartMsRef.current !== null && !reducedMotion) {
      const elapsed = now - shakeStartMsRef.current;
      if (elapsed >= SHAKE_DURATION_MS) {
        shakeStartMsRef.current = null;
        root.position?.set?.(
          baseLayoutRef.current.offsetX,
          baseLayoutRef.current.offsetY,
        );
      } else {
        const damp = 1 - elapsed / SHAKE_DURATION_MS;
        const dx = Math.sin(elapsed * 0.19) * 3 * damp;
        const dy = Math.cos(elapsed * 0.23) * 3 * damp;
        root.position?.set?.(
          baseLayoutRef.current.offsetX + dx * baseLayoutRef.current.scale,
          baseLayoutRef.current.offsetY + dy * baseLayoutRef.current.scale,
        );
      }
    }

    // Base spin reel strips
    if (!inBonus && isSpinning && reelStrips && !reducedMotion) {
      if (activeSpinIdRef.current !== spinId) {
        activeSpinIdRef.current = spinId;
        spinStartMsRef.current = now;
        firedStopsRef.current.clear();
      }
      const elapsed = now - spinStartMsRef.current;
      for (let col = 0; col < GRID_COLS; col++) {
        const strip = stripRefs.current[col];
        const dur = Math.max(1, reelDurationsMs[col]);
        const p = Math.min(1, Math.max(0, elapsed / dur));
        if (strip) {
          const eased = 1 - (1 - p) ** 3;
          const bounce =
            p > 0.88 && p < 1
              ? Math.sin(((p - 0.88) / 0.12) * Math.PI) * 10
              : 0;
          const startY = -(reelStrips[col].length - GRID_ROWS) * ROW_H;
          strip.y = startY * (1 - eased) + bounce;
        }
        if (p >= 1 && !firedStopsRef.current.has(col)) {
          firedStopsRef.current.add(col);
          onReelStop?.(col);
        }
      }
    }

    // Winning cell gentle pulse
    if (!inBonus && !isSpinning && activeWins.length > 0 && !reducedMotion) {
      const pulse = 1 + Math.sin(animClockRef.current * 6.5) * 0.055;
      for (const [, node] of winCellRefs.current) {
        node.scale?.set?.(pulse);
      }
    }

    // Hold-and-Win locked coin slam animation
    if (inBonus && slamStartMsRef.current !== null && !reducedMotion) {
      const progress = (now - slamStartMsRef.current) / SLAM_DURATION_MS;
      const scale = evaluateSlamScale(progress);
      for (const key of slamKeysRef.current) {
        const node = lockedCellRefs.current.get(key);
        node?.scale?.set?.(scale);
      }
      if (progress >= 1) {
        slamStartMsRef.current = null;
      }
    }

    // Hold-and-Win respin counter pip pulse
    if (inBonus && respinPulseStartMsRef.current !== null && !reducedMotion) {
      const progress =
        (now - respinPulseStartMsRef.current) / RESPIN_PULSE_DURATION_MS;
      const scale = progress >= 1 ? 1 : 1 + Math.sin(progress * Math.PI) * 0.32;
      for (const pip of pipRefs.current) {
        pip?.scale?.set?.(scale);
      }
      if (progress >= 1) {
        respinPulseStartMsRef.current = null;
      }
    }

    // Hold-and-Win empty chamber sweeping gleam during respin
    if (inBonus && isRespinning && !reducedMotion) {
      const gleamAlpha = 0.22 + (Math.sin(animClockRef.current * 14) + 1) * 0.2;
      for (const [, g] of emptyGleamRefs.current) {
        g.alpha = gleamAlpha;
      }
    }

    // Fixed Jackpot reveal crest animation + auto-clear after ~1.8s
    const revealNode = revealRef.current;
    if (revealNode && revealStartMsRef.current !== null) {
      const elapsed = now - revealStartMsRef.current;
      if (elapsed >= JACKPOT_REVEAL_DURATION_MS) {
        revealNode.visible = false;
      } else {
        revealNode.visible = true;
        if (reducedMotion) {
          revealNode.scale?.set?.(1);
          revealNode.alpha = 1;
        } else {
          const inP = Math.min(1, elapsed / 240);
          const scale = 0.72 + 0.28 * (1 - (1 - inP) ** 3);
          const outAlpha =
            elapsed > JACKPOT_REVEAL_DURATION_MS - 260
              ? (JACKPOT_REVEAL_DURATION_MS - elapsed) / 260
              : 1;
          revealNode.scale?.set?.(scale);
          revealNode.alpha = Math.max(0, Math.min(1, outAlpha));
        }
      }
    }

    // Pooled spark particles (zero per-frame allocations)
    const pool = sparkPoolRef.current;
    for (let i = 0; i < SPARK_POOL_SIZE; i++) {
      const p = pool[i];
      const sprite = sparkRefs.current[i];
      if (!sprite) continue;
      if (!p.active) {
        sprite.visible = false;
        continue;
      }
      p.age += dtSec;
      if (p.age >= p.life) {
        p.active = false;
        sprite.visible = false;
        continue;
      }
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      p.vy += 180 * dtSec;
      const remain = 1 - p.age / p.life;
      sprite.visible = true;
      sprite.x = p.x;
      sprite.y = p.y;
      sprite.alpha = remain;
      sprite.scale?.set?.(p.scale * (0.65 + remain * 0.55));
      sprite.rotation += p.rotationSpeed * dtSec;
    }
  });

  const drawMask = useCallback((g: Graphics) => {
    g.clear();
    g.rect(WELL_X, WELL_Y, WELL_W, WELL_H);
    g.fill(0xffffff);
  }, []);

  const drawPaylines = useCallback(
    (g: Graphics) => {
      g.clear();
      if (inBonus || isSpinning || activeWins.length === 0) return;

      for (const win of activeWins) {
        const pts = win.positions.map(([r, c]) => ({
          x: cellCenterX(c),
          y: cellCenterY(r),
        }));
        if (pts.length < 2) continue;

        // Outer soft gold glow
        g.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
        g.stroke({
          width: 14,
          color: 0xf2c14e,
          alpha: 0.32,
          cap: 'round',
          join: 'round',
        });

        // Main bullion line
        g.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
        g.stroke({
          width: 6,
          color: 0xf2c14e,
          alpha: 0.95,
          cap: 'round',
          join: 'round',
        });

        // Specular core
        g.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
        g.stroke({
          width: 2.5,
          color: 0xfff0b3,
          alpha: 1,
          cap: 'round',
          join: 'round',
        });
      }
    },
    [activeWins, inBonus, isSpinning],
  );

  const drawEmptyChamber = useCallback((g: Graphics) => {
    g.clear();
    g.roundRect(-72, -68, 144, 136, 16);
    g.fill({ color: 0x0b0e12, alpha: 0.85 });
    g.stroke({ width: 2, color: 0x2d3744, alpha: 0.9 });
  }, []);

  const drawEmptyGleam = useCallback((g: Graphics) => {
    g.clear();
    g.roundRect(-64, -60, 128, 120, 12);
    g.stroke({ width: 3, color: 0xf2c14e, alpha: 0.85 });
  }, []);

  const drawRevealBanner = useCallback((g: Graphics) => {
    g.clear();
    g.roundRect(-270, -86, 540, 172, 22);
    g.fill({ color: 0x10161e, alpha: 0.94 });
    g.stroke({ width: 5, color: 0xf2c14e, alpha: 1 });
    g.roundRect(-258, -74, 516, 148, 16);
    g.stroke({ width: 2, color: 0xfff0b3, alpha: 0.65 });
  }, []);

  const bgTexture = getTexture(
    inBonus ? VAULT_SPRITE_ALIASES.bonusBg : VAULT_SPRITE_ALIASES.bg,
  );
  const lockTexture = getTexture(VAULT_SPRITE_ALIASES.lockFrame);
  const sparkTexture = getTexture(VAULT_SPRITE_ALIASES.spark);

  return (
    <pixiContainer ref={rootRef}>
      {/* Vault steel door / open bullion backdrop */}
      <pixiSprite
        texture={bgTexture}
        x={0}
        y={0}
        width={BOARD_W}
        height={BOARD_H}
      />

      {/* In-vault 3-pip Respin indicator bar in top bezel during Hold-and-Win */}
      {inBonus && (
        <pixiContainer x={BOARD_W / 2} y={38}>
          <pixiText
            text="RESPINS"
            anchor={{ x: 1, y: 0.5 }}
            x={-28}
            y={0}
            style={RESPIN_LABEL_STYLE}
          />
          {PIP_INDICES.map((pipIdx) => {
            const active = pipIdx < bonus.respinsLeft;
            return (
              <pixiGraphics
                key={pipIdx}
                ref={(node: Graphics | null) => {
                  pipRefs.current[pipIdx] = node;
                }}
                x={pipIdx * 34}
                y={0}
                draw={(g: Graphics) => {
                  g.clear();
                  g.circle(0, 0, 11);
                  g.fill(active ? 0xf2c14e : 0x1c232b);
                  g.stroke({
                    width: 2.5,
                    color: active ? 0xfff0b3 : 0x5d6e82,
                  });
                }}
              />
            );
          })}
        </pixiContainer>
      )}

      {/* Base mode 5x3 reels and chamber well mask */}
      {!inBonus && (
        <>
          <pixiGraphics label="reel-mask" ref={maskRef} draw={drawMask} />
          <pixiContainer ref={reelsContainerRef}>
            {isSpinning && reelStrips && !reducedMotion
              ? COLUMN_INDICES.map((colIndex) => {
                  const strip = reelStrips[colIndex];
                  const initialY = -(strip.length - GRID_ROWS) * ROW_H;
                  return (
                    <pixiContainer
                      key={`${colIndex}-${spinId}`}
                      ref={(node: Container | null) => {
                        stripRefs.current[colIndex] = node;
                      }}
                      x={cellCenterX(colIndex)}
                      y={initialY}
                    >
                      {strip.map((cell, itemIdx) => (
                        <pixiContainer
                          key={itemIdx}
                          x={0}
                          y={WELL_Y + itemIdx * ROW_H + ROW_H / 2}
                        >
                          <CellVisual cell={cell} />
                        </pixiContainer>
                      ))}
                    </pixiContainer>
                  );
                })
              : COLUMN_INDICES.map((colIndex) =>
                  ROW_INDICES.map((rowIndex) => {
                    const key = `${rowIndex}-${colIndex}`;
                    const cell = grid[rowIndex][colIndex];
                    const isWin = winningCells.has(key);
                    const alpha =
                      isSpinning && reducedMotion
                        ? 0.55
                        : activeWins.length > 0 && !isWin
                          ? 0.42
                          : 1;
                    return (
                      <pixiContainer
                        key={key}
                        ref={(node: Container | null) => {
                          if (isWin && node) {
                            winCellRefs.current.set(key, node);
                          } else {
                            winCellRefs.current.delete(key);
                          }
                        }}
                        x={cellCenterX(colIndex)}
                        y={cellCenterY(rowIndex)}
                        scale={1}
                        alpha={alpha}
                      >
                        <CellVisual cell={cell} />
                      </pixiContainer>
                    );
                  }),
                )}
          </pixiContainer>
        </>
      )}

      {/* Hold-and-Win 5x3 locked Coin chambers */}
      {inBonus && (
        <pixiContainer>
          {COLUMN_INDICES.map((colIndex) =>
            ROW_INDICES.map((rowIndex) => {
              const key = `${rowIndex}-${colIndex}`;
              const lockedCoin = bonus.grid[rowIndex][colIndex];
              const cx = cellCenterX(colIndex);
              const cy = cellCenterY(rowIndex);

              if (!lockedCoin) {
                return (
                  <pixiContainer key={key} x={cx} y={cy}>
                    <pixiGraphics draw={drawEmptyChamber} />
                    {isRespinning && (
                      <pixiGraphics
                        ref={(node: Graphics | null) => {
                          if (node) {
                            emptyGleamRefs.current.set(key, node);
                          } else {
                            emptyGleamRefs.current.delete(key);
                          }
                        }}
                        alpha={reducedMotion ? 0.35 : 0.4}
                        draw={drawEmptyGleam}
                      />
                    )}
                  </pixiContainer>
                );
              }

              return (
                <pixiContainer
                  key={key}
                  ref={(node: Container | null) => {
                    if (node) {
                      lockedCellRefs.current.set(key, node);
                    } else {
                      lockedCellRefs.current.delete(key);
                    }
                  }}
                  x={cx}
                  y={cy}
                >
                  <pixiSprite
                    texture={getCoinTexture(lockedCoin)}
                    anchor={0.5}
                    width={COIN_SIZE}
                    height={COIN_SIZE}
                  />
                  <pixiText
                    text={getCoinLabel(lockedCoin)}
                    anchor={0.5}
                    style={
                      lockedCoin.kind === 'jackpot'
                        ? COIN_JACKPOT_STYLE
                        : COIN_MULT_STYLE
                    }
                  />
                  <pixiSprite
                    texture={lockTexture}
                    anchor={0.5}
                    width={LOCK_SIZE}
                    height={LOCK_SIZE}
                  />
                </pixiContainer>
              );
            }),
          )}
        </pixiContainer>
      )}

      {/* Glowing Payline paths */}
      <pixiGraphics draw={drawPaylines} />

      {/* Pooled spark particles */}
      <pixiContainer>
        {SPARK_INDICES.map((idx) => (
          <pixiSprite
            key={idx}
            ref={(node: Sprite | null) => {
              sparkRefs.current[idx] = node;
            }}
            texture={sparkTexture}
            anchor={0.5}
            visible={false}
          />
        ))}
      </pixiContainer>

      {/* Fixed Jackpot reveal crest overlay */}
      {jackpotReveal && (
        <pixiContainer
          key={jackpotReveal.id}
          label="jackpot-reveal"
          ref={revealRef}
          x={BOARD_W / 2}
          y={BOARD_H / 2}
        >
          <pixiGraphics draw={drawRevealBanner} />
          <pixiText
            text={`${JACKPOTS[jackpotReveal.tier].label.toUpperCase()} JACKPOT`}
            anchor={0.5}
            x={0}
            y={-26}
            style={REVEAL_TITLE_STYLE}
          />
          <pixiText
            text={jackpotReveal.amountText}
            anchor={0.5}
            x={0}
            y={28}
            style={REVEAL_AMOUNT_STYLE}
          />
        </pixiContainer>
      )}
    </pixiContainer>
  );
}
