# PixiJS visuals and sound for Crown Cascade

Issue: #60

## Problem Statement

Crown Cascade draws its 6×5 cluster-pays grid as DOM cells with inline SVG icons (`CrownSymbolIcon.tsx`) and animates Tumbles with CSS keyframes (`cascade-cluster-pop`, `cascade-drop-in`) in `crown-cascade.css`. It has no sound. The PixiJS/Howler foundation from #56 (ADR 0002) is in place, but no Game uses it yet. The Game looks flat: winning Clusters only fade, symbols do not visibly fall, and Multiplier Spots are a static badge.

## Solution

Keep the existing React state machine in `CrownCascade.tsx` (wallet calls, `spinCrownCascade`, step timers, Free Spins bookkeeping, status texts) and replace only the board presentation:

- A `PixiStage` (from `src/pixi/PixiStage.tsx`) renders a royal-palace board: a palace background, a gold-trimmed frame, and 30 symbol sprites with real image art (one SVG per symbol, authored for this project).
- A Pixi scene component animates each phase the state machine already emits: winning symbols pulse and then burst into gold sparkles; surviving symbols fall and bounce into place; new symbols drop in from above the board; Multiplier Spots glow and grow with their multiplier.
- A Howler sound bank (via `createSoundBank` in `src/audio/soundManager.ts`) plays a spin whoosh, a landing thud, a chime that rises in pitch with each Tumble, a Multiplier Spot shimmer, a win jingle and a crown fanfare.
- The DOM grid stays as a visually hidden accessible mirror (same `role="group"`, `data-*` attributes and cell labels), so screen readers keep cell-level access and the existing component tests keep their seam.
- All CSS cell/board animation is deleted from `crown-cascade.css`.

`math.ts` is untouched; timing (`stepDelayMs`, defaults 420/320/120 ms) is unchanged, so the animation fits inside the windows the state machine already schedules.

## User Stories

1. **As a player**, I want Crown Cascade to look like a royal treasury, with crowns, jewels and gold trim, so the Game feels premium.
2. **As a player**, I want winning Clusters to burst and the symbols above to fall and bounce on every Tumble, so I can follow each cascade.
3. **As a player**, I want Multiplier Spots to glow and visibly grow as their multiplier doubles, so I notice when a cell becomes valuable.
4. **As a player**, I want chimes that rise in pitch with each Tumble and a crown fanfare when Free Spins trigger, so the Game feels alive when sound is on.
5. **As a player who prefers reduced motion**, I want the board to update without bursts, falls or pulsing, so the Game is comfortable to play.
6. **As a screen-reader user**, I want the grid contents and the outcome announcements to stay as they are today, so the canvas does not lock me out.
7. **As a player opening the Lobby**, I want Crown Cascade's art, sound, Pixi and Howler to load only when I open the Game, so the Lobby stays fast.

## Repo facts

- **Build / test / lint / format:** `npm ci` (new worktree), `npx vitest run src/games/crown-cascade` while iterating, `npm test`, `npm run lint`, `npm run format:check`, `npm run build`; `npm run check` runs all four. Node `>= 24`.
- **Start / redeploy / health check:** `npm run dev` (`http://localhost:5173/`); `npm run build && npm run preview` (`http://localhost:4173/`). Game route: `/games/crown-cascade`. No env vars.
- **Relevant files and interfaces:**
  - `src/games/crown-cascade/CrownCascade.tsx`: state machine (`handleSpin`, `schedule`, `playStep`, `finishSpin`), `BoardPhase = 'idle' | 'clearing' | 'dropping'`, props `createSpinRng`, `onOpenSettings`, `stepDelayMs`. Has its own local `prefersReducedMotion()` (duplicate of `src/pixi/reducedMotion.ts`).
  - `src/games/crown-cascade/math.ts` (do not change): `GRID_COLS=6`, `GRID_ROWS=5`, `SYMBOLS`, `SYMBOL_MAP`, `CascadeSymbolId` (`sapphire|emerald|ruby|amethyst|goblet|ring|scepter|crown`), `TumbleStep {gridBefore, clusters, spotsAfter, runningTotal, gridAfter, capped}`, `spotMultiplierFromHits`, `MAX_SPOT_MULTIPLIER=128`. Gravity in `applyTumbleFlat`: per column, survivors keep order and sink; refills fill the top rows.
  - `src/games/crown-cascade/CrownSymbolIcon.tsx` (used by `CrownCascade.tsx` and `CrownPaytableDialog.tsx`), `crown-cascade.css` (keyframes at lines ~144-170, reduced-motion block ~393).
  - `src/games/crown-cascade/index.ts`: lazy route import of `CrownCascade.tsx` (already a separate chunk).
  - Foundation: `src/pixi/PixiStage.tsx` (`ariaLabel`, `assets: {alias, src}[]`, loading overlay with progress, error + Retry, `<Application resizeTo>`), `src/pixi/reducedMotion.ts` (`useReducedMotion`, `prefersReducedMotion`), `src/audio/soundManager.ts` (`createSoundBank(manifest)` → `play(key, sprite?)`, `stop`, `unload`; silent until a user gesture and while muted), `src/audio/audioStore.ts` (`useAudio`, muted by default, TopBar toggle).
  - Prior art: `src/pixi/PixiDemo.tsx` (`extend`, `useTick`, `useApplication`, `Assets.get`, `?no-inline` import), tests `src/pixi/PixiDemo.test.tsx`, `src/pixi/PixiStage.test.tsx`, `src/audio/soundManager.test.ts`, mocks `src/test/mockPixi.tsx` (`createPixiReactMock`, `createAssetsMock`).
  - Tests: `src/games/crown-cascade/CrownCascade.test.tsx` (asserts `[data-symbol]`, `data-phase`, `data-spot-hits`, `data-spot-multiplier`, status texts, wallet), `math.test.ts` (RTP).
- **Decisions already made:** ADR 0002 (Pixi v8 + `@pixi/react` v9 for the stage, controls and dialogs stay DOM, Howler behind the shared bank, muted by default, assets under `src/games/<slug>/assets/`, licences in `ASSETS.md`, jsdom tests use the shared Pixi mock). `AGENTS.md`: game styles beside the game. `CODING_STANDARDS.md`: discreet static `aria-label` on animated surfaces; outcome UI waits for the animation to land; stable callbacks in effect deps; contrast checks on game surfaces. Glossary terms used: Spin, Bet, Tumble, Cluster, Multiplier Spot, Scatter, Free Spins.
- **Stack packages:** Web Frontend: `frontend-design`, `web-quality-skills:accessibility`, `web-quality-skills:performance` (lazy chunk, asset inlining, fps target).

## Implementation Decisions

**New files (all under `src/games/crown-cascade/`):**

- `assets/sprites/`: `sapphire.svg`, `emerald.svg`, `ruby.svg`, `amethyst.svg`, `goblet.svg`, `ring.svg`, `scepter.svg`, `crown.svg` (faceted, gradient-shaded symbol art on a 256×256 viewBox, each readable at 48 px), `palace-background.svg` (throne-hall backdrop: deep royal purple, velvet drapes, gold pillars, low contrast so symbols stay readable), `sparkle.svg` (small gold star used for burst particles). Authored for this project (AI-generated), licence CC0.
- `assets/audio/`: each sound as `<name>.webm` (Opus) plus `<name>.mp3` fallback: `spin`, `land`, `chime`, `spot`, `win`, `fanfare`. Synthesised for this project with `ffmpeg` (`lavfi` `sine`/`anoisesrc` plus envelopes); licence CC0. `chime` is one audio sprite with 8 segments `t1`…`t8` pitched up a pentatonic scale (C6 D6 E6 G6 A6 C7 D7 E7), each ~0.6 s with decay. `fanfare` is a short (~1.5 s) brass-like triad rising to a held major chord.
- `assets.ts`: imports every sprite URL with `?no-inline`, exports `CASCADE_ASSETS: PixiAssetEntry[]` (alias = file stem) and `SYMBOL_TEXTURE: Record<CascadeSymbolId, string>` (alias per symbol). Also exports `SYMBOL_ART_URL: Record<CascadeSymbolId, string>` for the paytable.
- `sounds.ts`: imports every audio URL with `?no-inline` (clips under Vite's 4 KB inline limit must still ship as files, per `ASSETS.md`) and exports the manifest `CASCADE_SOUNDS` for `createSoundBank` (keys `spin | land | chime | spot | win | fanfare`, `chime.sprite = { t1: [...], …, t8: [...] }`) and `chimeSprite(tumbleIndex: number): string` returning `t${clamp(tumbleIndex, 1, 8)}`.
- `tumbleMotion.ts`: pure helper `computeFallRows(removed: ReadonlySet<string>): number[][]` mirroring `applyTumbleFlat` gravity. For each column, walking from the bottom, a surviving symbol that lands at row `w` coming from row `r` falls `w - r` rows; the `k` refilled top cells (k = removed cells in that column) fall `k` rows from above the board. `removed` = all 30 keys yields a whole-board drop-in (every cell falls `GRID_ROWS`). Keys use the existing `"row-col"` format.
- `CascadeScene.tsx`: the Pixi scene, rendered as the child of `PixiStage`. Calls `extend({ Container, Sprite, Graphics, Text })`. Props:
  ```ts
  interface CascadeSceneProps {
    grid: CascadeGrid;
    spots: SpotGrid;
    phase: 'idle' | 'clearing' | 'dropping';
    phaseKey: number;            // increments on every phase change
    phaseMs: number;             // length of the current phase window
    winningKeys: ReadonlySet<string>;
    fallRows: number[][] | null; // set when the shown grid just arrived (refill or new Spin)
    reducedMotion: boolean;
  }
  ```
  Layout: reads `app.screen`, cell size = `floor(min(width / 6, height / 5))`, board centred; background sprite covers the stage; gold frame and cell plates drawn once with `Graphics`. Animation runs in a single `useTick` that mutates sprite refs (no React state per frame). On `phaseKey` change:
  - `fallRows` set: each sprite starts `fallRows[r][c] * cellSize` above its slot and falls with an ease-out-bounce, columns staggered by up to 40 ms. In a `dropping` window the fall uses the first 70% of `phaseMs`; in a `clearing` window (first Tumble of a Spin) it uses the first 45%, and the pulse below is skipped.
  - `phase === 'clearing'`: winning sprites pulse (scale 1→1.12→1) until 55% of `phaseMs`, then burst: scale to 1.35 and fade to 0 while 6 sparkle particles per winning cell fly outward and fade. Particles come from one preallocated pool of 240 sprites (6 × 30 cells, the max).
  - Multiplier Spots: hit 1 draws a thin gold plate outline; multiplier ≥ 2 draws a radial gold glow behind the cell whose radius and alpha grow with `log2(multiplier)` (capped at 128×), a gentle alpha pulse while idle, a one-shot grow pop when the multiplier changes, and a `×N` badge (`Text`, dark `#2a0f3d` on gold `#e8b84a`, ≥ 4.5:1).
  - `reducedMotion`: no falls, pulses, bursts, particles or glow pulse; sprites snap to the current grid and spots show their static glow and badge.
  - Mount: the scene snaps to the current `grid` and `spots` on first mount (for example after a late asset load mid-Spin) and animates only from the next `phaseKey` change; it never replays a phase that started before it mounted.
- Removed: `CrownSymbolIcon.tsx`. `CrownPaytableDialog.tsx` shows `<img src={SYMBOL_ART_URL[id]} alt="" width/height>` instead, so the paytable matches the board art.

**Changes to `CrownCascade.tsx`:**

- Wrap the board in `<PixiStage ariaLabel="Crown Cascade board" assets={CASCADE_ASSETS} loadingLabel="Loading the royal treasury…" className="cascade__stage" background="#1a0a26">` with `<CascadeScene … />` inside. The aria-label is static.
- Keep the existing grid `div` (`role="group"`, `aria-label="Crown Cascade grid"`, `aria-busy`, `data-phase`, per-cell `data-*` attributes, visually hidden labels) but drop the icon and visible badge from it and give the grid the `visually-hidden` class. It stays outside `PixiStage`, so it renders while assets load.
- Add state `phaseKey`, `phaseMs`, `fallRows`; set them wherever `setPhase` is already called: the 0-step path and `playStep(0)` set `fallRows` = whole-board drop; the post-highlight `dropping` step sets `fallRows = computeFallRows(winning keys of that step)`; other phase changes set `fallRows = null`. No timer or ordering change.
- Replace the local `prefersReducedMotion()` with `useReducedMotion()` from `src/pixi/reducedMotion.ts` for the scene prop, and `prefersReducedMotion()` from the same module inside `handleSpin` for the delays.
- Sound: create the bank once in `useEffect(() => { const bank = createSoundBank(CASCADE_SOUNDS); bankRef.current = bank; return () => bank.unload(); }, [])`. Play at existing state-machine points: `spin` when a Spin starts; `chime` with `chimeSprite(index + 1)` when `playStep` starts a Tumble; `spot` when that step's `spotsAfter` has any cell whose multiplier rose versus the previous spots; `land` when a `dropping` phase starts; at `finishSpin`: `fanfare` if `freeSpinsAwarded > 0` or `maxWinCapped`, else `win` if `totalPayout > 0`. Muting and gesture unlock stay in `soundManager.ts` (no change there).

**`crown-cascade.css`:** delete the cell, icon, badge, `cascade-cluster-pop` / `cascade-drop-in` keyframes and their reduced-motion rules; add `.pixi-stage.cascade__stage { height: auto; aspect-ratio: 6 / 5; min-height: 0; max-width: 40rem; margin-inline: auto; }` (two classes so it beats `.pixi-stage { height: 100%; min-height: 20rem }` from `src/pixi/pixi-stage.css`, which loads later) and the royal palette for header/banner where the current colours clash (gold `#e8b84a`, ivory `#f7efd9`, purple `#2a0f3d`, crimson `#7a1230`). Button and focus styles stay.

**`ASSETS.md`:** one row per new file (10 SVG + 12 audio), Game `crown-cascade`, source "AI-generated for LeJuhas (SVG authored in repo)" or "Synthesised for LeJuhas with ffmpeg", licence CC0, attribution LeJuhas.

**Edge cases:** unmount mid-Tumble keeps the existing pending-payout credit and also unloads the bank (stops sounds). `capped` step goes straight to `finishSpin` (no drop). A Spin started before assets finish loading still works (the state machine does not wait on the canvas); the loading overlay covers the stage. Window resize re-lays out from `app.screen` each tick.

## Testing Decisions

- **Validation platforms:** web
- **Shared resources:** none
- **Unit / Integration Tests**: seam = the `CrownCascade` component through its accessible DOM (existing `src/games/crown-cascade/CrownCascade.test.tsx`), plus one pure helper test. Iterate with `npx vitest run src/games/crown-cascade`; run `npm run check` before reporting.
  - `CrownCascade.test.tsx` mocks:
    - `vi.mock('@pixi/react')` → `createPixiReactMock()` (`src/test/mockPixi.tsx`).
    - `vi.mock('pixi.js')` → `{ Assets: assetsMock.Assets, Container, Sprite, Graphics, Text: class {}, Texture: { EMPTY: {} } }` where `assetsMock = createAssetsMock()` (deferred loads; created with `vi.hoisted`), `assetsMock.reset()` in `afterEach`.
    - `vi.mock('howler')` → a `MockHowl` whose constructor pushes `{ src: opts.src, play: vi.fn() }` into a shared `howls` array (hoisted), so a test finds the instance by `src` (the mocked asset URL contains the file stem, e.g. `chime`) and reads its `play` calls including the sprite argument; `Howler` = `{ mute: vi.fn(), ctx: { resume: vi.fn(() => Promise.resolve()) } }`.
    - `vi.mock('./CascadeScene.tsx')` → stub rendering `<div data-testid="cascade-scene" data-phase data-phase-key data-reduced-motion data-falling>` from its props.
  - `CrownCascade.test.tsx` loading flush: `PixiStage`'s loading overlay is a `role="status"` placed before the game status in the DOM, so `getAllByRole('status')[0]` (lines ~113, 171, 189, 200, 373) would read the overlay. `renderCrownCascade` becomes `async`: after `render` it resolves every pending `assetsMock.pending` entry and runs `await act(async () => {})`, which flushes microtasks also under `vi.useFakeTimers()` (promises are not faked). The overlay is then gone, so existing assertions keep their `[0]` index; existing tests become `async` and `await renderCrownCascade(...)`, with no other assertion change. An option `{ loadAssets: false }` skips the flush for the loading test.
  - New tests: (1) with `{ loadAssets: false }` the `Crown Cascade board` region shows the "Loading the royal treasury…" status and no `cascade-scene`; after resolving `assetsMock.pending[0]` and flushing, the stub scene renders and the overlay is gone; the hidden grid is present in both states. (2) scene props follow the state machine: whole-board `fallRows` (`data-falling="all"`) on Spin start, the step's `fallRows` on `dropping`, `data-reduced-motion="true"` when `matchMedia` matches. (3) sound: muted by default → no `play` call on any `howls` entry; after `useAudio.setState({ muted: false })`, `resetSoundManagerForTests()` and `fireEvent.pointerDown(window)`, a two-Tumble Spin calls `spin.play()`, `chime.play('t1')` then `chime.play('t2')`, and `win.play()` only after the last timer; a 4-Scatter Spin calls `fanfare.play()` and not `win`.
  - `src/router.test.tsx` (lines ~142-163 lazy-load Crown Cascade): add the same `@pixi/react`, `pixi.js` and `howler` mocks as `src/pixi/PixiDemo.test.tsx` (that `Assets.load` resolves immediately), so jsdom never imports real Pixi/Howler (ADR 0002). Assertions unchanged.
  - `tumbleMotion.test.ts` (new, pure, prior art `math.test.ts`): one removed cell at the bottom of a column → the four above fall 1, top refill falls 1, other columns 0; two separated removed cells in one column; all keys removed → all cells fall 5. Cross-check with `applyTumble` from `math.ts`: build a `gridBefore` with a distinct pattern, a removal mask, and a fixed `rng` (`() => 0`); for every surviving cell `(r, c)`, the cell lands at `r + fall` where `fall` is read from the new position, i.e. for every non-refill cell `(r', c)` of `gridAfter`, `gridAfter[r'][c] === gridBefore[r' - fallRows[r'][c]][c]`.
  - `math.test.ts` and RTP tests unchanged and passing (`git diff main -- src/games/crown-cascade/math.ts` empty).
- **Local Deployment Check**: `npm run build` then `npm run preview`; `/` and `/games/crown-cascade` return HTTP 200. Bundle check: `dist/assets/index-*.js` contains no `crown-cascade` sprite/audio URLs and no Pixi renderer code; the Crown Cascade lazy chunk references Pixi and Howler; sprite and audio files are emitted as separate files (not data URIs). `grep -nE "@keyframes|animation:" src/games/crown-cascade/crown-cascade.css` returns nothing.
- **Web / HTTP Gateway Verification (`playwright-cli`)**: on the preview server, headless Chromium:
  - Open `/`: no requests for Crown Cascade sprites/audio or Pixi chunks.
  - Open `/games/crown-cascade`: the loading status appears, then a `<canvas>` with non-zero size inside the `Crown Cascade board` region; all 10 SVGs load with 200; zero console or WebGL errors; screenshot of the idle board.
  - Press Spin with a seeded win (or spin until a win): screenshots mid-burst and mid-drop; status text announces the win only after the last Tumble; Spin re-enables.
  - Frame rate: count `requestAnimationFrame` callbacks for 3 s while Spins play; record the average. Target ≥ 55 fps; if headless runs on software GL and falls short, record the number and repeat headed (`--headed`) on this laptop.
  - Audio: `createSoundBank` preloads every clip on Game mount, so the audio files load (HTTP 200, as files not data URIs) even while muted. Unmute via the TopBar toggle, click Spin, and check through `page.evaluate` that `Howler._howls` has at least one playing sound (`playing()` true) with zero console errors; mute again, Spin, and check none is playing.
  - Emulate `prefers-reduced-motion: reduce`, Spin: the board updates without visible burst/fall (screenshots at the same timestamps as above show no mid-flight sprites).
  - Resize the viewport to 390×844: the canvas keeps the 6:5 board inside the viewport, controls stay usable.
  - Navigate back to the Lobby mid-Spin: zero console errors, Balance credited once.
- **Mobile App Flow Verification (`maestro`)**: n/a (not selected)
- **Hyper-V Lab Verification (`hyperv-lab`)**: n/a (not selected)
- **Manual Verification**: listen to each sound once (chime pitches rise t1→t8, fanfare reads as a crown fanfare, nothing clips); review screenshots for theme fit and symbol readability at 390 px width; check `ASSETS.md` lists all 22 new files.

## Out of Scope

- Changing rules, payouts, RTP, Free Spins logic, step timings or Wallet behaviour; any change to `math.ts`.
- Other Games, `PixiStage`, `soundManager.ts`, `audioStore.ts` and the TopBar toggle.
- Volume control, background music, Free Spins-specific board theme.
- Moving bet controls, status or paytable into the canvas (they stay DOM per ADR 0002).
- Removing the `_pixi-demo` route.

## Further Notes

- Probed: kenney.nl (CC0 audio packs `music-jingles`, `casino-audio`) -> HTTP 403 to automated fetches, so third-party packs cannot be fetched by the implement stage.
- Probed: local `ffmpeg` 7.1 -> encoders `libopus`, `libmp3lame`, `libvorbis` present; `lavfi sine` with `afade` produced a 0.6 s chime as 6.6 KB `.webm` (Opus) and 5.1 KB `.mp3`.
- Decided: Art source -> hand-authored SVG files written by the agent (AI-generated, CC0), loaded by `PixiStage` like `demo-chip.svg` (no image-generation tool or reachable CC0 jewel pack is available; SVG stays sharp at any cell size and is small).
- Decided: Sound source -> synthesised with `ffmpeg` into Opus `.webm` plus `.mp3` fallback, CC0 (kenney.nl blocked; synthesis is reproducible offline). The generator commands are not committed; `ASSETS.md` records the source.
- Decided: Rising Tumble chime -> one audio sprite with 8 pre-pitched segments played via the existing `play(key, sprite)` API, capped at `t8` (no `rate` parameter added to `soundManager.ts`, which stays out of scope).
- Decided: Keep the hidden DOM grid as an accessible mirror -> screen readers keep per-cell access to a canvas board, and the existing component tests keep their seam instead of being rewritten against a mock canvas.
- Decided: Keep the state machine and delays unchanged -> the scene scales its tweens to `phaseMs`, so `math.ts`, timings and the existing tests stay put; the whole-board drop-in plays inside the first window of each Spin.
- Decided: Mock `./CascadeScene.tsx` in component tests -> jsdom has no WebGL, and the scene's per-frame logic is verified in the browser; the pure part (`computeFallRows`) gets its own unit test.
- Decided: Handle the loading overlay's `role="status"` in component tests by flushing the deferred `createAssetsMock()` load inside `renderCrownCascade` -> keeps the DOM order (board above status) and every existing assertion; the loading state is covered by one explicit test (spec-review finding 1, 3).
- Decided: The scene snaps on mount and animates only from the next phase change -> a late asset load mid-Spin never replays a stale fall or burst (spec-review finding 7).
- Decided: Do not block Spin while assets load -> the state machine is canvas-independent and the status line still announces results; the loading overlay covers the board briefly.
- Decided: Delete `CrownSymbolIcon.tsx` and use the new SVGs in the paytable -> one source of symbol art, so the paytable matches the board.
- Decided: Palette -> royal purple `#2a0f3d`, velvet crimson `#7a1230`, gold `#e8b84a`, pale gold `#fff1b8`, ivory `#f7efd9`; boldness spent on the board (gold glow and bursts), DOM chrome stays quiet.
- Decided: No `GLOSSARY.md` or ADR change -> the Delivery uses existing terms (Tumble, Cluster, Multiplier Spot, Scatter, Free Spins) and follows ADR 0002 without a new architectural decision.
