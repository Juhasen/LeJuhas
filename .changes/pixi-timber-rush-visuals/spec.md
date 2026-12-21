# PixiJS visuals and sound for Timber Rush

Issue: #58

## Problem Statement

Timber Rush draws its 5×3 reels with React DOM, inline SVG `SymbolIcon`s and CSS keyframes (`timber-reel-spin-*`, `slot-win-pop`, `slot-paylines-fade`). It has no sound. The PixiJS/Howler foundation from #56 (ADR 0002) now exists, and Timber Rush should be the first Game to use it: a real lumberjack-forest scene with wood-carved symbol art, an axe-chop Wild, falling leaves, a Free Spins scene change, and axe chops, forest ambience and birds for sound. Rules, payouts, RTP and Wallet behaviour must not change.

## Solution

Keep `TimberRush.tsx` as the owner of all game state, Wallet calls, timers and DOM controls. Replace only the reel board with a `PixiStage` that renders a new presentational `TimberRushScene`. The scene gets props (grid, reel strips, durations, wins, Feature state) and animates with `useTick` and refs, with no React state per frame. The existing settle timer stays the source of truth, so the Spin, Free Spins and Wallet logic and its tests keep working. A visually hidden DOM mirror of the settled grid replaces the DOM cells for screen readers and tests. Art is original SVG authored for this project. Sound is original audio synthesized with ffmpeg and encoded to Opus `.webm` with an `.mp3` fallback. Both are CC0 and listed in `ASSETS.md`. `TimberRush.tsx` plays sound through the foundation's `createSoundBank`, which already gates on the global mute and on the user-gesture unlock.

## User Stories

1. **As a player**, I want Timber Rush to look like a misty pine forest with wood-carved symbols so that the Game feels polished and themed.
2. **As a player**, I want reels that spin and land smoothly, a Wild that lands with an axe chop, and leaves drifting across the scene so that the Game feels alive.
3. **As a player**, I want the scene to change visibly when Free Spins start and change back when they end so that I always know which mode I am in.
4. **As a player**, I want axe chops on reel stops, win sounds and forest ambience with birds, muted until I unmute them, so that sound adds to the Game without surprising me.
5. **As a player who prefers reduced motion**, I want the reels to settle without scrolling, and no drifting leaves or swinging axes, so that the Game stays comfortable to use.
6. **As a screen-reader user**, I want the settled symbols and results announced as they are today so that the canvas does not lock me out.

## Repo facts

- **Build / test / lint / format:** `npm ci` first in a new worktree. `npm run check` (`format:check && lint && test && build`). `npm test` (`vitest run`). While iterating: `npx vitest run src/games/timber-rush`. `npm run format` (prettier). `npm run lint` (eslint). `npm run build` (`tsc -b && vite build`).
- **Start / redeploy / health check:** `npm run dev` (`http://localhost:5173/`). Production: `npm run build`, then `npm run preview` (`http://localhost:4173/`). Static SPA with no backend or env vars. Game route: `/games/timber-rush`.
- **Relevant files and interfaces:**
  - `src/games/timber-rush/TimberRush.tsx`: state, `handleSpin`, settle timer (`settleTimerRef`), Free Spins persistence, the `role="status"` result text, bets, Spin button, summary `<dialog>`. Props: `createSpinRng`, `onOpenSettings`, `reelDurationsMs`.
  - `src/games/timber-rush/reelAnimation.ts`: `REEL_DURATIONS_MS`, `REEL_FILLER_COUNTS`, `REDUCED_MOTION_SPIN_MS`, `buildReelStrip`, `getPaylineSvgPoints`, `getWinningCellKeys`. Tested in `reelAnimation.test.ts`.
  - `src/games/timber-rush/math.ts` and `featureStorage.ts`: pure; they must stay byte-for-byte unchanged. `SYMBOLS` ids: `j q k a pine saw axe bear wild scatter`.
  - `src/games/timber-rush/SymbolIcon.tsx`: inline SVG icons, used by `TimberRush.tsx` and `PaytableDialog.tsx` (lines 83, 128).
  - `src/games/timber-rush/timber-rush.css`: the reel, cell, strip, payline and keyframe rules plus a `prefers-reduced-motion` block (lines 91–282, 605+).
  - `src/pixi/PixiStage.tsx`: `PixiStage({ ariaLabel, assets: {alias, src}[], background, loadingLabel, className, children })`. It shows a loading overlay with %, an error state with Retry, and `<Application resizeTo>`.
  - `src/pixi/reducedMotion.ts`: `prefersReducedMotion()`, `useReducedMotion()`.
  - `src/audio/soundManager.ts`: `createSoundBank(manifest: Record<K, SoundDef>)` returns `play`, `stop`, `unload`. `play` does nothing before a gesture unlock or while muted. `Howler.mute` follows `useAudio`.
  - `src/audio/audioStore.ts`: `useAudio` (`muted`, default `true`, key `lejuhas-audio`). The TopBar mute toggle sets it.
  - `src/pixi/PixiDemo.tsx`: prior art for `extend`, `useTick`, `useApplication`, `Assets.get`, `?no-inline` imports, and the sound-bank lifecycle.
  - `src/test/mockPixi.tsx`: `createPixiReactMock()`, `createAssetsMock()`. `src/test/setup.ts` resets `useAudio`.
  - `src/index.css.test.ts`: game styles stay out of `src/index.css`.
  - `ASSETS.md`: allowed sources, `src/games/<slug>/assets/{sprites,audio}/`, kebab-case names, `?no-inline`, and the tracking table.
- **Decisions already made:** ADR 0002 sets PixiJS v8 + `@pixi/react` v9 + Howler, lazy per Game, muted by default, and keeps bet controls and dialogs in React/DOM. ADR 0001 sets the Vite/React/Zustand stack. `CODING_STANDARDS.md`: a discreet `aria-label` on animated surfaces, outcome UI waits for the animation, stable effect callbacks, and contrast on game surfaces. Glossary terms: Game, Spin, Bet, Payline, Wild, Scatter, Free Spins, Feature, Wallet, Balance.
- **Stack packages:** Web Frontend: `frontend-design`, `accessibility`, `performance`.

## Implementation Decisions

### Unchanged

- `math.ts`, `featureStorage.ts`, `index.ts`, the Wallet, the history code and `src/pixi/*` stay unchanged. So do the existing `reelAnimation.ts` constants, `buildReelStrip` and `getWinningCellKeys`.
- `TimberRush.tsx` keeps every piece of game logic: `handleSpin`, the settle timer, crediting, Free Spins persistence and hydration, the summary dialog, focus restore, the status text and the insufficient-funds hint. Spin is not blocked while Pixi assets load. The game logic does not depend on the canvas.
- In `handleSpin`, replace the inline `window.matchMedia(...)` check with `prefersReducedMotion()` from `src/pixi/reducedMotion.ts`. The behaviour is the same: 150 ms settle and no strips.

### Assets (`src/games/timber-rush/assets/`)

- `sprites/` holds original SVGs authored for this project (CC0). Each sets `width`/`height` attributes at 2× its use size, because Pixi rasterizes an SVG at its native size and the stage resolution is capped at 2.
  - Symbols, each 256×256: `symbol-j.svg`, `symbol-q.svg`, `symbol-k.svg`, `symbol-a.svg` (letters carved into wooden plaques), `symbol-pine.svg`, `symbol-saw.svg`, `symbol-axe.svg`, `symbol-bear.svg` (carved wood medallions), `symbol-wild.svg` (an axe bedded in a stump, with "WILD" carved in), `symbol-scatter.svg` (a glowing golden pinecone).
  - Backgrounds, 2000×1200 with a 1000×600 viewBox: `forest-day.svg` (layered misty pines, cool green) and `forest-dusk.svg` (the same silhouette in amber and ember tones, for Free Spins).
  - `reel-frame.svg`: a log-and-bark frame around the 5×3 window. `leaf.svg`: a single leaf, tinted per sprite. `wood-chip.svg`: a chip particle.
- `audio/` holds original audio synthesized with `ffmpeg` (lavfi `anoisesrc`/`aevalsrc` plus filters), CC0. Each sound is a `<name>.webm` (libopus) and `<name>.mp3` (libmp3lame) pair:
  - `ambience` (seamless loop of about 20 s: filtered wind noise plus sparse synthesized bird chirps)
  - `spin-start` (wooden creak/whoosh)
  - `reel-stop` (light axe chop)
  - `wild-chop` (heavy chop plus wood crack)
  - `win` (wooden marimba-like knock chime)
  - `free-spins-start` (creak then a falling-tree thud)
  - `free-spins-end` (short birdsong flourish)
  - Keep each SFX under 1.5 s and under 40 KB per file.
- `src/games/timber-rush/timberAssets.ts` is the one manifest. It imports every file with `?no-inline` and exports:
  - `SYMBOL_ART: Record<SymbolId, string>` (URL per symbol)
  - `TIMBER_ASSETS: readonly PixiAssetEntry[]`: the 15 SVG sprites only, never audio (Howler loads audio). Each alias is `timber-<file stem>` (for example `timber-leaf`), because the Pixi `Assets` cache is global across Games.
  - `TIMBER_SOUNDS: Record<TimberSound, SoundDef>`, with `ambience` set to `loop: true, volume: 0.35` and the SFX at volume 0.6–0.9
  - `type TimberSound = 'ambience' | 'spinStart' | 'reelStop' | 'wildChop' | 'win' | 'freeSpinsStart' | 'freeSpinsEnd'`.
- `ASSETS.md` gets one table row per file (15 SVG + 14 audio). Source is `Original (authored in repo)` for SVGs and `Original (synthesized with ffmpeg)` for audio. Licence `CC0`, attribution `LeJuhas`, Game `timber-rush`.

### Rendering (`TimberRush.tsx` + new `TimberRushScene.tsx`)

- `TimberRush.tsx` replaces the `.timber__grid` DOM board and the payline `<svg>` with:
  - `<PixiStage ariaLabel="Timber Rush reels" assets={TIMBER_ASSETS} loadingLabel="Loading Timber Rush…" background="#1b2a22" className="timber__stage">`, wrapping `<TimberRushScene … />`.
  - A visually hidden mirror next to the stage: `<div role="group" aria-label="Reel symbols" className="visually-hidden" aria-busy={isSpinning || undefined}>`. It holds 15 `<span data-row data-col data-symbol data-winning>` holding `symbol.label`, in reel (column-major) order as today. They show the settled `grid` and update only on settle, never per frame.
- `TimberRushScene` props are `{ grid, reelStrips, spinId, settleId, reelDurationsMs, paylineWins, scatterWin, featureActive }`. `settleId` is `spinCount`. The scene reads `useReducedMotion()` itself. It calls `extend({ Container, Sprite, Graphics })` and gets textures with `Assets.get(alias)`.
  - Virtual layout is 1000×600, scaled uniformly to `app.screen` and centered. The cell is 150, so the reel window is 750×450 at (125, 75).
  - Layer order: background (day/dusk), leaves back layer, reel window (masked), paylines, frame, wood chips, leaves front layer.
  - **Reel spin:** while `reelStrips` is non-null, each reel renders its strip and scrolls with `getReelOffset(elapsed, reelDurationsMs[i], strip.length)`, measured from the `spinId` change. Mapping: the visible top row is strip index `strip.length - 3 - offset`, and the strip's y is `-(strip.length - 3 - offset) * 150`. So at offset 0 the last 3 rows (`prevCol`) show, and at the end the first 3 rows (`nextCol`) show, matching the old keyframes (the strip moves down). If the scene mounts while `reelStrips` is already non-null (assets finished loading or Retry succeeded mid-Spin), it uses its mount time as the start. The settle timer still ends the Spin, and the settled grid then replaces the strips. A reel that has landed gets a small squash bounce (scale-y 0.96→1, 120 ms). Animation lives in refs and `useTick`, with no React state per frame.
  - **Win presentation:** after settle, winning cells (`getWinningCellKeys`) pulse (scale 1→1.08, ~900 ms loop) and other cells drop to alpha 0.4. Each `PaylineWin` is drawn as an amber (`#f0a830`) 6 px polyline with a dark 10 px under-stroke, through cell centres from `getPaylinePoints(positions, 150)`.
  - **Axe-chop Wild:** on each `settleId` change, every Wild on the grid plays a 500 ms chop: the axe pivots back about 25° and slams down, a scale punch to 1.12, a 4 px stage shake, and a burst of 10 pooled `wood-chip` sprites with gravity.
  - **Falling leaves:** a fixed pool of 24 `leaf` sprites (split back/front), created once. Each drifts down with sine sway and spin and wraps to the top. Tints are greens by day and ambers/reds in Free Spins.
  - **Free Spins scene change:** when `featureActive` flips, the dusk background crossfades over the day background in 800 ms, the leaf tints change, and the frame gets a warm tint. It reverses when the Feature ends.
  - **Reduced motion:** `reelStrips` is already null, so the reels just show the grid. No leaves render, there is no pulse, chop, shake or chips, and the scene change is instant. The highlight and paylines are still drawn statically.
- Delete `SymbolIcon.tsx`. `PaytableDialog.tsx` renders `<img src={SYMBOL_ART[id]} alt="" width="32" height="32">` in `.timber-paytable__icon`, because the label text sits beside it.
- `timber-rush.css`:
  - Delete the `.timber__grid*`, `.timber__reel*`, `.timber__cell*`, `.timber-symbol*` and `.timber__paylines*` rules, the `@keyframes timber-reel-spin-*`, `slot-win-pop` and `slot-paylines-fade` keyframes, and their reduced-motion overrides.
  - Add `.pixi-stage.timber__stage { aspect-ratio: 5 / 3; height: auto; min-height: 0; }`. The double class is needed: `pixi-stage.css` loads after `timber-rush.css` and has `.pixi-stage { height: 100%; min-height: 20rem }` at equal single-class specificity. and widen `.timber` `max-width` to `48rem`.
  - Style the loading overlay inside `.timber__stage` with timber colours (bark background, amber text) by scoping `.timber__stage .pixi-stage__overlay`. Do not edit `src/pixi/pixi-stage.css`.
- `reelAnimation.ts`:
  - Add `getReelOffset(elapsedMs, durationMs, stripLength): number`. It returns the rows scrolled, from 0 to `stripLength - 3`, eased with cubic-out and clamped at both ends.
  - Replace `getPaylineSvgPoints` with `getPaylinePoints(positions, cellSize): number[]`, a flat `[x0, y0, x1, y1, …]` list of cell centres for `Graphics.poly`. The SVG overlay that used it is gone.

### Sound (`TimberRush.tsx`)

- Create the bank in a mount effect with `createSoundBank(TIMBER_SOUNDS)`, keep it in a ref, and call `unload()` on unmount. This follows `PixiDemo`.
- Triggers:
  - Spin click: `spinStart`.
  - With motion: one `reelStop` per reel at `reelDurationsMs[i]` after the click, using timers kept in a ref and cleared on unmount. With reduced motion: a single `reelStop` at settle.
  - At settle, never earlier, because outcome sounds must not spoil the reveal:
    - `wildChop` when the result grid has a Wild
    - `win` when `totalPayout > 0`
    - `freeSpinsStart` when `freeSpinsAwarded > 0` (trigger or retrigger)
    - `freeSpinsEnd` when an in-session Feature finishes and the summary opens.
- Ambience starts on the first Spin click, or when `useAudio.muted` turns `false`, if it is not already on. It is tracked in a ref and set only while `muted === false`. It stops when `muted` turns `true`. Both moments are user gestures, so the bank is unlocked. Ambience is never started on mount.
- The global mute and the default-muted state are enforced by `soundManager`/`Howler.mute`. The component adds no mute logic of its own beyond the ambience start/stop.

### Performance and loading

- Pixi, Howler and every Timber Rush asset are imported only from the lazy `timber-rush` route chunk (and the existing demo route). Nothing new is imported from the shell or Lobby.
- Each frame mutates existing sprites only: no `new Sprite`, `Graphics` re-draw or React `setState` inside `useTick`. Payline `Graphics` is redrawn only when `paylineWins` changes. No filters are used. The particle pools are fixed (24 leaves, 10 chips per Wild).

## Testing Decisions

- **Validation platforms:** web
- **Shared resources:** none
- **Unit / Integration Tests**:
  - Seam rule: use the existing `TimberRush` component seam (`TimberRush.test.tsx`, RTL + fake timers) for behaviour, and the existing `reelAnimation.test.ts` for the new pure helpers. Canvas pixels are covered in the browser only.
  - Command: `npx vitest run src/games/timber-rush` while iterating, and `npm run check` before reporting.
  - `TimberRush.test.tsx` setup:
    - `vi.mock('@pixi/react')` via `createPixiReactMock()` (prior art: `src/pixi/PixiDemo.test.tsx`).
    - `vi.mock('pixi.js')` with `Assets.load` resolving at once and `Assets.get` returning `{}`.
    - `vi.mock('./TimberRushScene.tsx')` as a stub `<div data-testid="timber-scene">` that exposes `featureActive`, `reelStrips !== null` and the payline ids as `data-*` attributes.
    - `vi.mock('../../audio/soundManager.ts')` returning a bank with `play`/`stop`/`unload` spies.
  - `TimberRush.test.tsx` updated cases:
    - 15 `[data-symbol]` cells in the `Reel symbols` group, and the stage region `Timber Rush reels` is present.
    - The 3× Bear win: 3 `[data-winning="true"]` cells and the scene stub gets payline `middle` (replaces the polyline `points` check).
    - The reduced-motion case: the stub gets `reelStrips === null` and settles at 150 ms.
    - The Free Spins flow: the stub's `featureActive` is true during the Feature and false after the summary.
    - All other existing assertions keep passing as they are.
  - New sound cases:
    - `spinStart` on click.
    - `reelStop` fires 5 times by `MAX_REEL_DURATION`.
    - `win` is not played before settle and is played after.
    - `wildChop` plays for `WILD_WIN_GRID`.
    - `freeSpinsStart` plays on the trigger, and `freeSpinsEnd` when the summary opens.
    - Ambience: not played while `muted` is `true`. Played once on Spin after `useAudio.setState({ muted: false })`. `stop('ambience')` on re-mute. `unload` on unmount.
  - `reelAnimation.test.ts`:
    - `getReelOffset` mapping: for a 12-row strip, offset 0 → top row index 9 (`prevCol` visible) and the final offset 9 → top row index 0 (`nextCol` visible).
    - `getReelOffset`: 0 at t=0, `stripLength - 3` at and after the duration, monotonic in between, and clamped for negative time.
    - `getPaylinePoints` for 3×, 4× and 5× positions (replaces the `getPaylineSvgPoints` test).
  - `src/router.test.tsx`: its two Timber Rush cases (Lobby card click and direct `/games/timber-rush`) now load the real Game chunk. Add file-level mocks:
    - `vi.mock('@pixi/react')` via `createPixiReactMock()`.
    - `vi.mock('pixi.js')` with an `Assets.load` that never resolves, so the stage stays in its loading overlay and the scene never mounts in jsdom.
    - `vi.mock('howler')` with a `MockHowl` plus `Howler.mute`/`ctx.resume`. Prior art: `src/pixi/PixiDemo.test.tsx`.
    - The existing heading assertions stay as they are.
  - `math.test.ts` (RTP) and `featureStorage.test.ts` run unchanged and pass.
  - `git diff main -- src/games/timber-rush/math.ts src/games/timber-rush/featureStorage.ts` is empty.
- **Local Deployment Check**:
  - Run `npm run build`, then `npm run preview`. `/` and `/games/timber-rush` return HTTP 200.
  - Bundle isolation: `dist/index.html` and the entry `dist/assets/index-*.js` contain no library fingerprints: `WebGLRenderer`, `HowlerGlobal`, `new Howl`, `autoDetectRenderer`. Do not grep for plain `pixi`, because the entry already contains the `games/_pixi-demo` route path. `dist/index.html` has no `modulepreload` of the Timber Rush chunk. Timber Rush SVG/audio files are emitted as separate `dist/assets/*` files, not inlined as data URIs.
  - `grep -n "@keyframes timber-reel\|timber__reel-strip\|slot-win-pop" src/games/timber-rush/timber-rush.css` returns nothing.
- **Web / HTTP Gateway Verification (`playwright-cli`)**:
  - Lobby `/`: no network request for the Timber Rush chunk, Pixi, Howler or any `assets/*.svg|webm|mp3` of Timber Rush.
  - `/games/timber-rush`:
    - The loading overlay "Loading Timber Rush…" appears and then a `<canvas>` mounts inside the `Timber Rush reels` region with non-zero size. There are no console or WebGL errors.
    - Screenshot the idle scene. It must show the forest background, frame and wood symbol art.
    - Check the stage's bounding box has a width/height ratio of 5:3 (±2%) at 1280×800 and at 390×844 viewports.
  - Spin with motion:
    - Screenshot mid-spin (strips moving) and after settle.
    - Force a win and a Wild if needed by spinning until one occurs, or by seeding with a test hook only if one already exists. Do not add one.
    - Screenshot the payline highlight. The amber line contrast against the background must be at least 3:1.
  - Frame rate: during 3 s of spin + leaves, count `requestAnimationFrame` callbacks in the page. The average must be at least 50 fps in headed or GPU-enabled Chromium on the validation laptop. Record the number and the conditions.
  - Free Spins: spin until Free Spins trigger, or preload `localStorage` `FEATURE_STORAGE_KEY` with an active Feature (`remainingSpins: 2`) before navigation. Screenshot the dusk scene and the Feature bar. Finish the Feature and screenshot the return to the day scene.
  - Sound:
    - With default storage, the TopBar mute button is `aria-pressed="true"` and no Howler sound plays after Spin. Check with `Howler._howls.some(h => h.playing())` in the page, which must be false.
    - Click unmute and Spin: ambience and SFX are playing (`playing()` true on at least one howl). Click mute: `Howler._muted === true`.
  - Reduced motion: emulate `prefers-reduced-motion: reduce`, Spin, and check the board settles in about 150 ms with no strip motion. Screenshot after a frame gap and check no leaves are visible.
  - Navigate back to the Lobby during a spin: no console errors, and no sound continues.
- **Mobile App Flow Verification (`maestro`)**: n/a (not selected)
- **Hyper-V Lab Verification (`hyperv-lab`)**: n/a (not selected)
- **Manual Verification**:
  - Look over the screenshots for theme fit (wood-carved symbols, pines, mist, axe-chop Wild, leaves, scene change).
  - Listen to every audio file once for clicks at the loop point and for level balance.
  - Check `ASSETS.md` lists all 29 files.

## Out of Scope

- Changing rules, payouts, RTP, symbol weights, Free Spins logic or Wallet behaviour.
- Porting any other Game (#57, #59–#65), and changes to the shared `src/pixi/*` and `src/audio/*` foundation.
- A volume slider, a separate music/SFX mute, or a per-Game sound setting.
- Texture atlases or spritesheets. Individual SVGs are enough for 15 sprites.
- An in-canvas replacement for the DOM Paytable, summary dialog, Feature bar or bet controls (these stay DOM per ADR 0002).

## Further Notes

- Probed: ffmpeg 7.1 (local, `Gyan.FFmpeg.Essentials`) -> `aevalsrc` noise-plus-sine chop for 0.35 s, encoded with `libopus` 64 kbps to `.webm` (3.1 KB) and with `libmp3lame -q:a 5` to `.mp3` (3.6 KB). Both succeeded. `libvorbis` is also available.
- Probed: kenney.nl -> HTTP 403 to automated fetch, so CC0 packs cannot be fetched by the agent reliably. opengameart.org -> HTTP 200 but has no confirmed matching forest/axe set. This led to the decision to author originals.
- Probed: Context7 `/pixijs/pixijs` (served for v8, current docs) -> SVGs load as textures rasterized at native size × `data.resolution`. `PixiStage` passes no `data`, which is why the SVGs carry 2× native `width`/`height`.
- Unprobed: frame rate on a mid-range laptop -> needs the built app in a real browser. Covered by the Playwright rAF frame-count check under Web verification.
- Decided: Source of art -> original SVGs authored in the repo by the agent, counted as AI-generated and CC0 (no image-generation service is reachable and Kenney blocks automated download. SVG needs no build step and stays sharp at 2× size).
- Decided: Source of sound -> original audio synthesized with local ffmpeg, encoded to Opus `.webm` + `.mp3` (follows the `ASSETS.md` format rule, CC0 with clear provenance, no network dependency). The synthesis commands are not committed (YAGNI). Add a script if the sounds need regenerating.
- Decided: Who owns timing -> the existing React settle timer stays authoritative, and the scene animates to the same `reelDurationsMs` (keeps game logic and its fake-timer tests intact. The scene is pure presentation).
- Decided: Accessibility of the canvas -> the `PixiStage` region is labelled `Timber Rush reels`, plus a visually hidden `Reel symbols` group mirroring the settled grid (canvas content is invisible to assistive tech. It keeps the existing per-symbol labels and test hooks).
- Decided: Component tests mock `TimberRushScene` -> rendering `pixi*` intrinsics in jsdom only produces unknown-element noise. Real rendering is checked in Chromium, per ADR 0002's testing rule.
- Decided: Sound triggers live in `TimberRush.tsx`, not the scene -> testable with fake timers and a mocked `soundManager`, and outcome sounds follow the settle point like the status text.
- Decided: Ambience starts on the first Spin or on unmute, never on mount -> playback must follow a user gesture, and on a direct page load the bank is not yet unlocked.
- Decided: `reelAnimation.ts` may gain `getReelOffset` and swap `getPaylineSvgPoints` for `getPaylinePoints` -> it is presentation code, not a pure math/state file in the issue's sense. `math.ts` and `featureStorage.ts` stay unchanged.
- Decided: Delete `SymbolIcon.tsx` and use the same SVG art as `<img alt="">` in the Paytable -> one art source for all symbols, and the label text already names each symbol.
- Decided: Spin stays enabled while assets load -> game logic does not depend on the canvas, and the loading overlay covers the board only.
- Decided: Widen `.timber` to `48rem` with a 5:3 stage -> the art needs more room than the 36rem DOM grid, and it still fits the shell on laptops. It shrinks fluidly on mobile.
- Decided: No `GLOSSARY.md` change -> the issue uses existing terms (Game, Wild, Free Spins, Spin, Payline). Rendering and sound are not domain concepts.
- Decided: No new ADR -> ADR 0002 already covers PixiJS/Howler, lazy loading, the asset rules and the mock-based tests. Original authored assets are a reversible sourcing choice.
- Decided: Prefix Pixi aliases with `timber-` -> the `Assets` cache is global, and the ports in #57 and #59–#65 would otherwise collide on generic names like `leaf`.
- Decided: A scene that mounts mid-Spin starts its reel clock at mount -> it has no `spinId` change to measure from, and the settle timer stays authoritative.
- Decided: `router.test.tsx` gets a never-resolving `Assets.load` mock instead of a scene mock -> the route tests only check the heading and shell, so keeping the stage in its loading state avoids rendering `pixi*` intrinsics in jsdom.
