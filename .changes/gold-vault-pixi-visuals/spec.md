# PixiJS Visuals and Sound for Gold Vault

Issue: #59

## Problem Statement

**Gold Vault** (`/games/gold-vault`) currently renders its 5×3 reel grid, Coin badges, Hold-and-Win lock states, and winning Paylines with plain DOM elements, emoji glyphs, inline SVG polylines, and CSS `@keyframes`, with no sound effects. This caps visual quality and animation fluidity compared to the PixiJS v8 and Howler.js foundation introduced in #56 (ADR 0002).

## Solution

Port the **Gold Vault** reel board and Hold-and-Win bonus stage from DOM/CSS to PixiJS v8 (`@pixi/react` v9) via the shared `PixiStage` wrapper, add cohesive heist-vault sprite art (steel vault door, gold bars, 8 regular symbols, 4 Coin variants, lock clamp, and spark particles) and Howler.js sound effects (metal locks, coin clinks, reel stops, jackpot fanfare), and remove all CSS-driven reel/board animations. Keep pure Game math (`math.ts`), Wallet integration, bet controls, Fixed Jackpot ladder, Vault Bonus HUD/summary, status live regions, and `PaytableDialog` in React/DOM for accessibility and testability.

## User Stories

1. **As a player**, I want Gold Vault's 5×3 reels and Hold-and-Win vault board rendered smoothly on a PixiJS canvas with real heist-vault art so that every Spin feels crisp and alive at ~60 fps.
2. **As a player**, I want Coins to slam and lock into vault chambers, the Respin counter to pulse on reset, and Fixed Jackpots to celebrate with a visual reveal and matching sound effects so that bonus moments feel rewarding.
3. **As a player**, I want sound to be muted by default and follow the global TopBar mute toggle, and `prefers-reduced-motion` to disable intense motion while keeping outcomes clear.
4. **As a player browsing the Lobby**, I want PixiJS, Howler.js, and Gold Vault's art/audio assets to load only when I open `/games/gold-vault` (with a loading screen) so the Lobby stays fast and lightweight.

## Repo facts

- **Build / test / lint / format:** `npm run check` (`npm run format:check && npm run lint && npm test && npm run build`); scoped iteration: `npx vitest run src/games/gold-vault`; format write: `npm run format`. New worktrees require `npm ci` first.
- **Start / redeploy / health check:** `npm run dev` (`http://localhost:5173/`) or `npm run preview` (`http://localhost:4173/`); route `/games/gold-vault` renders `<h1>Gold Vault</h1>` and `PixiStage`.
- **Relevant files and interfaces:**
  - `src/games/gold-vault/math.ts` & `math.test.ts` (pure 5×3 math, 20 Paylines, Hold-and-Win, 4 Fixed Jackpots — **do not modify**).
  - `src/games/gold-vault/GoldVault.tsx`, `PaytableDialog.tsx`, `reelAnimation.ts`, `gold-vault.css`, `GoldVault.test.tsx`, `index.ts`.
  - `src/pixi/PixiStage.tsx` (`PixiAssetEntry`, loading/progress/error/retry overlay, `Application`), `src/pixi/reducedMotion.ts` (`useReducedMotion`).
  - `src/audio/audioStore.ts` (`useAudio`, `DEFAULT_MUTED = true`), `src/audio/soundManager.ts` (`createSoundBank`, gesture-unlocked Howler wrapper).
  - `src/test/mockPixi.tsx` (`createPixiReactMock`, `createAssetsMock`), `src/router.test.tsx`, `src/index.css.test.ts`, `ASSETS.md`.
- **Decisions already made:** ADR 0002 (PixiJS v8 + `@pixi/react` v9 + Howler.js; React/DOM owns shell, controls, dialogs, live regions; lazy-only in Game chunks; muted by default; assets in `src/games/<slug>/assets/` tracked in `ASSETS.md`). Game styles stay in `src/games/gold-vault/gold-vault.css` (enforced by `src/index.css.test.ts`). Glossary terms: `Game`, `Lobby`, `Wallet`, `Balance`, `Spin`, `Bet`, `Payline`, `Coin`, `Hold-and-Win`, `Respin`, `Fixed Jackpot`.
- **Stack packages:** Web Frontend core (`frontend-design`, `accessibility`).

## Implementation Decisions

### 1. React/DOM vs. PixiJS Boundary

- **Keep in React/DOM (`GoldVault.tsx`, `PaytableDialog.tsx`):**
  - Header (`Back to Lobby`, `<h1>Gold Vault</h1>`, `Paytable` button).
  - Fixed Jackpot ladder (`<section aria-label="Fixed jackpots">`) displaying Grand, Major, Minor, Mini in the active currency, updating on Bet/currency changes and marking won tiers (`data-won="true"`).
  - Vault Bonus HUD (`<section aria-label="Vault Bonus status">`) showing `Respins left`, `Locked Coins: X/15`, and `Bonus total`.
  - `role="status"` live region with changing sequence prefixes (`Spin N:`, `Respin N:`, `Update N:`), insufficient funds hint + `Add money` button, Bet radio fieldset, `Spin` / `Respin` buttons, Vault Bonus summary region + `Continue` button, and `PaytableDialog`.
  - Update `PaytableDialog.tsx` to render the real symbol sprite images (`<img src={...} alt="" aria-hidden="true" className="paytable__icon" />`) alongside each symbol label instead of emoji glyphs so paytable art matches the reels.
- **Move to PixiJS (`PixiStage` + `GoldVaultScene.tsx`):**
  - Wrap the board in `<PixiStage ariaLabel={inBonus ? 'Vault Bonus reels' : 'Gold Vault reels'} assets={GOLD_VAULT_ASSETS} loadingLabel="Unlocking Gold Vault…" className="vault__stage">`.
  - Render the entire 5×3 reel viewport, heist-vault steel door frame and recessed chamber background, 5 masked reel columns, all regular symbols and Coins (with crisp multiplier/jackpot labels), glowing Payline paths, Hold-and-Win locked Coin clamps, respin shutter/counter pulse, spark particles, and Fixed Jackpot reveal overlay inside PixiJS.
  - Remove all DOM reel/cell markup, inline SVG Paylines, and CSS `@keyframes` (`vault-reel-spin-*`, `vault-respin-pulse`) from `GoldVault.tsx` and `gold-vault.css`. Keep only layout, HUD, jackpot ladder, summary, button, and `PixiStage` sizing styles in `gold-vault.css`.

### 2. Visual Direction & Asset Manifest (`src/games/gold-vault/assets/`)

- **Theme:** Heist vault — brushed gunmetal steel (`#1c232b`, `#2d3744`), deep vault shadow (`#0b0e12`), bullion gold (`#f2c14e`, `#fff0b3`), burnished bronze/copper/platinum tier accents for Mini/Minor/Major Coins.
- **Sprite assets (`src/games/gold-vault/assets/sprites/`):** Original AI-generated or authored CC0 raster `.webp` (or `.png` if WebP encoding is unavailable) sprites, lowercase `kebab-case`, imported with `?no-inline` for `PixiStage` `Assets.load`:
  - `vault-bg.webp` — steel vault door & recessed 5×3 chamber backdrop for base Spins.
  - `vault-bonus-bg.webp` — open/lit bullion-vault backdrop for Hold-and-Win mode.
  - `vault-lock-frame.webp` — metallic clamp/bolt ring rendered over locked Coins.
  - 8 regular symbol sprites: `sym-j.webp`, `sym-q.webp`, `sym-k.webp`, `sym-a.webp`, `sym-cash.webp`, `sym-key.webp`, `sym-bag.webp`, `sym-diamond.webp`.
  - 4 Coin sprites: `coin-cash.webp`, `coin-mini.webp`, `coin-minor.webp`, `coin-major.webp`.
  - `gold-spark.webp` — radial glint/spark texture for lightweight pooled particle bursts.
- **Audio assets (`src/games/gold-vault/assets/audio/`):** Original/CC0 compressed `.ogg` (or `.webm`) with `.mp3` fallback per `ASSETS.md`:
  - `spin-start` (mechanical tumbler click/whir)
  - `reel-stop` (metallic column lock thud)
  - `payline-win` (gold coin cascade chime)
  - `bonus-trigger` (heavy steel vault bolt unlock + chime)
  - `respin-start` (chamber shutter spin)
  - `coin-lock` (heavy metal slam + coin clink)
  - `jackpot-reveal` (brass/gold fanfare)
- **Tracking:** Register every new sprite and audio file in root `ASSETS.md` with Game `gold-vault`, type, source, license, and attribution.
- **Module:** Centralize asset URL imports and `GOLD_VAULT_ASSETS: readonly PixiAssetEntry[]` in `src/games/gold-vault/assets.ts` (plus `SYMBOL_SPRITE_URLS` for `PaytableDialog.tsx`).

### 3. PixiJS Scene & Animation Design (`src/games/gold-vault/GoldVaultScene.tsx`)

- Register only the Pixi classes actually used via `extend({ Container, Graphics, Sprite, Text })`.
- **Responsive logical layout:** Because `PixiStage` uses `<Application resizeTo={containerRef}>`, `app.screen.width`/`height` mutates imperatively without triggering React re-renders. `GoldVaultScene` must subscribe to `app.renderer.on('resize', ...)` (cleaning up on unmount) or detect screen-size changes inside `useTick` to recompute layout dynamically from `app.screen` (aspect ratio ~5:3 with padding for the steel vault bezel and top Respin counter bar). In `gold-vault.css`, `.vault__stage` must set `aspect-ratio: 16 / 10` (or `5 / 3`) and override `.pixi-stage`'s `min-height: 20rem` (e.g., `min-height: 0`) so desktop and mobile (`390px`) viewports render a proportional vault board without clipping or vertical letterboxing.
- **Ticker-driven animations (`useTick`):**
  - **Base Spin:** Clip the 5 reel columns with a `Graphics` mask. Drive each column's Y offset from elapsed time using `buildReelStrip`, `REEL_FILLER_COUNTS`, and `reelDurationsMs` (from `reelAnimation.ts` / props) with cubic ease-out and a brief mechanical settle bounce. Track fired columns per `spinId` in a ref and fire `onReelStop(colIndex)` at most once per column per `spinId`, only while `isSpinning` is `true`, and never when `reducedMotion` is `true`—guarding against late or duplicate audio if `useTick` lags behind `setTimeout` settle (e.g., in a backgrounded tab).
  - **Payline Wins:** On settle with `activeWins.length > 0`, draw glowing layered gold `Graphics` polylines connecting only each win's matched positions (3, 4, or 5 cells), gently pulse winning symbol sprites, dim non-winning cells (`alpha = 0.42`), and emit a short pooled burst of `gold-spark` sprites.
  - **Hold-and-Win — Coins Slam & Lock In:** When entering Vault Bonus (triggering Coins) or landing `bonus.lastNewCells` on a Respin, animate each newly locked Coin with a scale slam (`1.45 → 0.92 → 1.0` over ~240 ms), snap `vault-lock-frame` onto the cell, apply a damped micro-shake (±3 px over ~140 ms) to the vault container, and emit gold sparks from each newly locked cell.
  - **Hold-and-Win — Respin Counter Pulse:** Render an in-vault 3-pip Respin indicator bar integrated into the top steel bezel during bonus mode. When `respinsLeft` resets to 3 after locking a new Coin, pulse the pips and gold glow ring; during `isRespinning`, animate empty chambers with a smooth rotating/sweeping steel tumbler gleam.
  - **Fixed Jackpot Reveal:** Restrict jackpot reveal crests strictly to **locked Coins in Vault Bonus** (triggering jackpot Coins on bonus entry, or Mini/Minor/Major Coins in `bonus.lastNewCells` on a Respin) plus `grandAwarded` (15/15); never fire the reveal on a non-triggering base Spin (`coinCount < 6`, `triggersBonus === false`) where Coins award `0`. When multiple jackpot tiers land in the same Spin or Respin (including a jackpot Coin on the 15th cell alongside `grandAwarded`), display the single highest-precedence tier (`Grand > Major > Minor > Mini`). Animate a layered PixiJS jackpot reveal crest (tier name + formatted amount, scale-in + radiating gold spark shower) over the vault board that clears automatically after ~1.8 s (or immediately on the next Respin/Continue) without blocking DOM interaction.
- **Reduced motion (`useReducedMotion()` from `src/pixi/reducedMotion.ts`):**
  - Replace local `isReducedMotion()` in `GoldVault.tsx` with `useReducedMotion()`.
  - When `reducedMotion` is `true`: skip reel strip scrolling (settle in `REDUCED_MOTION_SPIN_MS` with a subtle static dim while spinning), skip slam overshoot, screen shake, particle bursts, and respin pulse; render settled Paylines, locked Coins, and Jackpot reveal statically.
- **Performance:** Reuse pooled particle objects (fixed small pool, e.g., ≤ 40 sprites) rather than allocating display objects per frame; never call React `setState` inside `useTick`; destroy/clear graphics cleanly on unmount.

### 4. Audio Integration (`src/games/gold-vault/sounds.ts`)

- Export `createGoldVaultSounds()` wrapping `createSoundBank` with the 7 sound keys (`spinStart`, `reelStop`, `paylineWin`, `bonusTrigger`, `respinStart`, `coinLock`, `jackpotReveal`) and balanced relative volumes (0.35–0.75).
- Instantiate in `GoldVault.tsx` via `useEffect` (storing in a ref) and call `bank.unload()` on unmount.
- Trigger sounds at state transitions:
  - Spin start → `spinStart`; each reel landing (while `isSpinning` and not reduced motion, at most once per column per `spinId`) → `reelStop`; base settle with `basePayout > 0` → `paylineWin`; bonus trigger → `bonusTrigger` + `coinLock`; Respin start → `respinStart`; Respin settle with new Coin(s) → `coinLock`; newly locked Mini/Minor/Major Coin in Vault Bonus (triggering Coins on bonus entry or `bonus.lastNewCells` on Respin) or `grandAwarded` → `jackpotReveal` (played once using highest-tier precedence `Grand > Major > Minor > Mini`, never on a non-triggering base Spin).
- Sound starts muted (`useAudio` `DEFAULT_MUTED = true`), unlocks on user gesture via `soundManager.ts`, and follows TopBar mute toggling automatically.

### 5. Unchanged Contracts & Edge Cases

- `src/games/gold-vault/math.ts` and `src/games/gold-vault/math.test.ts` remain **completely unchanged**.
- `GoldVault.tsx` preserves exact Wallet debit/credit semantics, unmount pending-payout settlement without double-crediting, bet locking during bonus, and all props (`createSpinRng`, `onOpenSettings`, `reelDurationsMs`, `respinDurationMs`).
- While `PixiStage` assets are still loading, keep `Spin` disabled (or let `PixiStage` signal readiness via an `onReady` or allow Spin after mount—see `Decided:` below: keep `Spin` functional once assets are ready, and disable `Spin` while `PixiStage` is loading/errored so the player cannot spin an unrendered board; note `GoldVault.test.tsx` resolves mocked `Assets.load` immediately or via helper).
- Remove unused `getPaylineSvgPoints` from `reelAnimation.ts` only if no other file imports it; keep `REEL_DURATIONS_MS`, `RESPIN_DURATION_MS`, `REDUCED_MOTION_SPIN_MS`, `REEL_FILLER_COUNTS`, `buildReelStrip`, and `getWinningCellKeys`.

## Testing Decisions

- **Validation platforms:** web
- **Shared resources:** none
- **Unit / Integration Tests**:
  - **Math seam (unchanged prior art):** `npx vitest run src/games/gold-vault/math.test.ts` — confirms all rules, 20 paylines, Hold-and-Win, and RTP tests pass unmodified.
  - **Component seam (updated prior art):** `npx vitest run src/games/gold-vault/GoldVault.test.tsx` — mock `@pixi/react`, `pixi.js`, and `howler` using `src/test/mockPixi.tsx` (following `src/pixi/PixiStage.test.tsx` and `src/pixi/PixiDemo.test.tsx`). Cover:
    1. `PixiStage` loading screen + progress + error/retry before canvas mounts.
    2. Initial 5×3 Pixi scene render, Fixed Jackpot ladder updates on bet/currency change.
    3. Base Spin debit, settle credit, winning Payline state passed to Pixi scene, and `spinStart`/`paylineWin` sound calls.
    4. Full Hold-and-Win flow (6+ Coins trigger, locked Coins, Respin miss/hit reset, 0-respin end, single credit, Continue) and `bonusTrigger`/`respinStart`/`coinLock` sound calls.
    5. Immediate 15-Coin Grand award, 15th-cell Respin Grand award, multi-jackpot precedence (`Grand > Major > Minor > Mini`), and confirming a Mini/Minor/Major Coin on a non-triggering base Spin (`coinCount < 6`) does **not** fire `jackpotReveal`.
    6. Unmount mid-spin / mid-bonus / mid-respin credits pending payout once and calls `soundBank.unload()`.
    7. `prefers-reduced-motion: reduce` skips reel strips and settles in `REDUCED_MOTION_SPIN_MS`.
    8. Sound respects `useAudio` mute default (`muted: true`) and plays only when unmuted after gesture.
    9. Insufficient balance → Settings dialog (`Add money`), `PaytableDialog` with symbol art, and changing `role="status"` sequence prefixes.
  - **Route & CSS & Full Suite seams:** `src/router.test.tsx` (add Pixi/Howler mocks if needed so jsdom lazy-load tests for `/games/gold-vault` pass cleanly), `src/index.css.test.ts`, and full `npm run check`.
  - **Lazy-chunk verification:** Inspect `dist/assets/` after `npm run build` to confirm `pixi`, `howler`, and `gold-vault` assets are emitted in lazy chunks and not referenced by the Lobby entry bundle.
- **Local Deployment Check**: Run `npm run preview` (or `npm run dev`), verify HTTP 200 on `/` and `/games/gold-vault`.
- **Web / HTTP Gateway Verification (`playwright-cli`)**:
  - Open `/` (Lobby) and verify zero Gold Vault sprite/audio network requests occur on the Lobby route.
  - Navigate to `/games/gold-vault`, verify the loading overlay clears and a non-zero WebGL `<canvas>` renders inside the `Gold Vault reels` region with zero console/page errors.
  - Click `Spin`, sample `requestAnimationFrame` frame deltas (`performance.now()`) across the ~1 s spin window to verify smooth frame pacing (median delta ≤ 20 ms / ~60 fps on hardware-accelerated Chromium, or document headless SwiftShader software-WebGL cap while verifying no single-frame stall > 100 ms), and verify Balance/status text settles cleanly; open `Paytable` and verify symbol icons load (`naturalWidth > 0`).
  - Toggle the TopBar `Mute sound` button (`aria-pressed="true"` → `"false"`) and spin again without audio/console errors.
  - Test with `prefers-reduced-motion: reduce` emulated and at mobile viewport (`390×844`) verifying no horizontal overflow; capture screenshots of idle, spinning/win, and paytable states in `validation/`.
- **Mobile App Flow Verification (`maestro`)**: n/a (not selected)
- **Hyper-V Lab Verification (`hyperv-lab`)**: n/a (not selected)
- **Manual Verification**: Inspect captured screenshots for heist-vault visual polish (steel door, gold bars, legible Coins, clean alignment at desktop & mobile) and verify `ASSETS.md` lists every committed file under `src/games/gold-vault/assets/` with valid source and license.

## Out of Scope

- Changing Gold Vault rules, symbol weights, Paylines, payouts, RTP, or Wallet/Round history behavior.
- Porting any other Game to PixiJS or modifying the Lobby, Wallet, or TopBar chrome.
- Modifying `src/games/gold-vault/math.ts` or `src/games/gold-vault/math.test.ts`.
- Adding background music loops or new audio settings beyond the existing global mute toggle.

## Further Notes

- Decided: Use individual `.webp` (or `.png`) sprite files in `src/games/gold-vault/assets/sprites/` loaded via `PixiStage`'s `assets` prop with `?no-inline` rather than a manually packed JSON texture atlas (reuses `PixiStage` progress tracking cleanly, requires no external atlas packer, and lets `PaytableDialog` display the same symbol images directly in `<img>` elements).
- Decided: Keep the Fixed Jackpot ladder, Vault Bonus HUD, `role="status"` announcements, summary panel, bet controls, and `PaytableDialog` in React/DOM while rendering the 5×3 reel board, Paylines, Coin slam/lock animations, in-vault Respin counter pulse, and Fixed Jackpot visual reveal in PixiJS (follows ADR 0002's React/DOM accessibility boundary and preserves keyboard/screen-reader usability).
- Decided: Generate/author original CC0 heist-vault sprites and CC0 sound effects (`.ogg`/`.webm` + `.mp3` fallback per `ASSETS.md`) committed directly under `src/games/gold-vault/assets/` and documented in `ASSETS.md` (zero third-party runtime dependencies or licensing risk).
- Decided: Disable `Spin` while `PixiStage` is loading/errored by exposing an optional `onStatusChange` callback on `PixiStage` (or keeping `PixiStage` untouched and allowing `GoldVault` to track readiness via a child mount callback inside `<PixiStage>`) — prefer a lightweight child-mount `onReady` callback inside `GoldVaultScene` so `src/pixi/PixiStage.tsx` does not need API changes unless necessary.
- Decided: Use `GoldVault.test.tsx` with `src/test/mockPixi.tsx` as the primary component test seam and `playwright-cli` against `npm run preview` for real WebGL/canvas verification (matches ADR 0002 and `PixiDemo.test.tsx` prior art).
- Decided: Restrict jackpot reveal crests and `jackpotReveal` audio strictly to locked Coins in Vault Bonus plus `grandAwarded`, using highest-tier precedence (`Grand > Major > Minor > Mini`) when multiple jackpots land together (avoids celebrating unwon Coins on non-triggering base Spins and prevents overlapping reveal banners).
