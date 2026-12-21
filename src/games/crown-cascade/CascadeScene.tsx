import { extend, useApplication, useTick } from '@pixi/react';
import { Assets, Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import { useCallback, useLayoutEffect, useRef } from 'react';
import {
  BACKGROUND_TEXTURE,
  SPARKLE_TEXTURE,
  SYMBOL_TEXTURE,
} from './assets.ts';
import {
  GRID_COLS,
  GRID_ROWS,
  MAX_SPOT_MULTIPLIER,
  spotMultiplierFromHits,
  type CascadeGrid,
  type SpotGrid,
} from './math.ts';

extend({ Container, Sprite, Graphics, Text });

export interface CascadeSceneProps {
  grid: CascadeGrid;
  spots: SpotGrid;
  phase: 'idle' | 'clearing' | 'dropping';
  phaseKey: number;
  phaseMs: number;
  winningKeys: ReadonlySet<string>;
  fallRows: number[][] | null;
  reducedMotion: boolean;
}

const CELL_COUNT = GRID_ROWS * GRID_COLS;
const PARTICLES_PER_CELL = 6;
const CELLS = Array.from({ length: CELL_COUNT }, (_, i) => i);
const PARTICLES = Array.from(
  { length: CELL_COUNT * PARTICLES_PER_CELL },
  (_, i) => i,
);

const GOLD = 0xe8b84a;
const PALE_GOLD = 0xfff1b8;
const PURPLE = 0x2a0f3d;
const COLUMN_STAGGER_MS = 40;
const SPOT_POP_MS = 320;
const BADGE_STYLE = {
  fill: '#2a0f3d',
  fontFamily: 'system-ui, sans-serif',
  fontWeight: '800',
  fontSize: 12,
} as const;

interface Animation {
  // False until the first phase change after mount: the scene snaps instead
  // of replaying a phase that started before it mounted.
  active: boolean;
  start: number;
}

interface CellDrawState {
  size: number;
  hits: number;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function easeOutBounce(x: number): number {
  const n = 7.5625;
  const d = 2.75;
  if (x < 1 / d) return n * x * x;
  if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75;
  if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375;
  return n * (x -= 2.625 / d) * x + 0.984375;
}

function glowLevel(multiplier: number): number {
  return Math.log2(Math.min(multiplier, MAX_SPOT_MULTIPLIER)) / 7;
}

export function CascadeScene(props: CascadeSceneProps) {
  const { grid, spots, phaseKey } = props;
  const { app } = useApplication();

  const propsRef = useRef(props);
  const animRef = useRef<Animation>({ active: false, start: 0 });
  const mountKeyRef = useRef(phaseKey);
  const popStartRef = useRef<number[]>(new Array(CELL_COUNT).fill(-Infinity));
  const prevMultRef = useRef<number[] | null>(null);
  const drawnRef = useRef<CellDrawState[]>([]);
  const frameSizeRef = useRef(0);

  const backgroundRef = useRef<Sprite>(null);
  const boardRef = useRef<Container>(null);
  const frameRef = useRef<Graphics>(null);
  const spotRefs = useRef<(Graphics | null)[]>([]);
  const symbolRefs = useRef<(Sprite | null)[]>([]);
  const plateRefs = useRef<(Graphics | null)[]>([]);
  const badgeRefs = useRef<(Text | null)[]>([]);
  const particleRefs = useRef<(Sprite | null)[]>([]);

  useLayoutEffect(() => {
    propsRef.current = props;
  });

  useLayoutEffect(() => {
    if (phaseKey === mountKeyRef.current) return;
    animRef.current = { active: true, start: performance.now() };
  }, [phaseKey]);

  useLayoutEffect(() => {
    const now = performance.now();
    const mults = spots.flat().map(spotMultiplierFromHits);
    const prev = prevMultRef.current;
    if (prev) {
      mults.forEach((mult, i) => {
        if (mult > prev[i]) popStartRef.current[i] = now;
      });
    }
    prevMultRef.current = mults;
  }, [spots]);

  const tick = useCallback(() => {
    const screen = app?.screen;
    const board = boardRef.current;
    if (!screen || !board) return;
    const p = propsRef.current;
    const now = performance.now();
    const size = Math.floor(
      Math.min(screen.width / GRID_COLS, screen.height / GRID_ROWS),
    );
    if (size <= 0) return;

    const background = backgroundRef.current;
    if (background && background.texture.width > 0) {
      const cover = Math.max(
        screen.width / background.texture.width,
        screen.height / background.texture.height,
      );
      background.scale.set(cover);
      background.position.set(screen.width / 2, screen.height / 2);
    }

    board.position.set(
      Math.round((screen.width - size * GRID_COLS) / 2),
      Math.round((screen.height - size * GRID_ROWS) / 2),
    );

    const frame = frameRef.current;
    if (frame && frameSizeRef.current !== size) {
      frameSizeRef.current = size;
      const w = size * GRID_COLS;
      const h = size * GRID_ROWS;
      const border = Math.max(2, Math.round(size * 0.05));
      frame.clear();
      frame
        .roundRect(0, 0, w, h, size * 0.18)
        .fill({ color: PURPLE, alpha: 0.72 });
      frame
        .roundRect(border / 2, border / 2, w - border, h - border, size * 0.16)
        .stroke({ width: border, color: GOLD });
      frame
        .roundRect(
          border * 1.6,
          border * 1.6,
          w - border * 3.2,
          h - border * 3.2,
          size * 0.12,
        )
        .stroke({ width: 1, color: PALE_GOLD, alpha: 0.5 });
      const inset = size * 0.06;
      for (let r = 0; r < GRID_ROWS; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
          frame
            .roundRect(
              c * size + inset,
              r * size + inset,
              size - inset * 2,
              size - inset * 2,
              size * 0.12,
            )
            .fill({ color: 0x1a0a26, alpha: 0.55 })
            .stroke({ width: 1, color: 0x6b4a1a, alpha: 0.6 });
        }
      }
    }

    const anim = animRef.current;
    const reduced = p.reducedMotion;
    const animating = anim.active && !reduced;
    const t = now - anim.start;
    const phaseMs = Math.max(1, p.phaseMs);
    const fallMs = phaseMs * (p.phase === 'dropping' ? 0.7 : 0.45);
    const pulseEndMs = phaseMs * 0.55;
    const burstMs = phaseMs - pulseEndMs;
    const burst = clamp01((t - pulseEndMs) / burstMs);
    const idlePulse = reduced ? 1 : 0.85 + 0.15 * Math.sin(now / 420);

    for (let i = 0; i < CELL_COUNT; i++) {
      const r = Math.floor(i / GRID_COLS);
      const c = i % GRID_COLS;
      const cx = c * size + size / 2;
      const cy = r * size + size / 2;
      const hits = p.spots[r][c];
      const mult = spotMultiplierFromHits(hits);

      const spot = spotRefs.current[i];
      const plate = plateRefs.current[i];
      const badge = badgeRefs.current[i];
      const drawn = drawnRef.current[i];
      if (spot && (!drawn || drawn.size !== size || drawn.hits !== hits)) {
        drawnRef.current[i] = { size, hits };
        spot.clear();
        if (hits === 1) {
          const inset = size * 0.06;
          spot
            .roundRect(
              inset - size / 2,
              inset - size / 2,
              size - inset * 2,
              size - inset * 2,
              size * 0.12,
            )
            .stroke({ width: Math.max(1.5, size * 0.03), color: GOLD });
        } else if (mult >= 2) {
          const level = glowLevel(mult);
          const radius = size * (0.42 + 0.3 * level);
          for (let ring = 5; ring >= 1; ring--) {
            spot
              .circle(0, 0, (radius * ring) / 5)
              .fill({ color: GOLD, alpha: 0.08 + 0.06 * level });
          }
        }
        if (plate && badge) {
          plate.clear();
          badge.style.fontSize = Math.max(10, Math.round(size * 0.2));
          badge.text = mult > 0 ? `×${mult}` : '';
          badge.visible = mult > 0;
          if (mult > 0) {
            const bw = badge.width + size * 0.1;
            const bh = badge.height + size * 0.02;
            const bx = size / 2 - size * 0.06 - bw;
            const by = size / 2 - size * 0.06 - bh;
            plate
              .roundRect(cx + bx, cy + by, bw, bh, size * 0.06)
              .fill({ color: GOLD })
              .stroke({ width: 1, color: PURPLE });
            badge.position.set(cx + bx + bw / 2, cy + by + bh / 2);
          }
        }
      }
      if (spot) {
        spot.position.set(cx, cy);
        const pop = reduced
          ? 1
          : clamp01((now - popStartRef.current[i]) / SPOT_POP_MS);
        spot.scale.set(1 + 0.25 * (1 - pop) * Math.sin(pop * Math.PI));
        spot.alpha = mult >= 2 ? idlePulse : 1;
      }

      const sprite = symbolRefs.current[i];
      if (!sprite) continue;
      let y = cy;
      let scale = 1;
      let alpha = 1;
      const winning = p.winningKeys.has(`${r}-${c}`);

      if (animating && p.fallRows) {
        const delay = (c / (GRID_COLS - 1)) * COLUMN_STAGGER_MS;
        const progress = clamp01(
          (t - delay) / Math.max(1, fallMs - COLUMN_STAGGER_MS),
        );
        y = cy - p.fallRows[r][c] * size * (1 - easeOutBounce(progress));
      }
      if (animating && p.phase === 'clearing' && winning) {
        if (t < pulseEndMs) {
          if (!p.fallRows)
            scale = 1 + 0.12 * Math.sin((Math.PI * t) / pulseEndMs);
        } else {
          scale = 1 + 0.35 * burst;
          alpha = 1 - burst;
        }
      }
      const art = size * 0.78 * scale;
      sprite.width = art;
      sprite.height = art;
      sprite.position.set(cx, y);
      sprite.alpha = alpha;

      const showParticles =
        animating &&
        p.phase === 'clearing' &&
        winning &&
        t >= pulseEndMs &&
        burst < 1;
      for (let j = 0; j < PARTICLES_PER_CELL; j++) {
        const particle = particleRefs.current[i * PARTICLES_PER_CELL + j];
        if (!particle) continue;
        particle.visible = showParticles;
        if (!showParticles) continue;
        const angle = (j / PARTICLES_PER_CELL) * Math.PI * 2 + i * 0.7;
        const dist = size * 0.85 * Math.sqrt(burst);
        particle.position.set(
          cx + Math.cos(angle) * dist,
          cy + Math.sin(angle) * dist,
        );
        const sparkleSize = size * 0.26 * (1 - 0.5 * burst);
        particle.width = sparkleSize;
        particle.height = sparkleSize;
        particle.rotation = burst * Math.PI;
        particle.alpha = 1 - burst;
      }
    }
  }, [app]);

  useTick(tick);

  const textureOf = (alias: string) =>
    Assets.get<Texture>(alias) ?? Texture.EMPTY;

  return (
    <pixiContainer>
      <pixiSprite
        ref={backgroundRef}
        texture={textureOf(BACKGROUND_TEXTURE)}
        anchor={0.5}
      />
      <pixiContainer ref={boardRef}>
        <pixiGraphics ref={frameRef} draw={() => {}} />
        {CELLS.map((i) => (
          <pixiGraphics
            key={`spot-${i}`}
            ref={(el: Graphics | null) => {
              spotRefs.current[i] = el;
            }}
            draw={() => {}}
          />
        ))}
        {CELLS.map((i) => (
          <pixiSprite
            key={`symbol-${i}`}
            ref={(el: Sprite | null) => {
              symbolRefs.current[i] = el;
            }}
            texture={textureOf(
              SYMBOL_TEXTURE[grid[Math.floor(i / GRID_COLS)][i % GRID_COLS]],
            )}
            anchor={0.5}
          />
        ))}
        {CELLS.map((i) => (
          <pixiGraphics
            key={`plate-${i}`}
            ref={(el: Graphics | null) => {
              plateRefs.current[i] = el;
            }}
            draw={() => {}}
          />
        ))}
        {CELLS.map((i) => (
          <pixiText
            key={`badge-${i}`}
            ref={(el: Text | null) => {
              badgeRefs.current[i] = el;
            }}
            text=""
            style={BADGE_STYLE}
            anchor={0.5}
            visible={false}
          />
        ))}
        {PARTICLES.map((i) => (
          <pixiSprite
            key={`sparkle-${i}`}
            ref={(el: Sprite | null) => {
              particleRefs.current[i] = el;
            }}
            texture={textureOf(SPARKLE_TEXTURE)}
            anchor={0.5}
            visible={false}
          />
        ))}
      </pixiContainer>
    </pixiContainer>
  );
}
