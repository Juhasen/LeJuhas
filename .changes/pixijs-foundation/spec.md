# PixiJS Foundation for Game Visuals and Audio

Issue: #56

## Problem Statement

LeJuhas Games currently render entirely with React DOM and plain CSS, with no shared audio system or asset pipeline. As Games move toward richer visuals (smooth reel animations, sprite art, particles) and sound effects, there is no reusable PixiJS canvas host, no lazy-loaded asset loader, no global mute control, no shared reduced-motion helper for canvas animations, no asset licensing convention, and no Vitest/jsdom strategy for testing Pixi-backed Games.

## Solution

Establish the shared PixiJS v8 + `@pixi/react` + Howler.js foundation recorded in [ADR 0002](../../docs/adr/0002-pixijs-and-howler-foundation.md):

1. **Shell mute toggle & audio store:** Add a dependency-free Zustand store (`src/audio/audioStore.ts`, persisted under `lejuhas-audio`, muted by default) and wire a global mute toggle button into `TopBar`. Keep `howler` out of the shell bundle.
2. **Lazy audio manager:** Add `src/audio/soundManager.ts` (wrapping Howler.js) that syncs with `useAudio`, gates playback until the first user gesture, supports single sounds and audio sprites, and exposes `unload()` for clean teardown.
3. **Reusable Pixi canvas host:** Add `src/pixi/PixiStage.tsx` using `@pixi/react` `<Application>` with container `resizeTo`, capped device pixel ratio (`autoDensity` + `Math.min(dpr, 2)`), asset loading screen with progress/error/retry states, and clean unmount teardown.
4. **Shared reduced-motion helper:** Add `src/pixi/reducedMotion.ts` (`prefersReducedMotion` and `useReducedMotion`) so Pixi scenes honour `prefers-reduced-motion`.
5. **Throwaway verification route:** Add a lazy-loaded `/games/_pixi-demo` route (`src/pixi/PixiDemo.tsx`) outside `GAMES` (so the Lobby stays clean) that mounts `<PixiStage>`, loads a small committed CC0 demo asset, animates a simple scene respecting reduced motion, and proves Pixi + Howler stay in a lazy chunk.
6. **Asset convention & `ASSETS.md`:** Document the per-Game asset directory structure, naming, texture atlases, compressed audio formats, allowed licenses (AI-generated, CC0, CC-BY), and the tracking table in root `ASSETS.md`.
7. **Testing strategy:** Provide a shared Vitest/jsdom mock (`src/test/mockPixi.tsx`) for `@pixi/react` and `pixi.js` `Assets`, keeping unit/component tests fast in jsdom while validating real WebGL rendering in Playwright.

## User Stories

1. **As a player**, I want sound muted by default with a persistent mute toggle in the top bar so that games never play unexpected audio and remember my preference across reloads.
2. **As a player**, I want the Lobby to load quickly without downloading game graphics or audio engines until I open a Game.
3. **As a player with motion sensitivity**, I want canvas-rendered Game animations to respect my system `prefers-reduced-motion` setting.
4. **As a developer porting a Game**, I want a reusable Pixi canvas host, asset loader, audio bank helper, asset licensing table, and Vitest mock so I can port each Game's presentation without rebuilding boilerplate or breaking CI.

## Repo facts

- **Build / test / lint / format:** `npm run check` (`format:check && lint && test && build`); `npm test` (`vitest run`); targeted: `npx vitest run <path>`; `npm run format` (`prettier --write .`); `npm run lint` (`eslint .`); `npm run build` (`tsc -b && vite build`). New worktree needs `npm ci` first.
- **Start / redeploy / health check:** `npm run dev` (`http://localhost:5173/`); production preview: `npm run build` then `npm run preview` (`http://localhost:4173/`). Frontend-only static SPA, no backend.
- **Relevant files and interfaces:**
  - `src/router.tsx` (`routes` array using React Router v8 `lazy` + `HydrateFallback: GameLoadingFallback`).
  - `src/games/registry.ts` (`GAMES: readonly GameDefinition[]`, `GameDefinition`).
  - `src/shell/AppShell.tsx`, `src/shell/TopBar.tsx` (`.top-bar__actions`, `.icon-button` 44×44px).
  - `src/wallet/walletStore.ts` (Zustand `persist` pattern with `version: 1`, `merge` validation, `onRehydrateStorage` corrupt-storage fallback).
  - `src/test/setup.ts` (global `afterEach` store resets + `localStorage.clear()`).
  - `src/index.css.test.ts` (enforces game styles stay out of `src/index.css`).
  - `vite.config.ts` (Vitest `jsdom`, `pool: 'vmThreads'`, `globals: false`).
  - `tsconfig.app.json` (`strict` / `verbatimModuleSyntax`, `allowImportingTsExtensions`, `erasableSyntaxOnly`).
- **Decisions already made:**
  - `docs/adr/0001-v1-frontend-stack.md`: Vite + React 19 + TS SPA, React Router v8, Zustand + `localStorage`, plain CSS, Vitest + jsdom + RTL.
  - `docs/adr/0002-pixijs-and-howler-foundation.md`: PixiJS v8 + `@pixi/react` v9 + Howler.js, lazy-loaded per Game, muted by default, `ASSETS.md` license tracking.
  - `AGENTS.md`: game styles beside each game, never in `src/index.css`.
- **Stack packages:** Web Frontend — `frontend-design`, `accessibility`, `performance`.

## Implementation Decisions

### Dependencies (`package.json`)

- Add runtime dependencies: `pixi.js` (`^8.24.0`), `@pixi/react` (`^9.0.0`), `howler` (`^2.2.4`).
- Add dev dependency: `@types/howler` (`^2.2.13`).
- Note: `@pixi/react` v9 declares `@pixi/3d` as an optional peer dependency; do not install `@pixi/3d`.

### Global Audio Store & Shell Mute Toggle

- **`src/audio/audioStore.ts`** (zero `howler` or `pixi.js` imports — safe for the Lobby/shell bundle):
  - Exports `DEFAULT_MUTED = true`, `AudioState` (`muted: boolean`, `toggleMute(): void`, `setMuted(muted: boolean): void`), and `useAudio` Zustand store persisted to `localStorage` under key `lejuhas-audio` (`version: 1`).
  - Mirrors `src/wallet/walletStore.ts` corrupt-storage handling: `merge` accepts persisted state only when `typeof persisted.muted === 'boolean'`, otherwise restores `{ muted: DEFAULT_MUTED }`; `onRehydrateStorage` resets to defaults via `queueMicrotask` on JSON parse error.
  - Reset `useAudio.setState({ muted: DEFAULT_MUTED })` in `src/test/setup.ts` `afterEach`.
- **`src/shell/TopBar.tsx`**:
  - Add a mute toggle `<button type="button" className="icon-button">` in `.top-bar__actions` before the Settings button.
  - Accessibility: fixed accessible name `aria-label="Mute sound"`, toggle state `aria-pressed={muted}`, tooltip `title={muted ? 'Unmute sound' : 'Mute sound'}`, and an `aria-hidden="true"` speaker SVG (muted cross vs sound waves). Inherits `.icon-button` 44×44px target size and `:focus-visible` ring.

### Lazy Audio Manager

- **`src/audio/soundManager.ts`** (imports `Howl`, `Howler` from `howler` — imported only from lazy Game chunks):
  - Subscribes to `useAudio` once on module load and calls `Howler.mute(useAudio.getState().muted)` initially and on every `muted` change.
  - Gesture unlock: tracks an `unlocked` boolean; attaches capture listeners on `window` for `pointerdown` and `keydown` (when `typeof window !== 'undefined'`). When either fires, it marks audio unlocked, removes both `pointerdown` and `keydown` listeners, and calls `Howler.ctx?.resume()?.catch(() => {})` (guarding against `Howler.ctx` being absent before a `Howl` is constructed or rejecting in restricted/headless environments).
  - Exports `SoundDef` (`src: string | string[]`, `volume?: number`, `loop?: boolean`, `sprite?: Record<string, [number, number] | [number, number, boolean]>`) and `createSoundBank<K extends string>(manifest: Record<K, SoundDef>)` returning `{ play(key: K, sprite?: string): void; stop(key?: K): void; unload(): void }`.
  - `play()` is a no-op while `!unlocked` or `useAudio.getState().muted` is `true`, so audio never starts before a user gesture or while muted.
  - `stop(key)` stops the specified `Howl` instance; calling `stop()` with no `key` stops every `Howl` instance in the bank.
  - `unload()` calls `.unload()` on every `Howl` instance in the bank so leaving a Game frees audio buffers.
  - Exports `resetSoundManagerForTests()` which resets `unlocked = false` and re-attaches both `pointerdown` and `keydown` gesture listeners so subsequent tests in the same file can unlock audio independently.

### Shared Reduced-Motion Helper

- **`src/pixi/reducedMotion.ts`** (zero `pixi.js` imports):
  - `prefersReducedMotion(): boolean` — safely checks `typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches`.
  - `useReducedMotion(): boolean` — React hook that returns the current preference and updates on `MediaQueryList` `change` events, cleaning up the listener on unmount.

### Reusable Pixi Canvas Host

- **`src/pixi/PixiStage.tsx`** and **`src/pixi/pixi-stage.css`** (CSS imported by `PixiStage.tsx`, NOT in `src/index.css`):
  - Props:
    - `ariaLabel: string`
    - `assets?: readonly { alias: string; src: string }[]`
    - `background?: string | number` (default `'#0b1410'`)
    - `backgroundAlpha?: number` (default `1`)
    - `antialias?: boolean` (default `true`)
    - `loadingLabel?: string` (default `'Loading game assets…'`)
    - `className?: string`
    - `children: ReactNode`
  - Wrapper `<div ref={containerRef} role="region" aria-label={ariaLabel} aria-busy={isLoading} className={...}>` with relative positioning and full-container sizing (`role="region"` gives `aria-label` valid landmark semantics while still allowing interactive error/retry controls inside).
  - When `assets` is non-empty, loads assets via `Assets.load` (registering aliases or passing `{ alias, src }`) with a progress callback (0..1). Key the asset-loading effect by a serialized `alias`/`src` signature (e.g. `assets.map((a) => `${a.alias}\0${a.src}`).join('\n')`) rather than `assets` array reference identity so parent re-renders with inline array literals do not reload assets or unmount/remount `<Application>`. Shows a centered loading overlay (`role="status"`, `aria-live="polite"`, progress percentage) until resolved. Guards state updates with a `cancelled` flag on unmount so late resolutions never warn or update unmounted state.
  - On load failure, renders an error overlay (`role="alert"`) with a clear message and a `Retry` `<button type="button">` that re-triggers loading.
  - Once ready (or immediately when `assets` is empty/omitted), mounts `@pixi/react`'s `<Application>` with:
    - `resizeTo={containerRef}`
    - `autoDensity={true}`
    - `resolution={Math.min(window.devicePixelRatio || 1, 2)}`
    - `background`, `backgroundAlpha`, `antialias`
  - Clean destroy on unmount: `@pixi/react` `<Application>` tears down the Pixi `Application` and WebGL context on unmount; `PixiStage` cancels any pending asset load.

### Throwaway Verification Route (`PixiDemo`)

- **`src/pixi/PixiDemo.tsx`**, **`src/pixi/pixi-demo.css`**, and **`src/pixi/assets/demo-chip.svg`** (original CC0 SVG emblem):
  - Lazy route in `src/router.tsx`: `{ path: 'games/_pixi-demo', lazy: async () => ({ Component: (await import('./pixi/PixiDemo.tsx')).PixiDemo }), HydrateFallback: GameLoadingFallback }`.
  - NOT added to `GAMES` in `src/games/registry.ts`, so the Lobby card list and existing Lobby tests stay unchanged.
  - Imports `demo-chip.svg?no-inline` so Vite emits a real `.svg` asset URL in production builds (avoiding Vite's 4 KiB `assetsInlineLimit` data-URI inlining, which can break PixiJS v8 extension-based parser detection).
  - Imports `createSoundBank` from `src/audio/soundManager.ts` (initializing an empty/demo bank on mount and calling `unload()` on unmount) so Vite genuinely bundles `howler` alongside `pixi.js` and `@pixi/react` into the lazy `PixiDemo` chunk while keeping `dist/assets/index-*.js` free of both.
  - Registers Pixi display classes via `extend({ Container, Graphics, Sprite })` from `@pixi/react`, mounts `<PixiStage assets={[{ alias: 'demo-chip', src: demoChipUrl }]} ariaLabel="PixiJS foundation demo">`, renders the loaded texture sprite plus a subtle rotation driven by `useTick` that pauses when `useReducedMotion()` is `true`, and displays a Back to Lobby link plus reduced-motion/mute status readout.

### Asset Convention & `ASSETS.md`

- Create root **`ASSETS.md`** containing:
  - **Allowed sources & license rule:** Only AI-generated art, CC0, or CC-BY (with attribution) packs (e.g. Kenney, OpenGameArt, CC0 sound libraries). No paid, watermarked, or unlicensed assets.
  - **Directory & naming convention:** Per-Game assets live beside each Game under `src/games/<slug>/assets/` (`sprites/` for texture atlases `<name>.json` + `<name>.webp`/`.png` and standalone sprites; `audio/` for compressed `.webm`/`.ogg` Opus with `.mp3` fallback or audio sprites). Lowercase `kebab-case` filenames. Imported via Vite static/URL imports so assets stay in each Game's lazy chunk.
  - **Asset tracking table:** `| File | Game | Type | Source | License | Attribution |`, populated with the initial row for `src/pixi/assets/demo-chip.svg`.

### Vitest / jsdom Test Strategy

- **`src/test/mockPixi.tsx`**: Reusable helper module for Vitest tests of Pixi-backed components:
  - Provides a mock factory for `@pixi/react` where `<Application>` renders `<div data-testid="pixi-application" data-background={...} data-resolution={...} data-auto-density={...}>{children}</div>`, `extend` is a no-op, `useTick` is a no-op, and `useApplication` returns a stub `{ app }`.
  - Provides a mock helper for `pixi.js` `Assets.load` (controllable resolve/reject/progress) so tests can assert loading, error/retry, and loaded states deterministically in jsdom.
- Pure Game math continues to be unit-tested directly without React or Pixi.

## Testing Decisions

- **Validation platforms:** web
- **Shared resources:** none
- **Unit / Integration Tests**:
  - Run `npx vitest run src/audio src/pixi src/shell` while iterating, and `npm run check` (`format:check && lint && test && build`) before reporting.
  - `src/audio/audioStore.test.ts` (seam: Zustand store + `localStorage`; prior art: `src/wallet/walletStore.test.ts`): defaults to `muted: true`, toggles and persists under `lejuhas-audio`, recovers to `muted: true` on corrupt JSON or invalid payload.
  - `src/audio/soundManager.test.ts` (seam: `createSoundBank` with `vi.mock('howler')`; new seam, no prior audio code): syncs `Howler.mute` with `useAudio`, blocks playback before user gesture, plays after pointer/key gesture when unmuted, stays silent when muted, `stop()` without key stops all sounds, `unload()` unloads all `Howl` instances, and `resetSoundManagerForTests()` re-arms gesture unlock for subsequent tests.
  - `src/shell/TopBar.test.tsx` (seam: `MemoryRouter` + `RouterProvider` + `userEvent`; prior art: `src/router.test.tsx`, `src/shell/SettingsDialog.test.tsx`): mute button renders in `TopBar` with `aria-label="Mute sound"` and `aria-pressed="true"` by default, toggles `aria-pressed` on click, persists across remount.
  - `src/pixi/reducedMotion.test.tsx` (seam: `prefersReducedMotion` & `useReducedMotion` with stubbed `window.matchMedia`; new seam): returns `false` when `matchMedia` is absent or unmatched, `true` when matched, updates reactively on `change` events.
  - `src/pixi/PixiStage.test.tsx` (seam: `PixiStage` with `src/test/mockPixi.tsx`; new seam): renders `role="region"` with `aria-label={ariaLabel}`, shows loading status while `Assets.load` is pending, renders error alert + Retry button on rejection and recovers on retry, renders `<Application>` with `autoDensity` and capped `resolution`, does not re-trigger `Assets.load` on re-render with a new array reference containing identical asset entries, and ignores late resolve after unmount.
  - `src/pixi/PixiDemo.test.tsx` (seam: `routes` at `/games/_pixi-demo` with `src/test/mockPixi.tsx`; prior art: `src/router.test.tsx`): lazy-loads `/games/_pixi-demo` inside `AppShell` and mounts the stage.
  - Bundle isolation check: after `npm run build`, verify `dist/index.html` and the main entry JS chunk (`dist/assets/index-*.js`) do not reference or preload PixiJS or Howler chunks, while the lazy chunk for `PixiDemo` exists separately.
- **Local Deployment Check**:
  - Run `npm run build` and start `npm run preview` (`http://localhost:4173/`). Verify `/` returns HTTP 200.
- **Web / HTTP Gateway Verification (`playwright-cli`)**:
  - Open `/` (Lobby) in headless Chromium:
    - Verify zero console errors and zero network requests for Pixi/Howler chunks on Lobby load.
    - Verify the TopBar mute button is present with `aria-pressed="true"`, click to unmute (`aria-pressed="false"`), reload page, and confirm `aria-pressed="false"` persists from `localStorage`.
  - Navigate to `/games/_pixi-demo`:
    - Verify the lazy chunk loads on demand, a real `<canvas>` mounts inside the stage with non-zero width/height, and zero console/WebGL errors occur.
    - Resize the viewport and verify the `<canvas>` dimensions update.
    - Test with `prefers-reduced-motion: reduce` emulated and confirm the demo reports reduced motion active.
    - Navigate back to `/` (Lobby) and verify clean unmount with zero console errors.
- **Mobile App Flow Verification (`maestro`)**: n/a (not selected)
- **Hyper-V Lab Verification (`hyperv-lab`)**: n/a (not selected)
- **Manual Verification**:
  - Review `docs/adr/0002-pixijs-and-howler-foundation.md` and `ASSETS.md` for clarity, license rules, and accurate rejected alternatives.

## Out of Scope

- Porting any existing Game (Slot Machine, Timber Rush, Gold Vault, Crown Cascade, Lucky Wheel Show, Blackjack, Mines, Rocket Crash, European Roulette) to PixiJS or adding game-specific art/SFX.
- Adding a volume slider or per-channel (music vs SFX) mixer UI in the shell (a single global mute toggle is sufficient for this foundation).
- Adding a Pixi demo card to the public Lobby game grid.

## Further Notes

- Probed: npm registry -> `pixi.js` (8.24.0), `@pixi/react` (9.0.0, peerDependencies: `react >=19.0.0`, `pixi.js ^8.2.6`, optional `@pixi/3d ^0.1.0`), `howler` (2.2.4), `@types/howler` (2.2.13). All compatible with the repo's React `^19.3.1` and Vite `^8.4.0`.
- ADR: `docs/adr/0002-pixijs-and-howler-foundation.md` (PixiJS v8 + `@pixi/react` v9 for Game canvas rendering inside React/DOM shell, Howler.js for audio, lazy-loaded per Game, rejected Phaser/Rive/Lottie/GSAP/CSS).
- Decided: Use `@pixi/react` v9 (`^9.0.0`) instead of v8 -> v9 is the current latest release for PixiJS v8 + React 19, keeps `@pixi/3d` optional, and adds bug fixes and stricter event handler types.
- Decided: Split audio into a dependency-free `src/audio/audioStore.ts` (imported by `TopBar`) and a lazy `src/audio/soundManager.ts` (imports `howler`, imported only by Games) -> guarantees neither `howler` nor `pixi.js` enters the Lobby bundle while keeping the mute toggle live in the shell.
- Decided: Expose the throwaway Pixi verification scene on a lazy route `/games/_pixi-demo` NOT registered in `GAMES` -> satisfies real-browser WebGL verification and lazy-chunk verification without polluting the Lobby UI or altering existing Lobby tests.
- Decided: Cap Pixi `resolution` at `Math.min(window.devicePixelRatio || 1, 2)` with `autoDensity: true` -> keeps Retina displays sharp while preventing excessive GPU fill-rate cost on 3×/4× mobile screens.
- Decided: Use fixed `aria-label="Mute sound"` with `aria-pressed={muted}` on the TopBar toggle button -> avoids the screen-reader double-negative pitfall of changing both label and `aria-pressed` simultaneously.
- Decided: Keep `GLOSSARY.md` unchanged -> this Delivery adds rendering/audio infrastructure rather than new casino domain terms.
