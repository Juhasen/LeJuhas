import { extend, useApplication, useTick } from '@pixi/react';
import { Assets, Container, Graphics, Sprite, Texture } from 'pixi.js';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { createRng } from '../../lib/rng.ts';
import { useReducedMotion } from '../../pixi/reducedMotion.ts';
import {
  GRID_COLS,
  GRID_ROWS,
  type Grid,
  type PaylineWin,
  type ScatterWin,
  type SymbolId,
} from './math.ts';
import {
  getPaylinePoints,
  getReelOffset,
  getWinningCellKeys,
  type ReelStrips,
} from './reelAnimation.ts';
import { symbolAlias } from './timberAssets.ts';

extend({ Container, Sprite, Graphics });

export interface TimberRushSceneProps {
  grid: Grid;
  reelStrips: ReelStrips | null;
  spinId: number;
  settleId: number;
  reelDurationsMs: readonly number[];
  paylineWins: readonly PaylineWin[];
  scatterWin: ScatterWin | null;
  featureActive: boolean;
}

// Virtual layout: 1000x600, reel window 750x450 at (125, 75).
const VIEW_W = 1000;
const VIEW_H = 600;
const CELL = 150;
const ART = 136;
const WINDOW_X = 125;
const WINDOW_Y = 75;
const WINDOW_H = CELL * GRID_ROWS;

const SQUASH_MS = 120;
const PULSE_MS = 900;
const CHOP_MS = 500;
const CHIP_LIFE_MS = 900;
const CROSSFADE_MS = 800;
const CHIPS_PER_WILD = 10;
// ponytail: fixed pool covers 6 Wilds; extra Wilds still chop but throw no chips.
const CHIP_POOL = CHIPS_PER_WILD * 6;
const LEAF_COUNT = 24;

const DAY_LEAF_TINTS = [0x6fa35a, 0x8bbf5a, 0x4f8a4a, 0xa3b84d];
const DUSK_LEAF_TINTS = [0xe0772f, 0xc9462c, 0xf0a830, 0xb5382a];
const FRAME_FEATURE_TINT = 0xffc890;
const COLUMNS = Array.from({ length: GRID_COLS }, (_, i) => i);
const ROWS = Array.from({ length: GRID_ROWS }, (_, i) => i);

interface Leaf {
  x: number;
  y: number;
  vy: number;
  sway: number;
  swayHz: number;
  spin: number;
  phase: number;
  scale: number;
}

function createLeaves(): Leaf[] {
  const rng = createRng(58);
  return Array.from({ length: LEAF_COUNT }, (_, i) => {
    const front = i >= LEAF_COUNT / 2;
    return {
      x: rng() * VIEW_W,
      y: rng() * VIEW_H,
      vy: (front ? 45 : 25) + rng() * 30,
      sway: 20 + rng() * 30,
      swayHz: 0.2 + rng() * 0.3,
      spin: (rng() - 0.5) * 2,
      phase: rng() * Math.PI * 2,
      scale: front ? 0.7 + rng() * 0.4 : 0.4 + rng() * 0.25,
    };
  });
}

interface Chip {
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  bornAt: number;
}

function texture(alias: string): Texture {
  return Assets.get<Texture>(alias) ?? Texture.EMPTY;
}

function SymbolCell({
  id,
  y,
  alpha = 1,
  cellRef,
}: {
  id: SymbolId;
  y: number;
  alpha?: number;
  cellRef?: (cell: Container | null) => void;
}) {
  return (
    <pixiContainer ref={cellRef} x={CELL / 2} y={y + CELL / 2} alpha={alpha}>
      <pixiSprite
        texture={texture(symbolAlias(id))}
        anchor={0.5}
        width={ART}
        height={ART}
      />
    </pixiContainer>
  );
}

export function TimberRushScene({
  grid,
  reelStrips,
  spinId,
  settleId,
  reelDurationsMs,
  paylineWins,
  scatterWin,
  featureActive,
}: TimberRushSceneProps) {
  const { app } = useApplication();
  const reducedMotion = useReducedMotion();

  const rootRef = useRef<Container>(null);
  const duskRef = useRef<Sprite>(null);
  const windowRef = useRef<Container>(null);
  const maskRef = useRef<Graphics>(null);
  const reelRefs = useRef<(Container | null)[]>([]);
  const stripRefs = useRef<(Container | null)[]>([]);
  const cellRefs = useRef<(Container | null)[]>([]);
  const leafRefs = useRef<(Sprite | null)[]>([]);
  const chipRefs = useRef<(Sprite | null)[]>([]);

  const leaves = useRef<Leaf[] | null>(null);
  const chips = useRef<(Chip | null)[]>([]);
  const spinStartRef = useRef(0);
  const landedAtRef = useRef<(number | null)[]>([]);
  const wasSpinningRef = useRef(false);
  const chopStartRef = useRef<number | null>(null);
  const wildKeysRef = useRef<number[]>([]);
  const chipsThrownRef = useRef(true);

  const winningKeys = useMemo(
    () => getWinningCellKeys(paylineWins, scatterWin),
    [paylineWins, scatterWin],
  );
  const hasWins = winningKeys.size > 0;

  useEffect(() => {
    if (windowRef.current && maskRef.current) {
      windowRef.current.mask = maskRef.current;
    }
  }, []);

  // A new Spin, or a mount mid-Spin, starts the reel clock now.
  useEffect(() => {
    spinStartRef.current = performance.now();
    landedAtRef.current = [];
  }, [spinId]);

  // Each settle chops every Wild on the grid.
  useEffect(() => {
    if (settleId === 0 || reducedMotion) return;
    const wilds: number[] = [];
    for (const col of COLUMNS) {
      for (const row of ROWS) {
        if (grid[row][col] === 'wild') wilds.push(col * GRID_ROWS + row);
      }
    }
    if (wilds.length === 0) return;
    wildKeysRef.current = wilds;
    chopStartRef.current = performance.now();
    chipsThrownRef.current = false;
    // grid and settleId change together, once per settle.
  }, [settleId, grid, reducedMotion]);

  const drawWindow = useCallback((g: Graphics) => {
    g.clear();
    g.roundRect(
      WINDOW_X - 8,
      WINDOW_Y - 8,
      CELL * GRID_COLS + 16,
      WINDOW_H + 16,
      12,
    );
    g.fill({ color: 0x0f1a14, alpha: 0.78 });
  }, []);

  const drawMask = useCallback((g: Graphics) => {
    g.clear();
    g.rect(0, 0, CELL * GRID_COLS, WINDOW_H);
    g.fill(0xffffff);
  }, []);

  const drawPaylines = useCallback(
    (g: Graphics) => {
      g.clear();
      for (const win of paylineWins) {
        const points = getPaylinePoints(win.positions, CELL);
        g.poly(points, false);
        g.stroke({ width: 10, color: 0x1b120c, cap: 'round', join: 'round' });
        g.poly(points, false);
        g.stroke({ width: 6, color: 0xf0a830, cap: 'round', join: 'round' });
      }
    },
    [paylineWins],
  );

  const tick = useCallback(
    (ticker: { deltaMS: number }) => {
      const root = rootRef.current;
      if (!root || !app?.screen) return;
      const now = performance.now();
      const dt = ticker.deltaMS / 1000;

      // Layout: uniform scale, centred.
      const scale = Math.min(
        app.screen.width / VIEW_W,
        app.screen.height / VIEW_H,
      );
      let shakeX = 0;
      let shakeY = 0;

      // Reels.
      for (const col of COLUMNS) {
        const strip = stripRefs.current[col];
        const reel = reelRefs.current[col];
        if (!strip || !reel) continue;
        if (!reelStrips) {
          strip.y = 0;
          // A reel landing at (or just before) settle finishes its squash here.
          if (wasSpinningRef.current) landedAtRef.current[col] ??= now;
          const landedAt = landedAtRef.current[col];
          reel.scale.y =
            landedAt == null
              ? 1
              : 0.96 + 0.04 * Math.min((now - landedAt) / SQUASH_MS, 1);
          continue;
        }
        const length = reelStrips[col].length;
        const elapsed = now - spinStartRef.current;
        const offset = getReelOffset(elapsed, reelDurationsMs[col], length);
        strip.y = -(length - GRID_ROWS - offset) * CELL;
        if (elapsed >= reelDurationsMs[col]) {
          const landedAt = landedAtRef.current[col] ?? now;
          landedAtRef.current[col] = landedAt;
          const t = Math.min((now - landedAt) / SQUASH_MS, 1);
          reel.scale.y = 0.96 + 0.04 * t;
        } else {
          reel.scale.y = 1;
        }
      }
      wasSpinningRef.current = reelStrips !== null;

      // Win pulse and Wild chop on the settled cells.
      const chopAt = chopStartRef.current;
      const chopT = chopAt === null ? 1 : (now - chopAt) / CHOP_MS;
      if (chopAt !== null && chopT >= 1) chopStartRef.current = null;
      const pulse =
        reducedMotion || reelStrips
          ? 1
          : 1 + 0.04 * (1 - Math.cos((2 * Math.PI * now) / PULSE_MS));

      for (const col of COLUMNS) {
        for (const row of ROWS) {
          const key = col * GRID_ROWS + row;
          const cell = cellRefs.current[key];
          if (!cell) continue;
          let s = winningKeys.has(`${row}-${col}`) ? pulse : 1;
          let rotation = 0;
          if (chopT < 1 && wildKeysRef.current.includes(key)) {
            if (chopT < 0.4) {
              rotation = ((-25 * Math.PI) / 180) * (chopT / 0.4);
            } else if (chopT < 0.55) {
              const k = (chopT - 0.4) / 0.15;
              rotation = ((-25 + 30 * k) * Math.PI) / 180;
              s *= 1 + 0.12 * k;
            } else {
              const k = (chopT - 0.55) / 0.45;
              rotation = (5 * (1 - k) * Math.PI) / 180;
              s *= 1 + 0.12 * (1 - k);
            }
          }
          cell.rotation = rotation;
          cell.scale.set(s);
        }
      }

      // Slam: shake and throw chips once.
      if (chopT >= 0.4 && chopT < 0.8) {
        const k = 1 - (chopT - 0.4) / 0.4;
        shakeX = (Math.random() * 2 - 1) * 4 * k;
        shakeY = (Math.random() * 2 - 1) * 4 * k;
      }
      if (chopAt !== null && chopT >= 0.4 && !chipsThrownRef.current) {
        chipsThrownRef.current = true;
        wildKeysRef.current
          .slice(0, CHIP_POOL / CHIPS_PER_WILD)
          .forEach((key, w) => {
            const cx = WINDOW_X + Math.floor(key / GRID_ROWS) * CELL + CELL / 2;
            const cy = WINDOW_Y + (key % GRID_ROWS) * CELL + CELL * 0.6;
            for (let i = 0; i < CHIPS_PER_WILD; i++) {
              chips.current[w * CHIPS_PER_WILD + i] = {
                x: cx,
                y: cy,
                vx: (Math.random() * 2 - 1) * 260,
                vy: -180 - Math.random() * 260,
                spin: (Math.random() * 2 - 1) * 12,
                bornAt: now,
              };
            }
          });
      }

      for (let i = 0; i < CHIP_POOL; i++) {
        const sprite = chipRefs.current[i];
        const chip = chips.current[i];
        if (!sprite) continue;
        if (!chip || now - chip.bornAt > CHIP_LIFE_MS) {
          sprite.visible = false;
          continue;
        }

        chip.vy += 900 * dt;
        chip.x += chip.vx * dt;
        chip.y += chip.vy * dt;
        sprite.visible = true;
        sprite.x = chip.x;
        sprite.y = chip.y;
        sprite.rotation += chip.spin * dt;
        sprite.alpha = 1 - (now - chip.bornAt) / CHIP_LIFE_MS;
      }

      root.scale.set(scale);
      root.x = (app.screen.width - VIEW_W * scale) / 2 + shakeX * scale;
      root.y = (app.screen.height - VIEW_H * scale) / 2 + shakeY * scale;

      // Free Spins crossfade.
      const dusk = duskRef.current;
      if (dusk) {
        const target = featureActive ? 1 : 0;
        dusk.alpha = reducedMotion
          ? target
          : target > dusk.alpha
            ? Math.min(target, dusk.alpha + ticker.deltaMS / CROSSFADE_MS)
            : Math.max(target, dusk.alpha - ticker.deltaMS / CROSSFADE_MS);
      }

      // Leaves.
      if (!reducedMotion) {
        leaves.current ??= createLeaves();
        leaves.current.forEach((leaf, i) => {
          const sprite = leafRefs.current[i];
          if (!sprite) return;
          leaf.y += leaf.vy * dt;
          if (leaf.y > VIEW_H + 30) {
            leaf.y = -30;
            leaf.x = (leaf.x + 377) % VIEW_W;
          }
          sprite.x =
            leaf.x +
            leaf.sway *
              Math.sin(leaf.phase + (now / 1000) * leaf.swayHz * 2 * Math.PI);
          sprite.y = leaf.y;
          sprite.rotation += leaf.spin * dt;
          sprite.scale.set(leaf.scale);
        });
      }
    },
    [
      app,
      reelStrips,
      reelDurationsMs,
      winningKeys,
      reducedMotion,
      featureActive,
    ],
  );

  useTick(tick);

  const leafTints = featureActive ? DUSK_LEAF_TINTS : DAY_LEAF_TINTS;
  const leafSprites = (from: number, to: number) =>
    reducedMotion
      ? null
      : Array.from({ length: to - from }, (_, n) => {
          const i = from + n;
          return (
            <pixiSprite
              key={i}
              ref={(sprite: Sprite | null) => {
                leafRefs.current[i] = sprite;
              }}
              texture={texture('timber-leaf')}
              anchor={0.5}
              tint={leafTints[i % leafTints.length]}
              x={-100}
            />
          );
        });

  return (
    <pixiContainer ref={rootRef}>
      <pixiSprite
        texture={texture('timber-forest-day')}
        width={VIEW_W}
        height={VIEW_H}
      />
      <pixiSprite
        ref={duskRef}
        texture={texture('timber-forest-dusk')}
        width={VIEW_W}
        height={VIEW_H}
        alpha={featureActive ? 1 : 0}
      />
      <pixiContainer>{leafSprites(0, LEAF_COUNT / 2)}</pixiContainer>

      <pixiGraphics draw={drawWindow} />
      <pixiContainer ref={windowRef} x={WINDOW_X} y={WINDOW_Y}>
        <pixiGraphics ref={maskRef} draw={drawMask} />
        {COLUMNS.map((col) => (
          <pixiContainer
            key={col}
            ref={(reel: Container | null) => {
              reelRefs.current[col] = reel;
            }}
            x={col * CELL}
            y={WINDOW_H / 2}
            pivot={{ x: 0, y: WINDOW_H / 2 }}
          >
            <pixiContainer
              ref={(strip: Container | null) => {
                stripRefs.current[col] = strip;
              }}
            >
              {reelStrips
                ? reelStrips[col].map((id, index) => (
                    <SymbolCell
                      key={`${spinId}-${index}`}
                      id={id}
                      y={index * CELL}
                    />
                  ))
                : ROWS.map((row) => (
                    <SymbolCell
                      key={`grid-${row}`}
                      id={grid[row][col]}
                      y={row * CELL}
                      alpha={
                        hasWins && !winningKeys.has(`${row}-${col}`) ? 0.4 : 1
                      }
                      cellRef={(cell) => {
                        cellRefs.current[col * GRID_ROWS + row] = cell;
                      }}
                    />
                  ))}
            </pixiContainer>
          </pixiContainer>
        ))}
      </pixiContainer>

      <pixiGraphics draw={drawPaylines} x={WINDOW_X} y={WINDOW_Y} />
      <pixiSprite
        texture={texture('timber-reel-frame')}
        x={WINDOW_X - 25}
        y={WINDOW_Y - 25}
        width={CELL * GRID_COLS + 50}
        height={WINDOW_H + 50}
        tint={featureActive ? FRAME_FEATURE_TINT : 0xffffff}
      />

      <pixiContainer>
        {reducedMotion
          ? null
          : Array.from({ length: CHIP_POOL }, (_, i) => (
              <pixiSprite
                key={i}
                ref={(sprite: Sprite | null) => {
                  chipRefs.current[i] = sprite;
                }}
                texture={texture('timber-wood-chip')}
                anchor={0.5}
                visible={false}
              />
            ))}
      </pixiContainer>
      <pixiContainer>{leafSprites(LEAF_COUNT / 2, LEAF_COUNT)}</pixiContainer>
    </pixiContainer>
  );
}
