import { extend, useApplication, useTick } from '@pixi/react';
import { Assets, Container, Graphics, Sprite, Texture } from 'pixi.js';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { useAudio } from '../audio/audioStore.ts';
import { createSoundBank } from '../audio/soundManager.ts';
import demoChipUrl from './assets/demo-chip.svg?no-inline';
import { PixiStage } from './PixiStage.tsx';
import { useReducedMotion } from './reducedMotion.ts';
import './pixi-demo.css';

extend({ Container, Graphics, Sprite });

const DEMO_ASSETS = [{ alias: 'demo-chip', src: demoChipUrl }] as const;

function DemoScene({ reducedMotion }: { reducedMotion: boolean }) {
  const { app } = useApplication();
  const spriteRef = useRef<Sprite>(null);
  const texture = Assets.get<Texture>('demo-chip') ?? Texture.EMPTY;

  useTick((ticker) => {
    const sprite = spriteRef.current;
    if (!sprite || !app?.screen) return;
    sprite.x = app.screen.width / 2;
    sprite.y = app.screen.height / 2;
    if (!reducedMotion) {
      sprite.rotation += 0.015 * ticker.deltaTime;
    }
  });

  const cx = app?.screen ? app.screen.width / 2 : 160;
  const cy = app?.screen ? app.screen.height / 2 : 160;

  return (
    <pixiContainer>
      <pixiSprite
        ref={spriteRef}
        texture={texture}
        anchor={0.5}
        x={cx}
        y={cy}
        width={128}
        height={128}
      />
    </pixiContainer>
  );
}

export function PixiDemo() {
  const reducedMotion = useReducedMotion();
  const muted = useAudio((s) => s.muted);

  useEffect(() => {
    const bank = createSoundBank({});
    return () => bank.unload();
  }, []);

  return (
    <section className="pixi-demo">
      <div className="pixi-demo__header">
        <h1>PixiJS Foundation Demo</h1>
        <Link to="/">Back to Lobby</Link>
      </div>

      <p className="pixi-demo__status">
        <span>Reduced motion: {reducedMotion ? 'active' : 'off'}</span>
        <span>Audio: {muted ? 'muted' : 'unmuted'}</span>
      </p>

      <PixiStage
        ariaLabel="PixiJS foundation demo"
        assets={DEMO_ASSETS}
        className="pixi-demo__stage"
      >
        <DemoScene reducedMotion={reducedMotion} />
      </PixiStage>
    </section>
  );
}
