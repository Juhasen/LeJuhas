import { extend, useApplication, useTick } from '@pixi/react';
import {
  Assets,
  BlurFilter,
  Container,
  Graphics,
  Sprite,
  Texture,
  type Ticker,
} from 'pixi.js';
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import {
  GRID_COLS,
  GRID_ROWS,
  type Grid,
  type PaylineWin,
  type SymbolId,
} from './math.ts';
import {
  PAYLINE_SVG_COORDS,
  REEL_FILLER_COUNTS,
  getWinningCellKeys,
  reelOffsetRows,
} from './reelAnimation.ts';
import { symbolAlias } from './slotAssets.ts';

extend({ Container });

type ReelStrips = readonly [
  readonly SymbolId[],
  readonly SymbolId[],
  readonly SymbolId[],
];

export interface SlotSceneProps {
  grid: Grid;
  reelStrips: ReelStrips | null;
  isSpinning: boolean;
  spinId: number;
  activeWins: readonly PaylineWin[];
  reelDurationsMs: readonly [number, number, number];
  reducedMotion: boolean;
}

// Longest strip (3 next + fillers + 3 prev) plus one pad sprite above it.
const SPRITES_PER_REEL = GRID_ROWS * 2 + Math.max(...REEL_FILLER_COUNTS) + 1;
const PARTICLE_COUNT = 32;
const BULB_COUNT = 16;
const BURST_MS = 1000;
const DIM_ALPHA = 0.45;
const MAX_REEL_BLUR = 24;
const GOLD = 0xffd23b;

// Fractions of the 400×500 cabinet.svg artwork.
const MARQUEE = {
  left: 34 / 400,
  right: 366 / 400,
  top: 24 / 500,
  bottom: 92 / 500,
};
const REEL_WINDOW_TOP = 0.224;

interface SceneParts {
  cabinet: Sprite;
  reels: {
    container: Container;
    mask: Graphics;
    sprites: Sprite[];
    blur: BlurFilter;
  }[];
  paylineGlow: Graphics;
  paylineLine: Graphics;
  bulbs: Graphics[];
  particles: Sprite[];
}

function texture(alias: string): Texture {
  return Assets.get<Texture>(alias) ?? Texture.EMPTY;
}

function buildScene(root: Container): SceneParts {
  const cabinet = new Sprite(texture('slot-cabinet'));
  root.addChild(cabinet);

  const reels = Array.from({ length: GRID_COLS }, () => {
    const container = new Container();
    const mask = new Graphics();
    const sprites = Array.from({ length: SPRITES_PER_REEL }, () => {
      const sprite = new Sprite(Texture.EMPTY);
      sprite.anchor.set(0.5);
      sprite.visible = false;
      container.addChild(sprite);
      return sprite;
    });
    container.mask = mask;
    root.addChild(mask, container);
    return {
      container,
      mask,
      sprites,
      blur: new BlurFilter({ strengthX: 0, strengthY: 0 }),
    };
  });

  const paylineGlow = new Graphics();
  paylineGlow.filters = [new BlurFilter({ strength: 8, blendMode: 'add' })];
  const paylineLine = new Graphics();
  root.addChild(paylineGlow, paylineLine);

  const bulbs = Array.from({ length: BULB_COUNT }, () => new Graphics());
  root.addChild(...bulbs);

  const particles = Array.from({ length: PARTICLE_COUNT }, (_, i) => {
    const sprite = new Sprite(texture(i % 2 ? 'slot-spark' : 'slot-coin'));
    sprite.anchor.set(0.5);
    sprite.visible = false;
    root.addChild(sprite);
    return sprite;
  });

  return { cabinet, reels, paylineGlow, paylineLine, bulbs, particles };
}

function bulbPosition(index: number, w: number, h: number) {
  const left = MARQUEE.left * w;
  const right = MARQUEE.right * w;
  const top = MARQUEE.top * h;
  const bottom = MARQUEE.bottom * h;
  // 6 bulbs along top and bottom edges, 2 on each side.
  if (index < 6)
    return { x: left + ((index + 0.5) * (right - left)) / 6, y: top };
  if (index < 8)
    return { x: right, y: top + ((index - 5) * (bottom - top)) / 3 };
  if (index < 14)
    return { x: right - ((index - 7.5) * (right - left)) / 6, y: bottom };
  return { x: left, y: bottom - ((index - 13) * (bottom - top)) / 3 };
}

export function SlotScene(props: SlotSceneProps) {
  const { app } = useApplication();
  const rootRef = useRef<Container>(null);
  const sceneRef = useRef<SceneParts | null>(null);
  const propsRef = useRef(props);

  // A Spin animates only when its spinId changes while the scene is mounted.
  const lastSpinIdRef = useRef(props.spinId);
  const spinStartRef = useRef<number | null>(null);
  const lastOffsetsRef = useRef<number[]>([0, 0, 0]);
  const prevSpinningRef = useRef(props.isSpinning);
  const burstSpinIdRef = useRef(props.spinId);
  const burstPendingRef = useRef(false);
  const burstStartRef = useRef<number | null>(null);
  const layoutKeyRef = useRef('');
  // Particle velocities as [vx0, vy0, vx1, vy1, ...] in px/s.
  const velocityRef = useRef(new Float32Array(PARTICLE_COUNT * 2));

  useLayoutEffect(() => {
    propsRef.current = props;
  });

  const { spinId, isSpinning } = props;

  // Only a spinId change starts a Spin; the other props are read at that moment.
  useEffect(() => {
    if (spinId === lastSpinIdRef.current) return;
    lastSpinIdRef.current = spinId;
    const p = propsRef.current;
    spinStartRef.current =
      p.isSpinning && p.reelStrips !== null && !p.reducedMotion
        ? performance.now()
        : null;
    lastOffsetsRef.current = [NaN, NaN, NaN];
  }, [spinId]);

  // The burst fires once per spinId, on the spinning-to-settled edge only.
  useEffect(() => {
    const wasSpinning = prevSpinningRef.current;
    prevSpinningRef.current = isSpinning;
    const p = propsRef.current;
    if (!wasSpinning || isSpinning || p.activeWins.length === 0) return;
    if (burstSpinIdRef.current === p.spinId) return;
    burstSpinIdRef.current = p.spinId;
    burstPendingRef.current = true;
  }, [isSpinning]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const scene = buildScene(root);
    sceneRef.current = scene;
    layoutKeyRef.current = '';
    return () => {
      // destroy({ children: true }) does not free filters, so free them here.
      const filters = [
        ...scene.reels.map((reel) => reel.blur),
        ...(scene.paylineGlow.filters ?? []),
      ];
      sceneRef.current = null;
      for (const child of root.removeChildren())
        child.destroy({ children: true });
      for (const filter of filters) filter.destroy();
    };
  }, []);

  const tick = useCallback(
    (ticker: Ticker) => {
      const scene = sceneRef.current;
      const screen = app?.screen;
      if (!scene || !screen) return;
      const p = propsRef.current;
      const now = performance.now();
      const w = screen.width;
      const h = screen.height;
      const cell = Math.min(w, h * 0.8) / 3.4;
      const left = (w - cell * GRID_COLS) / 2;
      const top = h * REEL_WINDOW_TOP;
      const size = cell * 0.86;
      const showWins = !p.isSpinning && p.activeWins.length > 0;

      const layoutKey = `${w}x${h}|${showWins ? p.activeWins.map((x) => x.paylineId).join() : ''}`;
      if (layoutKey !== layoutKeyRef.current) {
        layoutKeyRef.current = layoutKey;
        scene.cabinet.width = w;
        scene.cabinet.height = h;
        scene.reels.forEach((reel, col) => {
          reel.mask
            .clear()
            .rect(left + col * cell, top, cell, cell * GRID_ROWS)
            .fill(0xffffff);
        });
        const bulbRadius = Math.max(3, cell * 0.045);
        scene.bulbs.forEach((bulb, i) => {
          const { x, y } = bulbPosition(i, w, h);
          bulb.clear().circle(0, 0, bulbRadius).fill(GOLD);
          bulb.position.set(x, y);
        });
        scene.paylineGlow.clear();
        scene.paylineLine.clear();
        for (const win of showWins ? p.activeWins : []) {
          const c = PAYLINE_SVG_COORDS[win.paylineId];
          const x1 = left + (c.x1 * cell) / 100;
          const y1 = top + (c.y1 * cell) / 100;
          const x2 = left + (c.x2 * cell) / 100;
          const y2 = top + (c.y2 * cell) / 100;
          scene.paylineGlow
            .moveTo(x1, y1)
            .lineTo(x2, y2)
            .stroke({ width: cell * 0.16, color: GOLD, cap: 'round' });
          scene.paylineLine
            .moveTo(x1, y1)
            .lineTo(x2, y2)
            .stroke({ width: cell * 0.05, color: 0xfff4c2, cap: 'round' });
        }
      }

      // Reels
      const animating =
        spinStartRef.current !== null &&
        p.isSpinning &&
        p.reelStrips !== null &&
        !p.reducedMotion;
      if (!animating) spinStartRef.current = null;
      const winning = showWins ? getWinningCellKeys(p.activeWins) : null;

      scene.reels.forEach((reel, col) => {
        const x = left + col * cell + cell / 2;
        const { sprites } = reel;
        let used = 0;
        const place = (id: SymbolId, rowTop: number, alpha: number) => {
          const sprite = sprites[used++];
          sprite.texture = texture(symbolAlias(id));
          sprite.width = size;
          sprite.height = size;
          sprite.position.set(x, rowTop + cell / 2);
          sprite.alpha = alpha;
          sprite.visible = true;
        };

        let blurStrength = 0;
        if (animating && spinStartRef.current !== null && p.reelStrips) {
          const strip = p.reelStrips[col];
          const offset = reelOffsetRows(
            now - spinStartRef.current,
            p.reelDurationsMs[col],
            strip.length - GRID_ROWS,
          );
          const prev = lastOffsetsRef.current[col];
          blurStrength = Number.isNaN(prev)
            ? 0
            : Math.min(Math.abs(offset - prev) * cell * 0.5, MAX_REEL_BLUR);
          lastOffsetsRef.current[col] = offset;
          place(strip[GRID_ROWS], top + (offset - 1) * cell, 1);
          strip.forEach((id, k) => place(id, top + (offset + k) * cell, 1));
        } else {
          for (let row = 0; row < GRID_ROWS; row++) {
            const dim = winning !== null && !winning.has(`${row}-${col}`);
            place(p.grid[row][col], top + row * cell, dim ? DIM_ALPHA : 1);
          }
        }
        for (let k = used; k < sprites.length; k++) sprites[k].visible = false;

        if (blurStrength > 0.5) {
          reel.blur.strengthY = blurStrength;
          if (!reel.container.filters?.length)
            reel.container.filters = [reel.blur];
        } else if (reel.container.filters?.length) {
          reel.container.filters = [];
        }
      });

      // Paylines
      scene.paylineGlow.visible = showWins;
      scene.paylineLine.visible = showWins;
      scene.paylineGlow.alpha = p.reducedMotion
        ? 0.8
        : 0.6 + 0.4 * Math.sin(now / 180);

      // Marquee chase
      const phase = Math.floor(now / 110) % 4;
      scene.bulbs.forEach((bulb, i) => {
        bulb.alpha = p.reducedMotion || (i + phase) % 4 === 0 ? 1 : 0.3;
      });

      // Win burst
      if (burstPendingRef.current) {
        burstPendingRef.current = false;
        if (!p.reducedMotion) {
          burstStartRef.current = now;
          const cx = left + (cell * GRID_COLS) / 2;
          const cy = top + (cell * GRID_ROWS) / 2;
          const velocity = velocityRef.current;
          scene.particles.forEach((sprite, i) => {
            const angle = Math.random() * Math.PI * 2;
            const speed = cell * (2 + Math.random() * 4);
            velocity[i * 2] = Math.cos(angle) * speed;
            velocity[i * 2 + 1] = Math.sin(angle) * speed - cell * 3;
            sprite.position.set(cx, cy);
            sprite.width = sprite.height = cell * (0.18 + Math.random() * 0.14);
            sprite.alpha = 1;
            sprite.visible = true;
          });
        }
      }
      if (burstStartRef.current !== null) {
        const age = now - burstStartRef.current;
        const done = age >= BURST_MS || p.reducedMotion;
        const dt = ticker.deltaMS / 1000;
        const velocity = velocityRef.current;
        scene.particles.forEach((sprite, i) => {
          if (done) {
            sprite.visible = false;
            return;
          }
          velocity[i * 2 + 1] += cell * 10 * dt;
          sprite.x += velocity[i * 2] * dt;
          sprite.y += velocity[i * 2 + 1] * dt;
          sprite.alpha = 1 - age / BURST_MS;
        });
        if (done) burstStartRef.current = null;
      }
    },
    [app],
  );

  useTick(tick);

  return <pixiContainer ref={rootRef} />;
}
