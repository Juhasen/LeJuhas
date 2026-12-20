# Crown Cascade: 6x5 Cluster-Pays Slot with Tumbles and Multiplier Spots

Issue: #14

## Problem Statement

LeJuhas currently ships only a classic 3×3 payline Slot Machine. Issue #14 adds **Crown Cascade**, a royal/palace-themed 6×5 cluster-pays slot featuring tumbling reels, doubling Multiplier Spots (up to 128×), Crown Scatter Free Spins with persistent Multiplier Spots, and a 5,000× Bet maximum win cap, registered lazily in the Lobby and integrated with the existing Wallet.

## Solution

1. Extract the shared seedable PRNG (`createRng`, `createRandomSeed`) from `src/games/slot-machine/math.ts` into `src/lib/rng.ts` and re-export it from `slot-machine/math.ts` so no game duplicates RNG code.
2. Implement pure, seedable cluster-pays and tumble math under `src/games/crown-cascade/math.ts` covering orthogonal flood-fill Cluster detection, multi-step Tumble resolution returning every intermediate grid, Multiplier Spot tracking (marked on 1st hit, 2× on 2nd hit, doubling up to 128×), Crown Scatter Free Spins (4+ Scatters award 10 Free Spins with persistent spots), a 5,000× Bet max win cap that terminates Spins early, and a calibrated paytable whose seeded 1,000,000-round Monte Carlo RTP lands between 94% and 97%.
3. Build a lazy-loaded, accessible, responsive `CrownCascade` UI (`src/games/crown-cascade/CrownCascade.tsx`) and `CrownPaytableDialog` (`src/games/crown-cascade/CrownPaytableDialog.tsx`) registered in `src/games/registry.ts` at `/games/crown-cascade`, animating each Tumble removal and drop step with a running Spin total and respecting `prefers-reduced-motion`.

## User Stories

1. **As a player**, I want to launch Crown Cascade from the Lobby at `/games/crown-cascade` so that I can play a modern 6×5 cluster-pays slot alongside the classic Slot Machine.
2. **As a player**, I want winning Clusters of 5+ orthogonally connected symbols to Tumble and build Multiplier Spots on the cells they hit so that chained wins in a single Spin escalate in payout.
3. **As a player**, I want 4+ Crown Scatters to award 10 Free Spins where Multiplier Spots persist between Spins so that the bonus round creates high-multiplier combinations without deducting additional Bet from my Balance.
4. **As a player using keyboard navigation, a screen reader, reduced motion, or a 320px mobile screen**, I want full keyboard control, live win announcements, non-animated tumble step playback under reduced motion, and a responsive layout so that the game is playable in any environment.

## Repo facts

- **Build / test / lint / format:** `npm run build` (`tsc -b && vite build`), `npm test` (`vitest run`), `npm run lint` (`eslint .`), `npm run format:check` (`prettier --check .`), `npm run format` (`prettier --write .`). Node `>= 24` (`.nvmrc`).
- **Start / redeploy / health check:** `npm run dev` serves at `http://localhost:5173/`; `npm run preview` serves the production build at `http://localhost:4173/`. No backend or env vars required (frontend-only SPA).
- **Relevant files and interfaces:**
  - `src/games/registry.ts` — `GameDefinition` (`slug`, `name`, `description`, `lazy`) and `GAMES` array consumed by `src/router.tsx` and `src/views/Lobby.tsx`.
  - `src/wallet/walletStore.ts` — `useWallet` Zustand store (`balance`, `currency`, `withdraw(amount)`, `credit(amount)`). Both `withdraw` and `credit` require positive integers (`Number.isInteger(amount) && amount >= 1`).
  - `src/shell/shellContext.ts` — `AppShellContext` (`openSettings: () => void`) via `useOutletContext`.
  - `src/lib/formatBalance.ts` — `formatBalance(amount, currency)`.
  - `src/games/slot-machine/math.ts` — currently exports `createRng` and `createRandomSeed` (to be extracted to `src/lib/rng.ts`).
  - `src/games/slot-machine/SlotMachine.tsx`, `PaytableDialog.tsx`, `SlotMachine.test.tsx`, `math.test.ts` — prior art for game UI, native `<dialog>` paytable, wallet unmount safety, and Vitest seams.
  - `src/index.css` — global CSS custom properties (`--bg`, `--surface`, `--border`, `--accent`, `--text`, `--text-muted`, `--danger`) and component styles.
  - `src/router.test.tsx`, `src/test/setup.ts` — router tests and jsdom `<dialog>` + wallet reset setup.
- **Decisions already made:** ADR 0001 (`docs/adr/0001-v1-frontend-stack.md`: frontend-only Vite + React + TypeScript, React Router v8 data mode, Zustand persisted Wallet, plain global CSS, Vitest + jsdom + RTL). `GLOSSARY.md` defines `Lobby`, `Game`, `Wallet`, `Balance`, `Spin`, `Bet`, `Payline`, `Cluster`, `Tumble`, `Multiplier Spot`, `Scatter`, `Free Spins`. `tsconfig.app.json` enables `erasableSyntaxOnly`, `verbatimModuleSyntax`, `allowImportingTsExtensions`.
- **Stack packages:** `frontend-design`, `accessibility`.

## Implementation Decisions

### 1. Shared RNG Extraction (`src/lib/rng.ts`)
- Move `createRng(seed: number): () => number` (Mulberry32) and `createRandomSeed(): number` from `src/games/slot-machine/math.ts` into `src/lib/rng.ts`.
- Re-export `createRng` and `createRandomSeed` from `src/games/slot-machine/math.ts` so existing callers and tests remain intact.

### 2. Pure Game Math (`src/games/crown-cascade/math.ts`)
- **Grid & constants:**
  - `GRID_COLS = 6`, `GRID_ROWS = 5` (30 cells, indexed `[row][col]` with row `0` at top).
  - `MIN_CLUSTER_SIZE = 5`, `MAX_SPOT_MULTIPLIER = 128`, `SCATTER_TRIGGER_COUNT = 4`, `FREE_SPINS_AWARDED = 10`, `MAX_WIN_MULTIPLIER = 5000`.
  - `BET_PRESETS = [1, 5, 10, 25, 50] as const`, `DEFAULT_BET = 10`.
- **Symbols (original royal/palace theme):**
  - 7 paying symbols + 1 Scatter (`crown`):
    - Low-tier jewels: `sapphire`, `emerald`, `ruby`, `amethyst`
    - High-tier regalia: `goblet` (Chalice), `ring` (Signet Ring), `scepter` (Royal Scepter)
    - Scatter: `crown` (Crown — never forms paying Clusters and is never removed by Tumbles)
  - Cluster-size payout tiers: `5`, `6-7`, `8-10`, `11-14`, `15+`.
  - All base tier multipliers are positive integers so every payout (`bet * baseMultiplier * effectiveSpotMultiplier`) is an exact positive integer for every integer `bet >= 1`, compatible with `useWallet.credit` and bet-invariant in RTP.
  - Symbol weights and tier multipliers are calibrated so the seeded 1,000,000-round Monte Carlo RTP (`simulateRound`) lands within `[94%, 97%]` (target `~95.5%`).
- **Cluster detection (`findClusters(grid)`):**
  - Pure 4-directional (orthogonal: up, down, left, right) flood fill over the 5×6 grid.
  - Diagonal touches do not connect cells.
  - Skips `'crown'` cells; returns all disjoint Clusters with `cells.length >= 5`, each with `{ symbol, cells }`.
- **Multiplier Spots (`SpotGrid` & `spotMultiplierFromHits`):**
  - Represent spots as a 5×6 grid of non-negative integer hit counts (`0` = unmarked, `1` = marked with no active multiplier yet, `2` = `2×`, `3` = `4×`, ..., `8+` = `128×`).
  - `spotMultiplierFromHits(hits)`: returns `0` when `hits < 2`, else `Math.min(128, 2 ** (hits - 1))`.
  - On each Tumble step with winning Clusters:
    1. Increment hit count by `1` for every cell belonging to a winning Cluster (since winning Clusters on a step are disjoint, each winning cell increments once per Tumble).
    2. For each winning Cluster, compute `spotSum = sum(spotMultiplierFromHits(spotsAfter[r][c]))` over its cells. Effective multiplier is `spotSum > 0 ? spotSum : 1`.
    3. Cluster payout is `bet * baseMultiplier * effectiveMultiplier`.
- **Tumble resolution (`applyTumble`, `resolveCascade`, `spinCrownCascade`):**
  - `applyTumble(grid, removedMask, rng)`: removes all cells in winning Clusters, shifts surviving symbols down within each column to fill gaps, and drops newly sampled symbols from `pickSymbol(rng)` into the empty top cells of each column.
  - `resolveCascade(initialGrid, bet, rng, options?)`: accepts optional `{ initialSpots?: SpotGrid; maxPayoutRemaining?: number }` (default `emptySpotGrid()` and `bet * MAX_WIN_MULTIPLIER`). Loops until no winning Cluster exists or `maxPayoutRemaining` is reached:
    - Records a `TumbleStep` containing `gridBefore`, `clusters` (with per-cluster `baseMultiplier`, `spotMultiplier`, `payout`), `spotsAfter`, `stepPayout`, `runningTotal`, `gridAfter`, and `capped`.
    - If cumulative payout reaches `maxPayoutRemaining`, clamps `stepPayout` so total does not exceed the cap, sets `capped: true` and `maxWinCapped: true`, skips `applyTumble` so `gridAfter === gridBefore` (and `finalGrid` equals that capped grid), and stops immediately without running further tumbles.
  - After tumbling stops, counts `'crown'` cells on `finalGrid`. If `scatterCount >= 4` and `!maxWinCapped`, sets `freeSpinsAwarded = 10` (else `0`).
  - `spinCrownCascade(bet, rng, options?)`: validates positive integer `bet` (throws `RangeError` otherwise), generates initial 5×6 grid, and calls `resolveCascade`.
  - `simulateRound(bet, rng)`: executes 1 paid base Spin; if `freeSpinsAwarded > 0`, runs Free Spins in a loop with a fresh persistent `SpotGrid` across the bonus, allowing retriggers (`+10` Free Spins on 4+ Scatters) and sharing the `bet * MAX_WIN_MULTIPLIER` cap across the entire round. Returns total round payout.
  - Share the exact same cluster detection, spot upgrade, scoring, tumble, scatter, and cap logic between `resolveCascade` and `simulateRound`, while letting `simulateRound` skip per-step `TumbleStep` UI snapshot allocations (e.g., via an internal cascade runner parameterized on step recording) and use numeric cell indices `row * 6 + col` so 1,000,000 simulated rounds run quickly in Vitest.

### 3. Game Registration & Lazy Routing (`src/games/crown-cascade/index.ts`, `src/games/registry.ts`)
- Export `crownCascadeGame: GameDefinition` with `slug: 'crown-cascade'`, `name: 'Crown Cascade'`, `description: '6×5 cluster pays · tumbles & multiplier spots'`, and `lazy` importing `CrownCascade`.
- Append `crownCascadeGame` to `GAMES` in `src/games/registry.ts`. `src/router.tsx` and `src/views/Lobby.tsx` automatically expose `/games/crown-cascade` and the Lobby card.

### 4. Visual Design, Component & Accessibility (`src/games/crown-cascade/CrownCascade.tsx`, `CrownPaytableDialog.tsx`, `src/index.css`)
- **Aesthetic & layout (`frontend-design`):**
  - Keep the LeJuhas dark shell and top bar untouched; style `.cascade` in `src/index.css` using palace-inspired accents (deep royal plum board surface, burnished gold trim, distinct jewel/regalia inline SVG icons with shape + color differentiation so color is never the sole cue).
  - Center the 6×5 grid as the primary focal point (`max-width: 34rem`), flanked by a concise header (`Back to Lobby`, `<h1>Crown Cascade</h1>`, `Paytable` button), a compact status/running-total bar (plus Free Spins counter banner only while in Free Spins), Bet presets fieldset, and full-width primary action button (`Spin` or `Free Spin (N left)`).
  - Render Multiplier Spot states clearly on each cell: subtle frame/dot for marked (1st hit), high-contrast badge (`×2` … `×128`) for active multipliers with `>= 4.5:1` contrast.
- **Tumble playback & reduced motion:**
  - Accept injectable props `{ createSpinRng?: () => () => number; onOpenSettings?: () => void; stepDelayMs?: { highlight: number; drop: number; reduced: number } }` for deterministic testing.
  - For a 0-tumble (losing) Spin, render `initialGrid` immediately and settle after a single `drop` delay (or a single `reduced` delay when `prefers-reduced-motion: reduce` is active), keeping fake-timer scheduling predictable.
  - For each `TumbleStep`, show winning Cluster highlight/removal (`data-phase="clearing"`) for `highlight` ms, update Multiplier Spots and running Spin total, then (unless `step.capped`) transition to `gridAfter` (`data-phase="dropping"`) for `drop` ms.
  - Under `prefers-reduced-motion: reduce`, step through each intermediate grid using `reduced` delay with CSS animations/transitions disabled (no drop or pop motion) while still displaying each step's grid, spots, and running Spin total.
- **Paytable dialog (`CrownPaytableDialog.tsx`):**
  - Native `<dialog>` matching `.paytable` patterns (`aria-labelledby`, backdrop click to close, close button).
  - Displays the 7 paying symbols ordered highest-to-lowest with their 5 cluster-size tiers (`5`, `6–7`, `8–10`, `11–14`, `15+`) as compact integer multipliers (`1×`, `2×`, …) using `tabular-nums`, paired with a summary line showing the current Bet (`Payout = Bet × Multiplier × Spot Sum; current bet: <formatted bet>`). Using compact integer multipliers instead of 5 formatted currency columns keeps the table inside `.paytable`'s ~248px inner width at `320px` viewport with zero horizontal overflow.
  - Includes concise rule sections for **Tumbles**, **Multiplier Spots** (marked on 1st hit, `2×` on 2nd hit, doubling up to `128×`, summed under each Cluster), **Crown Scatters** (4+ on final grid award 10 Free Spins with persistent Multiplier Spots; retriggers award +10), and the **5,000× Bet maximum win cap**.
- **Wallet & Free Spins lifecycle:**
  - Base Spin withdraws `bet` on start; Free Spins deduct `0` and lock the Bet selector at the triggering Bet.
  - Pending payout is tracked in a ref (`pendingPayoutRef`) and credited when the Spin finishes—or immediately on unmount if the player navigates away mid-tumble—preventing lost wins or double-crediting.
  - When a base Spin awards Free Spins, enter Free Spins with a fresh empty `SpotGrid` (base-spin spots do not carry into Free Spins), initialize `bonusRemainingCap = bet * MAX_WIN_MULTIPLIER - triggeringSpin.totalPayout`, and track cumulative bonus payout for the Free Spins banner.
  - Each manual `Free Spin` calls `spinCrownCascade(bet, rng, { initialSpots: freeSpinSpots, maxPayoutRemaining: bonusRemainingCap })`, persists `result.finalSpots` into `freeSpinSpots`, subtracts `result.totalPayout` from `bonusRemainingCap`, adds `result.freeSpinsAwarded` on retriggers, and ends Free Spins early if `result.maxWinCapped` is true or `bonusRemainingCap <= 0` (or when remaining Free Spins reach `0`), resetting Multiplier Spots when Free Spins end.
  - Insufficient balance (outside Free Spins and when not spinning) disables `Spin`, shows `Not enough balance for this bet.`, and offers `Add money` wired to `openSettings` (matching `SlotMachine`).
- **Accessibility (`accessibility`):**
  - Native `<button>`, `<fieldset>/<legend>` radio bet controls, and native `<dialog>` for `CrownPaytableDialog`.
  - All interactive targets `>= 44×44px`; `:focus-visible` outlines preserved; zero horizontal overflow at `320px`, `375px`, and `1280px`.
  - Polite `role="status"` live region announces Spin/tumble progress, total win, Free Spins trigger, and max win cap with spin counter disambiguation (matching `SlotMachine`).

## Testing Decisions

- **Validation platforms:** `web`
- **Unit / Integration Tests**:
  - Command: `npm test` (plus `npm run format:check`, `npm run lint`, `npm run build`).
  - **Seam 1 — Pure math (`src/games/crown-cascade/math.test.ts`, prior art: `src/games/slot-machine/math.test.ts`):**
    - `findClusters`: L-shaped cluster of 5+, two separate clusters of the same symbol, cluster of exactly 4 (no win), diagonal-only adjacency (no win), Crown Scatters ignored.
    - `resolveCascade` / `applyTumble`: returns every intermediate `TumbleStep` grid, verifies gravity drop and top refill, and ends when no clusters remain.
    - Multiplier Spots: 1st hit marks without multiplying, 2nd hit becomes `×2`, subsequent hits double (`×4`, `×8`, …, `×128`), cap holds at `×128`, multiple spots under one cluster sum together, spots reset between base Spins and persist across Free Spins.
    - Scatters & Free Spins: 4+ Crowns award 10 Free Spins; 3 Crowns award 0; retriggers award +10.
    - Max win cap (`5000 * bet`): terminates Spin/bonus early and clamps payout.
    - Seeded Monte Carlo RTP test (`simulateRound` over 1,000,000 seeded rounds, with explicit `30_000` ms Vitest timeout on the `it(...)` block) asserting `0.94 <= rtp <= 0.97`.
  - **Seam 2 — Shared RNG (`src/lib/rng.test.ts`):** deterministic output for same seed, divergence for different seeds, `[0, 1)` bounds, valid uint32 from `createRandomSeed`.
  - **Seam 3 — Component & Wallet integration (`src/games/crown-cascade/CrownCascade.test.tsx`, prior art: `src/games/slot-machine/SlotMachine.test.tsx`):**
    - Uses injected `createSpinRng` and short `stepDelayMs` with fake timers.
    - Verifies 6×5 grid render, bet withdrawal, intermediate tumble step display and running Spin total, Multiplier Spot badges and base-game reset, Free Spins trigger/persistence/no-deduction, max win cap announcement, `prefers-reduced-motion` stepping without drop animation, insufficient funds + `Add money` -> Settings dialog, unmount mid-spin crediting without double-credit, and `CrownPaytableDialog`.
  - **Seam 4 — Routing & Lobby (`src/router.test.tsx`, existing file):**
    - Extend `src/router.test.tsx` to assert Crown Cascade appears in the Lobby and lazy-loads at `/games/crown-cascade`.
- **Local Deployment Check**: Start `npm run dev` on `http://localhost:5173/` (or `npm run preview` on `http://localhost:4173/`), verify HTTP 200 and zero console/page errors on `/` and `/games/crown-cascade`.
- **Web / HTTP Gateway Verification (`playwright-cli`)**:
  - Open `/` -> verify Crown Cascade Lobby card is visible and clickable -> navigate to `/games/crown-cascade`.
  - Verify 6×5 grid renders, Bet selector and `Paytable` dialog work (keyboard Tab/Enter/Escape), and clicking `Spin` deducts Bet, runs tumble/result status updates, and updates the TopBar Balance.
  - Check responsive layouts at `320×568`, `375×812`, and `1280×800` for zero horizontal overflow and visible focus states.
  - Emulate `prefers-reduced-motion: reduce` and verify Spin completes without drop animations.
- **Mobile App Flow Verification (`maestro`)**: `n/a (not selected)`
- **Hyper-V Lab Verification (`hyperv-lab`)**: `n/a (not selected)`
- **Manual Verification**: Inspect visual contrast of Multiplier Spot badges (`×2`–`×128`) and jewel/regalia symbol distinctness on dark background at mobile (`320px`) and desktop (`1280px`).

## Out of Scope

- Backend persistence, server-side RNG, accounts, or real money (per ADR 0001 and #12).
- Autoplay, turbo-spin toggles, Buy Bonus feature, or sound effects.
- Session history tracking (handled by a separate v2 sub-issue).
- Persisting in-progress Free Spins across page reloads or route unmounts.
- Changes to other games (`#13`, `#15`, etc.) beyond re-exporting `createRng`/`createRandomSeed` from `src/lib/rng.ts` in `src/games/slot-machine/math.ts`.

## Further Notes

- No external services are used by this feature (frontend-only SPA per ADR 0001).
- Glossary: `Cluster` -> A group of 5 or more identical paying symbols touching horizontally or vertically on a cluster-pays slot grid.
- Glossary: `Tumble` -> A cascade step inside a Spin in which winning symbols are removed, symbols above fall down, new symbols drop in from the top, and the grid is evaluated again until no winning Cluster remains.
- Glossary: `Multiplier Spot` -> A grid cell marked when it hosts a winning symbol. On its second hit it carries a 2× multiplier, doubling on each further hit up to the game's cap, and multiplies Cluster wins covering that cell from its second hit onward.
- Glossary: `Scatter` -> A special symbol that triggers a bonus feature based on how many appear anywhere on the grid, independent of Paylines or Clusters.
- Glossary: `Free Spins` -> A bonus round of Spins awarded by Scatters that play at the triggering Bet without deducting from the Balance.
- Decided: Shared RNG extraction -> Extract `createRng` and `createRandomSeed` to `src/lib/rng.ts` and re-export from `src/games/slot-machine/math.ts` (follows parent issue #12's no-duplication rule while keeping existing `slot-machine` imports untouched).
- Decided: Integer paytable multipliers -> Use positive integer base multipliers across all 5 cluster tiers (`5`, `6-7`, `8-10`, `11-14`, `15+`) and 7 paying symbols + 1 Crown Scatter, with weights and values calibrated to 94%–97% RTP (`useWallet.credit` requires positive integers, so integer base multipliers keep payouts exact and RTP invariant across all bet presets `[1, 5, 10, 25, 50]`).
- Decided: Multiplier Spot upgrade timing -> Upgrade hit counts on winning cells before scoring that Tumble step's Clusters (`hits = 1` marks the cell with 0 active multiplier -> 1×; `hits = 2` immediately yields `×2`; doubling up to `×128` at `hits >= 8`, with multiple active spots under a Cluster summed and `Math.max(1, sum)` applied; matches the issue wording literally and is order-independent across disjoint Clusters).
- Decided: Scatter evaluation and Free Spins flow -> Count Crown Scatters on the Spin's `finalGrid` after all Tumbles finish; 4+ Crowns award 10 Free Spins starting from a clean persistent `SpotGrid`, with retriggers (+10 Free Spins on 4+ Crowns) and manual `Free Spin` clicks at the locked triggering Bet (Scatters do not disappear on tumbles, manual clicks keep accessibility and testing deterministic, and each Free Spin credits on settle with unmount protection).
- Decided: Maximum win cap scope -> Enforce `5000 * bet` per base Spin and across an entire Free Spins bonus round combined, ending the Spin/bonus early when reached (keeps maximum single-Bet exposure bounded and Monte Carlo RTP stable).
- Decided: Test seams -> Cover pure math + 1,000,000-round Monte Carlo RTP in `math.test.ts`, shared RNG in `src/lib/rng.test.ts`, UI/wallet/tumble/reduced-motion flows via injectable `createSpinRng` and `stepDelayMs` in `CrownCascade.test.tsx`, and Lobby/lazy-route wiring in `src/router.test.tsx` (mirrors existing `slot-machine` seams with no extra test harness needed).
