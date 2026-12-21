# PixiJS visuals and sound for Slot Machine

Issue: #57

## Problem Statement

The Slot Machine Game draws its 3×3 reels with DOM cells, emoji glyphs and CSS keyframes (`slot-reel-spin-*`, `slot-win-pop`, an SVG payline overlay). It has no image art and no sound, and the motion is limited to CSS transforms. The PixiJS/Howler foundation (#56, ADR 0002) is now on `main`, so the Game can move its reel presentation to a Pixi canvas with real art and matching sound, without touching its rules, payouts or Wallet behaviour.

## Solution

Keep `SlotMachine.tsx` as the owner of Spin state, Wallet calls, settle timing, Round history and the DOM controls (bet presets, Spin button, status, insufficient-funds hint, Paytable). Replace the DOM reel grid and CSS animation with a `<PixiStage>` that hosts a new `SlotScene` Pixi component, themed as a classic neon fruit cabinet: dark cabinet backdrop, glowing marquee with chasing bulbs, symbol sprites, spinning reels with vertical motion blur and a bounce stop, glowing Payline strokes on a win and a coin/spark win burst.

The scene is purely visual and driven by props; the existing `setTimeout` settle in `SlotMachine.tsx` stays the single source of truth for when a Spin lands, so the outcome is never revealed early and the existing fake-timer tests keep working. Sound is a Howler sound bank created through the foundation's `createSoundBank`, so it is muted by default, follows the TopBar mute toggle and waits for a user gesture. A visually hidden DOM mirror of the settled grid keeps the reels readable by screen readers and testable in jsdom.

## User Stories

1. **As a player**, I want the Slot Machine to look like a glowing neon fruit cabinet with real symbol art, so that the Game feels polished.
2. **As a player**, I want reels that spin with blur and bounce to a stop one after another, a glowing Payline and a burst on a win, so that each Spin feels alive.
3. **As a player**, I want reel clicks, a bell on a win and a coin payout sound, so that I hear what happens, and I want them silent until I unmute.
4. **As a player who prefers reduced motion**, I want the reels to land quickly without blur, bounce, chasing lights or particles, so that the Game stays comfortable.
5. **As a screen reader user**, I want the settled symbols and the result announced as text after the reels land, so that I can play without the canvas.

## Repo facts

- **Build / test / lint / format:** `npm ci` (new worktree), `npx vitest run src/games/slot-machine` while iterating, `npm test`, `npm run lint`, `npm run format` / `npm run format:check`, `npm run build` (`tsc -b && vite build`), `npm run check` (format:check + lint + test + build).
- **Start / redeploy / health check:** `npm run dev` (`http://localhost:5173/`); `npm run build && npm run preview` (`http://localhost:4173/`). Game route `/games/slot-machine`. No env vars. Node >= 24.
- **Relevant files and interfaces:**
  - `src/games/slot-machine/SlotMachine.tsx` (props `createSpinRng`, `onOpenSettings`, `reelDurationsMs`), `slot-machine.css`, `PaytableDialog.tsx`, `index.ts` (lazy `import('./SlotMachine.tsx')`).
  - `src/games/slot-machine/math.ts` (`SYMBOLS`, `SYMBOL_MAP`, `PAYLINES`, `Grid`, `PaylineWin`, `SpinResult`, `spin`) and `math.test.ts`: must stay unchanged.
  - `src/games/slot-machine/reelAnimation.ts` (`REEL_DURATIONS_MS` [550, 780, 960], `REDUCED_MOTION_SPIN_MS` 150, `REEL_FILLER_COUNTS`, `PAYLINE_SVG_COORDS` in a 300×300 space with cell centres at 50/150/250, `buildReelStrip`, `getWinningCellKeys`) and `reelAnimation.test.ts`.
  - Foundation: `src/pixi/PixiStage.tsx` (`ariaLabel`, `assets: {alias, src}[]`, loading/error/Retry overlay, `<Application resizeTo>`), `src/pixi/reducedMotion.ts` (`useReducedMotion`), `src/audio/soundManager.ts` (`createSoundBank`, `resetSoundManagerForTests`), `src/audio/audioStore.ts` (`useAudio`, muted by default), `src/test/mockPixi.tsx` (`createPixiReactMock`, `createAssetsMock`), prior art `src/pixi/PixiDemo.tsx` / `PixiDemo.test.tsx`.
  - `ASSETS.md` (allowed sources, `src/games/<slug>/assets/{sprites,audio}/`, kebab-case, `?no-inline` URL imports, tracking table).
  - `src/index.css.test.ts` keeps game styles out of `src/index.css`.
- **Decisions already made:** ADR 0001 (stack), ADR 0002 (PixiJS v8 + `@pixi/react` v9 with `extend`, Howler behind `createSoundBank`, controls/dialogs stay DOM, Pixi/Howler/assets only in lazy Game chunks, jsdom tests mock Pixi, WebGL verified in Playwright). Glossary terms used: Game, Spin, Bet, Payline, Balance, Wallet, Round history. `CODING_STANDARDS.md`: discreet non-per-frame `aria-label` on animated surfaces, outcome-revealing UI waits until the animation lands, stable effect callbacks, contrast on game surfaces.
- **Stack packages:** Web Frontend core: `frontend-design`, `web-quality-skills:accessibility`; specialized: `web-quality-skills:performance` (60 fps, lazy chunk). Context7 `/pixijs/pixijs` (SVG texture loading, `BlurFilter` `strengthY`, `blendMode: 'add'`).

## Implementation Decisions

### Files

- `src/games/slot-machine/SlotScene.tsx` (new): the Pixi scene. Calls `extend({ Container, Graphics, Sprite })` and uses `BlurFilter` from `pixi.js`. No new dependency (no `pixi-filters`).
- `src/games/slot-machine/slotAssets.ts` (new): the asset and sound manifest. Imports every sprite and audio file with `?no-inline`, exports `SLOT_TEXTURES` (`readonly { alias, src }[]` for `PixiStage`; every alias carries a `slot-` prefix because the Pixi `Assets` cache is shared across Games: `slot-cherry`, `slot-lemon`, `slot-grape`, `slot-bell`, `slot-bar`, `slot-diamond`, `slot-seven`, `slot-cabinet`, `slot-coin`, `slot-spark`; the scene looks a symbol up as `slot-<symbolId>`), `SYMBOL_ART: Record<SymbolId, string>` (URL per symbol, used by the scene alias lookup and `PaytableDialog`) and `SLOT_SOUNDS: Record<SlotSoundKey, SoundDef>` with `SlotSoundKey = 'reel-spin' | 'reel-stop' | 'win-bell' | 'coin-payout'`.
- `src/games/slot-machine/assets/sprites/`: `cherry.svg`, `lemon.svg`, `grape.svg`, `bell.svg`, `bar.svg`, `diamond.svg`, `seven.svg` (one per `SYMBOLS` entry, 256×256 native size, neon outline + glow baked into the SVG), `cabinet.svg` (cabinet backdrop with reel window and marquee panel reading "SLOT MACHINE"), `coin.svg` and `spark.svg` (win-burst particles).
- `src/games/slot-machine/assets/audio/`: `reel-spin`, `reel-stop`, `win-bell`, `coin-payout`, each as `.webm` (Opus) plus `.mp3` fallback, listed `[webm, mp3]` in each `SoundDef.src`.
- `math.ts`, `math.test.ts` and `index.ts` stay unchanged.

### SlotMachine.tsx

- Keep all state, refs, `handleSpin`, settle timer, unmount credit/record logic, status text, hint, bet fieldset, Spin button and `PaytableDialog` as they are.
- Replace `.slot__grid` reel markup and the `.slot__paylines` SVG with:
  - `<PixiStage ariaLabel="Slot machine cabinet" assets={SLOT_TEXTURES} background="#07040f" className="slot__stage">` containing `<SlotScene … />`. `SLOT_TEXTURES` is a module constant, so the stage key stays stable.
  - Add `data-testid="slot-status"` to the existing result `<p role="status">`, because the `PixiStage` loading overlay also has `role="status"` and comes first in the page.
  - A visually hidden DOM mirror after the stage: `<div role="group" aria-label="Slot machine reels" aria-busy={isSpinning || undefined} className="visually-hidden">` with 9 cells carrying the existing `data-row`, `data-col`, `data-symbol`, `data-winning` attributes and the symbol label. It shows `grid` (the settled grid), so the result is never exposed before settle.
- Replace the inline `matchMedia` read in `handleSpin` with the foundation hook: `const reducedMotion = useReducedMotion()` at render, read inside `handleSpin`. The settle time stays `reducedMotion ? REDUCED_MOTION_SPIN_MS : Math.max(...reelDurationsMs)`.
- `reelStrips` stays built by `buildReelStrip` and passed to the scene (null under reduced motion, as now).
- Props passed to `SlotScene`: `grid`, `reelStrips`, `isSpinning`, `spinId`, `activeWins`, `reelDurationsMs`, `reducedMotion`. No callbacks, so the scene cannot drive game state.
- Sound: `useEffect` creates `createSoundBank(SLOT_SOUNDS)` once on mount and calls `stop()` + `unload()` on unmount (bank in a ref). In `handleSpin` after a successful withdraw: play `reel-spin`; schedule one `reel-stop` per reel with `window.setTimeout` at `reelDurationsMs[i]` (under reduced motion, one `reel-stop` at `REDUCED_MOTION_SPIN_MS`). Store the stop timers in a ref and clear them on unmount. In the settle callback: if `totalPayout > 0`, play `win-bell` and `coin-payout`. `stop('reel-spin')` at settle.
- Spin is not gated on asset loading: the DOM status and mirror still report the outcome if the canvas is loading or failed.

### SlotScene.tsx

- Layout from `useApplication().app.screen` each tick: cabinet sprite fills the stage; reel window holds 3 reels × 3 rows of square cells sized `min(width, height × 0.8) / 3.4`; marquee band above the reels.
- Each reel is a `Container` masked by a rectangle (`Graphics`) the size of the reel window.
- Idle: each reel shows its column of `grid` as symbol sprites (`Assets.get(alias)`).
- Animate a Spin only when the scene sees `spinId` change while mounted, with `isSpinning && reelStrips !== null && !reducedMotion`. On that change record `performance.now()` as spin start in a ref. Each reel renders its `reelStrips[i]` strip (`[...nextCol, ...fillers, ...prevCol]`, `buildReelStrip` unchanged) plus one render-only pad sprite above index 0 showing `reelStrips[i][3]` (the first filler), so the bounce overshoot shows a symbol, not a blank band. Each tick, strip index 0 sits at `y = reelWindowTop + reelOffsetRows(elapsed, reelDurationsMs[i], strip.length - 3) * cellSize` (pad sprite one cell above it). While a reel is moving, a `BlurFilter` on that reel has `strengthY` proportional to the per-tick change of its offset (0 once landed). Filters are created once per reel and reused.
- The scene shows the static `grid` prop in every other case. `grid` is still the previous grid until settle, because `SlotMachine` updates it only on settle. The other cases are: a mount during a Spin (assets finished loading or Retry succeeded mid-Spin; the scene initialises its last-seen `spinId` ref to the mounted `spinId`, so it does not animate), `reelStrips === null`, or `reducedMotion === true`. The `reducedMotion` prop wins: if it turns true mid-Spin, the reels drop to the static `grid` at once; the settle timer is unchanged.
- Win highlight (`!isSpinning && activeWins.length > 0`, also shown after a remount): non-winning cells drawn at alpha 0.45; for each win a `Graphics` stroke along `PAYLINE_SVG_COORDS[paylineId]`. Cells are laid out contiguously with no gap, starting at the reel window's top-left corner (`reelWindowLeft`, `reelWindowTop`), so a coordinate maps to `reelWindowLeft + x * cellSize / 100`, `reelWindowTop + y * cellSize / 100`, and the line runs from the first to the last cell centre. Neon gold stroke with a second, wider blurred copy using `BlurFilter({ strength: 8, blendMode: 'add' })` as glow; the glow alpha pulses with time.
- Win burst: fires once per `spinId`, only on an `isSpinning` true-to-false transition seen while mounted, when `activeWins.length > 0`. A `burstSpinIdRef` initialised to the mounted `spinId` blocks replays on remount, Retry, late asset load and StrictMode double effects. It launches a fixed pool of 32 `slot-coin`/`slot-spark` sprites from the reel window centre with random velocity and gravity, fading out over ~1 s; the pool is allocated once and reused.
- Marquee: 16 bulb `Graphics` circles around the marquee band whose brightness chases each tick.
- Reduced motion: no blur, no bounce, no bulb chase, no glow pulse and no burst particles; Paylines draw static.
- The scene never updates any DOM or ARIA text; the stage's `aria-label` is fixed.

### reelAnimation.ts

- Keep the existing exports (including `PAYLINE_SVG_COORDS`, now consumed by the scene).
- Add `REEL_BOUNCE_ROWS = 0.25` and `reelOffsetRows(elapsedMs: number, durationMs: number, travelRows: number): number`, the offset in rows of strip index 0 from the top of the reel window (negative = above the window):
  - `t = clamp(elapsedMs / durationMs, 0, 1)`; for `t <= 0.85` it eases out cubic from `-travelRows` to `+REEL_BOUNCE_ROWS`; for `t > 0.85` it eases from `+REEL_BOUNCE_ROWS` back to exactly `0`.
  - Returns `0` for `elapsedMs >= durationMs` and for `durationMs <= 0`.
  - The overshoot moves the strip down by at most a quarter row, which the one pad sprite above index 0 covers.

### PaytableDialog.tsx

- Replace the emoji glyph with `<img src={SYMBOL_ART[symbol.id]} alt="" width={28} height={28} className="paytable__glyph" />` so the Paytable shows the same art. Text labels and numbers stay.

### slot-machine.css

- Remove `.slot__grid-frame`, `.slot__grid`, `.slot__reel`, `.slot__reel-strip*`, `@keyframes slot-reel-spin-*`, `.slot__cell-slot`, `.slot__cell*`, `@keyframes slot-win-pop`, `.slot__paylines*`, `@keyframes slot-paylines-fade`.
- Add `.pixi-stage.slot__stage { height: auto; min-height: 0; aspect-ratio: 4 / 5; }`. The doubled class beats `.pixi-stage` in `pixi-stage.css` regardless of import order, and `height: auto` lets `aspect-ratio` size the stage. Controls styling stays.
- All styles stay in `slot-machine.css`, none in `src/index.css`.

### Art and sound sourcing

- Sprites: AI-generated SVG authored for this project (neon fruit cabinet style), CC0.
- Sounds: synthesized for this project with ffmpeg `aevalsrc` (decaying noise ticks for `reel-spin` and `reel-stop`, decaying sine partials for `win-bell`, short high blips for `coin-payout`), each ≤ 1.5 s except `reel-spin` (≈ 1 s, matching the longest reel), encoded `-c:a libopus` to `.webm` and `-c:a libmp3lame` to `.mp3`. CC0, recorded as such.
- Add one `ASSETS.md` row per file (sprites and both audio formats) with Game `slot-machine`, type, source and licence `CC0`, attribution `LeJuhas`.

## Testing Decisions

- **Validation platforms:** web
- **Shared resources:** none
- **Unit / Integration Tests**:
  - Seam rule: reuse the existing seams; one component seam (`SlotMachine` rendered in `MemoryRouter`, plus `routes` for AppShell cases) and one pure-function seam (`reelAnimation.ts`). Real WebGL rendering is not tested in jsdom (ADR 0002).
  - Run `npx vitest run src/games/slot-machine` while iterating, `npm run check` before reporting.
  - `src/games/slot-machine/SlotMachine.test.tsx` (prior art: itself and `src/pixi/PixiDemo.test.tsx`): add `vi.mock('@pixi/react')` via `createPixiReactMock`, `vi.mock('pixi.js')` whose default `Assets.load` resolves immediately (plus `Assets.get`, `Container`/`Graphics`/`Sprite`/`BlurFilter` stubs, `Texture.EMPTY`) for every test except the loading-overlay test, `vi.mock('howler')` with a `MockHowl` that records its `src` and `play`/`stop`/`unload` calls, and `vi.mock('./SlotScene.tsx')` rendering `<div data-testid="slot-scene" data-spinning data-spin-id data-reduced-motion data-wins>`. `resetSoundManagerForTests()` in `afterEach`.
    - Replace every `screen.getAllByRole('status')[0]` with `screen.getByTestId('slot-status')`, so the `PixiStage` overlay can never be read as the result.
    - Update the existing tests to query the DOM mirror (`group "Slot machine reels"`, 9 `[data-symbol]`, `[data-winning="true"]`) instead of `.slot__reel-strip`, `.slot__cell--dim` and `line[data-payline]`; assert winning Paylines through the mocked scene's `data-wins` instead.
    - First new assertion: during a Spin the mirror still shows the previous grid and the status says "Spinning…"; the new grid and the win text appear only after the settle timer.
    - Loading-overlay test, the only one using `createAssetsMock` (via `vi.mocked(Assets.load).mockImplementationOnce(...)` with its pending load): the stage renders as region "Slot machine cabinet" and shows "Loading game assets…" while the load is pending, `slot-status` still reads "Select a bet and press Spin.", and the overlay goes away once the test resolves the load.
    - Reduced motion (`matchMedia` stub): settles after `REDUCED_MOTION_SPIN_MS`, scene gets `data-reduced-motion="true"`.
    - Sound, muted (default): a winning Spin calls no `play`.
    - Sound, unmuted + `fireEvent.pointerDown(window)`: `reel-spin` plays on Spin, `reel-stop` plays three times at the three `reelDurationsMs`, `win-bell` and `coin-payout` play once on a winning settle and not on a losing one.
    - Unmount mid-Spin: pending `reel-stop` timers do not fire `play` afterwards and every `MockHowl` is unloaded; existing credit/record-once tests still pass.
  - `src/games/slot-machine/reelAnimation.test.ts`: `reelOffsetRows(0, d, n)` is `-n`; its maximum over sampled times is `> 0` and `<= REEL_BOUNCE_ROWS`; it is exactly `0` at and after `d`; it is `0` for `d <= 0`.
  - `math.test.ts` passes untouched; `git diff main -- src/games/slot-machine/math.ts src/games/slot-machine/math.test.ts` is empty.
  - `src/index.css.test.ts` passes.
  - Bundle isolation: after `npm run build`, the entry chunk `dist/assets/index-*.js` and `dist/index.html` do not contain `pixi.js`/`howler` code or the slot asset URLs; the SlotMachine lazy chunk references them; `dist/assets/` contains the slot `.svg`, `.webm` and `.mp3` files as separate files (not data URIs).
- **Local Deployment Check**: `npm run build && npm run preview`; `/` and `/games/slot-machine` return HTTP 200 at `http://localhost:4173/`.
- **Web / HTTP Gateway Verification (`playwright-cli`)**:
  - Open `/` and confirm no Pixi/Howler chunk or slot asset is requested.
  - Navigate to `/games/slot-machine`: the loading overlay appears, then a `<canvas>` with non-zero size mounts in region "Slot machine cabinet"; zero console errors; the slot sprites load from separate URLs. Screenshot idle cabinet.
  - Press Spin: screenshot mid-spin (blurred reels); status shows "Spinning…" while the hidden mirror still holds the old grid; after ~1 s the status shows the result and the mirror the new grid. Screenshot settled state.
  - The route has no RNG hook, so Spin until a win appears (at most 40 Spins, topping up the Balance via Settings if needed) and screenshot the Payline glow and win burst.
  - Frame rate: read the WebGL renderer string (`WEBGL_debug_renderer_info`) and, during a Spin, count `requestAnimationFrame` callbacks for 1 s; record both in `validation/`. Hardware renderer: pass at ≥ 50 fps. Software renderer (SwiftShader, llvmpipe): informational only, not a pass/fail gate; the issue's ~60 fps target is then covered by the manual check.
  - Audio: with the TopBar mute on (default), spy on `HTMLMediaElement.prototype.play` / `AudioBufferSourceNode.prototype.start` and confirm no playback on Spin; unmute, Spin, confirm playback starts.
  - Emulate `prefers-reduced-motion: reduce`: Spin settles in ~150 ms, no blurred mid-spin frame; screenshot.
  - Navigate back to the Lobby: zero console errors.
- **Mobile App Flow Verification (`maestro`)**: n/a (not selected)
- **Hyper-V Lab Verification (`hyperv-lab`)**: n/a (not selected)
- **Manual Verification**: on a mid-range laptop with a GPU, run a few Spins in a normal browser and confirm smooth motion (DevTools frame rendering stats around 60 fps); check every new asset has an `ASSETS.md` row; listen to the four sounds once; look at the cabinet at a narrow (375 px) and a wide (1280 px) viewport for contrast of the DOM text and that the reels fit.

## Out of Scope

- Changing rules, symbols, weights, payouts, Paylines, RTP or Wallet behaviour (`math.ts` untouched).
- Other Games and the `_pixi-demo` route.
- Changes to the foundation (`PixiStage`, `soundManager`, `audioStore`, `reducedMotion`), except a bug fix needed to make this Game work, which would be called out in the PR.
- Background music, volume sliders, per-Game mute, texture atlases (separate SVGs are enough for 10 sprites).
- Moving bet controls, status or Paytable into the canvas (they stay DOM per ADR 0002).

## Further Notes

- Decided: Who owns Spin timing, the scene or `SlotMachine.tsx`? -> `SlotMachine.tsx` keeps its `setTimeout` settle and schedules the sounds; the scene only animates from props (keeps outcome reveal after landing, keeps fake-timer tests, and `useTick` is mocked in jsdom anyway).
- Decided: How do jsdom tests and screen readers see the reels without the canvas? -> A visually hidden DOM mirror of the settled grid, `role="group"` "Slot machine reels", with the existing `data-*` attributes; the scene is mocked in component tests (existing seam, matches CODING_STANDARDS outcome-reveal rule).
- Decided: Source of "real image art"? -> AI-generated SVG files authored for this project, CC0, one per symbol plus cabinet and particles, loaded as Pixi textures at 256 px native size (same route as the foundation's `demo-chip.svg`; `PixiStage` only takes `{alias, src}`, so no `data.resolution` and no foundation change).
- Decided: Source of sound effects? -> Synthesized in-repo with ffmpeg `aevalsrc`, CC0, `.webm` Opus + `.mp3` (Kenney's CC0 Casino Audio page needs a JavaScript download and has no reel or bell sound; synthesis is reproducible and licence-clean).
- Decided: Which events have sound? -> Spin start (`reel-spin`), each reel landing (`reel-stop`), a win (`win-bell` + `coin-payout`); no sound for a loss or bet change (issue lists clicks, bells, coin payout).
- Decided: Motion blur, glow and particles without `pixi-filters`? -> Built-in `BlurFilter` (`strengthY` for reel blur, `blendMode: 'add'` blurred copy for Payline glow) and a pooled sprite burst; no new dependency.
- Decided: Keep the lemon, grape and diamond symbols the theme does not name? -> Yes, all 7 `SYMBOLS` get neon art; symbols are math and must not change.
- Decided: Is Spin blocked while assets load or after a load error? -> No; the DOM status and mirror report the outcome, and `PixiStage` offers Retry.
- Decided: Does the Paytable get the art too? -> Yes, `<img alt="">` of the same SVG replaces the emoji; cheap and keeps the theme consistent, labels stay as text.
- Decided: Reduced-motion check source? -> Switch to the foundation's `useReducedMotion()` instead of the inline `matchMedia` read; same media query, also reacts to changes.
- Decided: Keep `PAYLINE_SVG_COORDS`? -> Yes, the scene scales its 300×300 coordinates by `cellSize / 100`; no new geometry code and its test stays.
- Decided: 60 fps budget? -> ≤ 3 reels × 19 sprites, 32 pooled particles, blur only on moving reels, rect masks; gated at ≥ 50 fps in Playwright only on a hardware renderer, informational on a software renderer, with a manual laptop check for the issue's "~60 fps on a mid-range laptop".
- Decided: How does the bounce avoid a blank band above the strip? -> A render-only pad sprite above strip index 0 and a bounded overshoot (`REEL_BOUNCE_ROWS = 0.25`) in `reelOffsetRows`; `buildReelStrip` and its test stay unchanged.
- Decided: What does the scene show when it mounts mid-Spin or reduced motion turns on mid-Spin? -> The static `grid` (still the previous grid) until settle; `reducedMotion` wins over a non-null `reelStrips`.
- Decided: What fires the win burst? -> Once per `spinId` on the spinning-to-settled transition seen while mounted, never on mount; the unused `totalPayout` scene prop is dropped.
- Decided: Texture aliases? -> `slot-` prefixed, because the Pixi `Assets` cache is shared across Games.
- Probed: ffmpeg (local) -> `ffmpeg -encoders` lists `libopus` and `libmp3lame`; synthesis and encoding are available on this machine.
- Probed: kenney.nl Casino Audio -> page returns 200 with a browser User-Agent and states CC0, but the download link is created by JavaScript (`data-download-url`), so it is not fetchable from a script; rejected as the sound source.
- Probed: Context7 `/pixijs/pixijs` -> SVG loads as a texture rasterized at native size × `data.resolution`; `BlurFilter` supports `strengthY`; a filter's `blendMode: 'add'` sets the container's compositing.
- No GLOSSARY.md or docs/adr change: the change uses existing terms (Game, Spin, Bet, Payline, Wallet, Round history) and follows ADR 0002 without a new hard-to-reverse decision.
