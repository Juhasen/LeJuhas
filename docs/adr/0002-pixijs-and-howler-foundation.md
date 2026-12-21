# 2. PixiJS v8 and Howler.js foundation

## Status

Accepted

## Context

LeJuhas Games started on plain CSS and React DOM (ADR 0001), which kept the v1 shell simple but limits visual polish: smooth 60 fps reel motion, particle bursts, layered lighting, sprite art, and synchronized sound effects. ADR 0001 anticipated upgrading to PixiJS once Game visuals outgrow CSS.

We need a shared rendering and audio foundation that every Game can adopt incrementally without rewriting the React shell, breaking Vitest/jsdom CI, or bloating the Lobby bundle.

## Decision

Replaces the "PixiJS deferred" note in ADR 0001:

- **2D renderer:** PixiJS v8 (`pixi.js`) with `@pixi/react` (v9, native React 19 and PixiJS v8 support). Pixi renders the Game stage canvas inside the React shell.
- **React/DOM boundary:** The Lobby, Wallet, TopBar, Settings dialog, Round history, bet controls, paytable dialogs, and page layout stay in React/DOM for accessibility, keyboard navigation, and responsive layout.
- **Audio:** Howler.js (`howler` with `@types/howler`) behind a shared audio manager, synced to a lightweight Zustand mute store (`lejuhas-audio`, **muted by default**, persisted in `localStorage`). Playback starts only after a user gesture.
- **Lazy loading:** PixiJS, `@pixi/react`, Howler.js, and per-Game art/audio assets live strictly inside lazy Game route chunks. The shell imports only the dependency-free mute store, so the Lobby bundle does not grow.
- **Assets:** Art (texture atlases, sprites) and compressed audio live beside each Game under `src/games/<slug>/assets/`, matching `AGENTS.md`. Only AI-generated, CC0, or CC-BY assets are allowed, tracked in root `ASSETS.md`.
- **Testing:** Pure Game math remains plain TypeScript tested directly in Vitest. Because jsdom lacks WebGL, React component tests isolate Pixi scenes via a shared `@pixi/react` / `pixi.js` mock; real WebGL rendering is verified in headless Chromium (Playwright).

## Consequences

- Games can migrate to PixiJS and audio one by one without touching the Lobby, Wallet, or other Games.
- Splitting the mute store (`src/audio/audioStore.ts`) from the Howler engine (`src/audio/soundManager.ts`) keeps `pixi.js` and `howler` completely out of the initial bundle.
- `@pixi/react` v9 requires explicit `extend({ ... })` registration of Pixi display classes and per-event-type handler typing, which also aids tree-shaking.
- Every committed art or audio file requires a license entry in `ASSETS.md`.

## Alternatives considered

- **Phaser:** Rejected. A full game engine with its own scene, input, and asset lifecycle competes with React Router and Zustand, adds a much larger bundle, and fights the React/DOM shell for bet controls and dialogs.
- **Rive:** Rejected. Relies on the Rive Editor and binary `.riv` state machines, which is a poor fit for programmatic casino visuals (dynamic paylines, variable grids, arbitrary symbol outcomes) and introduces proprietary tooling lock-in.
- **Lottie:** Rejected. Built for pre-authored vector playback from After Effects, not a real-time interactive 2D scene graph for physics-driven wheels, tumbling grids, or dynamic symbol layouts.
- **GSAP:** Rejected. Animates DOM/SVG nodes on the browser layout/paint pipeline (or still requires a canvas renderer underneath); it does not provide WebGL sprite batching, texture atlases, or shaders.
- **Staying on CSS:** Rejected. Hits frame-rate and visual ceilings on multi-reel motion, particles, and rich sprite art; ADR 0001 already marked CSS as a temporary v1 choice for Game visuals.
- **Raw Web Audio API without Howler.js:** Rejected. Requires hand-rolling audio sprites, format fallback, global mute management, and cross-browser unlock quirks that Howler.js already solves in ~10 KB gzipped.
