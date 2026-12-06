# Slot Machine reel animation, win highlights, paytable, and insufficient-funds flow

Issue: #5

## Problem Statement

The Slot Machine implemented in #4 resolves spins instantaneously with no visual reel motion, no indication of which paylines won, and no in-game paytable reference for symbol multipliers or payline patterns. When the player's Balance is lower than the selected Bet, Spin is disabled with only a static text hint, forcing the player to hunt for the Settings button in the top bar to add money.

## Solution

Upgrade `src/games/slot-machine/` and the shell dialog wiring to deliver the full Slot Machine player experience using plain CSS animations, composite-only transforms/opacity, and native `<dialog>` modals (zero new runtime dependencies):

1. **Animated 3-reel spin & spin lock:** Restructure the 3×3 reel viewport into 3 vertical reel columns that animate downward via GPU-composited CSS `translateY` keyframes with staggered, non-uniform settle timing (`550ms`, `780ms`, `960ms`). Deduct the Bet immediately via `withdraw(bet)`, lock the `Spin` button and bet presets while animating, and credit any payout via `credit(totalPayout)` cleanly once the reels settle (with an unmount safeguard so navigating away mid-spin never drops a winning payout). Collapse motion to a gentle `150ms` opacity crossfade under `prefers-reduced-motion: reduce`.
2. **Winning payline highlights:** After reels settle on a win, highlight winning cells, subtly dim non-winning cells, draw an `aria-hidden` SVG payline overlay across all winning paylines, and announce the winning payline names and payout in the status live region.
3. **Paytable modal (`PaytableDialog`):** Add a native `<dialog>` accessible from a `Paytable` button in the Slot Machine header, displaying all 7 symbol multipliers (with live current-bet payout previews) and visual 3×3 diagrams for all 5 paylines derived directly from `SYMBOLS` and `PAYLINES` in `math.ts`.
4. **Insufficient-funds prompt → Settings modal:** Lift `SettingsDialog` state/opener to `AppShell` and expose `openSettings` via React Router outlet context (with an optional prop override for isolated tests). When `!isSpinning && balance < bet`, disable `Spin` and show an insufficient-funds prompt containing an `Add money` button that opens `SettingsDialog` directly.

## User Stories

1. **As a player**, I want clicking `Spin` to animate the 3 reels and lock `Spin` until the reels settle so that each round feels tactile and I cannot accidentally double-spin.
2. **As a player**, I want winning paylines to light up clearly after the reels settle and my payout to be credited cleanly so that I immediately see why and how much I won.
3. **As a player**, I want to open a Paytable modal from the Slot Machine to inspect symbol multipliers, current-bet payouts, and all 5 payline patterns so that I understand the rules without leaving the game.
4. **As a player whose Balance is lower than my selected Bet**, I want `Spin` to be disabled and an insufficient-funds prompt to let me open Settings directly so that I can top up and resume playing immediately.
5. **As a keyboard, screen-reader, or reduced-motion user**, I want the Paytable modal, insufficient-funds action, reel status updates, and reduced-motion spin behavior to be fully keyboard-operable, clearly announced, and comfortable to view.

## Repo facts

- **Build / test / lint / format:** `npm ci`, `npm run build` (`tsc -b && vite build`), `npm test` (`vitest run`), `npm run lint` (`eslint .`), `npm run format:check` (`prettier --check .`), `npm run format`. CI (`.github/workflows/ci.yml`) runs format check, lint, test, build.
- **Start / redeploy / health check:** `npm run dev` serves `http://localhost:5173/`. `npm run build && npm run preview` serves `http://localhost:4173/`. Frontend-only SPA; no backend or env vars. Node 24 (`.nvmrc`).
- **Compiler & test constraints:** TypeScript `erasableSyntaxOnly: true` (no `enum`, use `as const`), `verbatimModuleSyntax: true`, `allowImportingTsExtensions: true`. ESLint enforces `eslint-plugin-react-refresh` (keep non-component exports in `.ts` files). Vitest uses jsdom with `globals: false`; `src/test/setup.ts` polyfills `HTMLDialogElement.prototype.showModal`/`close` and resets `useWallet` + `localStorage` in `afterEach`.
- **Relevant files and interfaces:**
  - `src/games/slot-machine/math.ts`: `SYMBOLS` (7 symbols, multipliers `3`–`100`), `SYMBOL_MAP`, `PAYLINES` (5 paylines: `top`, `middle`, `bottom`, `diag-down`, `diag-up`), `BET_PRESETS` (`[1, 5, 10, 25, 50]`), `DEFAULT_BET` (`10`), `spin(bet, rng): SpinResult`, `createRng`, `createRandomSeed`, `generateGrid`.
  - `src/games/slot-machine/SlotMachine.tsx`: current instant-spin component with `createSpinRng?: () => () => number`, 3×3 `.slot__grid`, `.slot__status`, `.slot__hint`, `.slot__bets`, `.slot__spin`.
  - `src/shell/AppShell.tsx`, `src/shell/TopBar.tsx`, `src/shell/SettingsDialog.tsx`: `TopBar` currently holds `dialogRef` and renders `<SettingsDialog ref={dialogRef} />`; `AppShell` renders `<TopBar />` and `<Outlet />`.
  - `src/wallet/walletStore.ts`: `useWallet` (`balance`, `currency`, `withdraw`, `credit`, `deposit`, `reset`).
  - `src/lib/formatBalance.ts`: `formatBalance(amount, currency)`.
  - `src/index.css`: dark casino tokens (`--bg`, `--surface`, `--border`, `--accent`, `--text`, `--text-muted`, `--danger`), `.settings` `<dialog>` animation (`200ms cubic-bezier(0.23, 1, 0.32, 1)`, `@starting-style` `scale(0.95)` + `opacity: 0`), `.slot__*` styles, `.visually-hidden`, `prefers-reduced-motion` rules.
- **Decisions already made:**
  - ADR `docs/adr/0001-v1-frontend-stack.md`: plain global CSS with custom properties, zero CSS framework, React Router v8 data mode, Zustand Wallet, Vitest.
  - `GLOSSARY.md`: `Lobby`, `Game`, `Wallet`, `Balance` (integer), `Spin`, `Bet`, `Payline`. Games modify Balance only via Wallet (`withdraw` at Spin start, `credit` on settle).
- **Stack packages:** Web Frontend core (`emil-design-eng`, `impeccable` — no `PRODUCT.md`/`DESIGN.md`, `src/index.css` is the incumbent visual authority, `accessibility`) and specialized (`animate`, `animation-performance`, `choreograph`, `fix-layout-shift`).

## Implementation Decisions

**1. Shell-level Settings dialog opener (`src/shell/AppShell.tsx`, `src/shell/TopBar.tsx`, `src/shell/shellContext.ts`)**
- Create `src/shell/shellContext.ts` (separate `.ts` file to satisfy `eslint-plugin-react-refresh`) exporting:
  ```ts
  export interface AppShellContext {
    readonly openSettings: () => void;
  }
  ```
- In `src/shell/AppShell.tsx`:
  - Lift `const settingsDialogRef = useRef<HTMLDialogElement>(null)` and `const openSettings = () => settingsDialogRef.current?.showModal()`.
  - Render `<TopBar onOpenSettings={openSettings} />`, `<main id="main"><Outlet context={{ openSettings } satisfies AppShellContext} /></main>`, and `<SettingsDialog ref={settingsDialogRef} />`.
- In `src/shell/TopBar.tsx`:
  - Accept `{ onOpenSettings }: { onOpenSettings: () => void }`, remove the internal `dialogRef` and `<SettingsDialog />`, and wire the Settings icon button `onClick={onOpenSettings}`.
- All existing Settings dialog behaviors (top-bar button, Escape, backdrop click, close button, form clear) remain unchanged.

**2. Reel spin animation & spin lifecycle (`src/games/slot-machine/SlotMachine.tsx`, `src/games/slot-machine/reelAnimation.ts`)**
- Create `src/games/slot-machine/reelAnimation.ts` (pure helpers, separate `.ts` file for `react-refresh` and direct unit testing):
  - `export const REEL_DURATIONS_MS = [550, 780, 960] as const;` (non-uniform settle gaps: 230ms then 180ms, total < 1s).
  - `export const REDUCED_MOTION_SPIN_MS = 150;`
  - `export const REEL_FILLER_COUNTS = [6, 9, 12] as const;` (more intermediate symbols on longer-spinning reels so angular velocity looks consistent across columns).
  - `buildReelStrip(prevCol: readonly [SymbolId, SymbolId, SymbolId], nextCol: readonly [SymbolId, SymbolId, SymbolId], fillerCount: number, rng: () => number): readonly SymbolId[]`:
    - Returns `[...nextCol, ...fillers, ...prevCol]` so at `t = 0%` the strip starts positioned on `prevCol` (zero start jump) and translates downward to `translateY(0)` landing on `nextCol` (zero end jump).
  - `PAYLINE_SVG_COORDS`: maps each `PaylineDefinition['id']` to `{ x1, y1, x2, y2 }` in a `0 0 300 300` SVG coordinate space (`top`: `(50,50)–(250,50)`, `middle`: `(50,150)–(250,150)`, `bottom`: `(50,250)–(250,250)`, `diag-down`: `(50,50)–(250,250)`, `diag-up`: `(50,250)–(250,50)`).
  - `getWinningCellKeys(wins: readonly PaylineWin[]): ReadonlySet<string>`: returns `"${row}-${col}"` keys for all cells belonging to any winning payline.
- Extend `SlotMachineProps`:
  ```ts
  export interface SlotMachineProps {
    createSpinRng?: () => () => number;
    onOpenSettings?: () => void;
    reelDurationsMs?: readonly [number, number, number];
  }
  ```
  - `onOpenSettings` defaults to `useOutletContext<AppShellContext | null>()?.openSettings`.
  - `reelDurationsMs` defaults to `REEL_DURATIONS_MS`.
- State & refs in `SlotMachine`:
  - `isSpinning: boolean` (initial `false`).
  - `reelStrips: readonly [readonly SymbolId[], readonly SymbolId[], readonly SymbolId[]] | null` (populated while spinning, `null` when settled).
  - `activeWins: readonly PaylineWin[]` (populated on settle, cleared immediately when a new spin starts).
  - `spinId: number` (incremented on spin start, used as `key` on `.slot__reel-strip` so CSS animation triggers cleanly on every spin without restarting mid-flight).
  - `settleTimerRef: RefObject<number | null>` and `pendingPayoutRef: RefObject<number>` (tracks uncredited payout while spinning).
- `handleSpin` flow:
  1. Guard with both React state and the synchronous ref lock: `if (isSpinning || settleTimerRef.current !== null) return;` (prevents double-withdraw, leaked timers, or overwritten payouts if triggered twice before React commits `isSpinning = true`).
  2. Call `if (withdraw(bet) !== 'ok') return;`.
  3. Run `const rng = createSpinRng(); const result = spin(bet, rng);`.
  4. Record `pendingPayoutRef.current = result.totalPayout`.
  5. Detect reduced motion: `const reducedMotion = typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;`.
  6. Compute `settleMs = reducedMotion ? REDUCED_MOTION_SPIN_MS : Math.max(...reelDurationsMs)`.
  7. Clear `activeWins` (`[]`), set `isSpinning = true`, increment `spinId`, and (when `!reducedMotion`) build `reelStrips` for columns `0, 1, 2` from current `grid` to `result.grid` using `buildReelStrip`, reusing the exact `rng` instance created in step 3 (do not call `createSpinRng()` a second time).
  8. Schedule `settleTimerRef.current = window.setTimeout(...)` for `settleMs`:
     - Clear `settleTimerRef.current = null`.
     - If `pendingPayoutRef.current > 0`, call `credit(pendingPayoutRef.current)` and reset `pendingPayoutRef.current = 0`.
     - Update `grid` to `result.grid`, `lastResult` to `result`, `activeWins` to `result.wins`, `reelStrips` to `null`, `isSpinning` to `false`, and increment `spinCount`.
- Unmount cleanup `useEffect`:
  - On unmount, if `settleTimerRef.current !== null`, call `window.clearTimeout(settleTimerRef.current)`.
  - If `pendingPayoutRef.current > 0`, immediately call `credit(pendingPayoutRef.current)` and set `pendingPayoutRef.current = 0` so navigating away mid-spin never loses a player's winning payout.
- Controls while spinning:
  - `Spin` button: `disabled={isSpinning || insufficientBalance}`, text `"Spinning…"` while `isSpinning` else `"Spin"`, `aria-busy={isSpinning || undefined}`. Button is full-width (`width: 100%`, `min-height: 48px`) so the label swap causes zero layout shift.
  - Bet radio inputs: `disabled={isSpinning}` so the player cannot alter the displayed bet mid-round. Style `.slot__bets label:has(:disabled)` with `opacity: 0.55; cursor: not-allowed;` so disabled presets visibly communicate locked state.
  - `Paytable` button: remains enabled during spin.

**3. 3-column reel viewport & winning payline highlights (`SlotMachine.tsx`, `src/index.css`)**
- Wrap the 3×3 viewport in `<div className="slot__grid-frame">` (`position: relative`):
  - `<div className="slot__grid" role="group" aria-label="Slot machine reels" aria-busy={isSpinning || undefined}>` uses `display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0; padding: 0.5rem;`.
  - Each column `<div key={colIndex} className="slot__reel" data-reel={colIndex}>` locks its viewport height to exactly 3 square cells via `aspect-ratio: 1 / 3; overflow: hidden;` so mounting a 12-, 15-, or 18-cell strip never changes the grid height (`fix-layout-shift`).
  - Zero inter-cell `gap` inside `.slot__reel` and `.slot__reel-strip`: every cell is wrapped in `.slot__cell-slot` (`width: 100%; aspect-ratio: 1; padding: 0.25rem;`) containing `.slot__cell` (`width: 100%; height: 100%;`). This produces uniform `0.5rem` visual gutters horizontally and vertically while making strip height an exact multiple of cell-slot height (`N × cellHeight`) with zero gap drift.
  - Inside each `.slot__reel`:
    - When settled (`!isSpinning` or `reducedMotion`): render the 3 `.slot__cell-slot` items for `rowIndex` `0..2`, each containing `.slot__cell` with `data-row={rowIndex}`, `data-col={colIndex}`, `data-symbol={symbol.id}`, `data-winning={isWinning ? 'true' : undefined}`, plus `.slot__cell--win` if winning or `.slot__cell--dim` if `activeWins.length > 0 && !isWinning`. Each cell keeps `<span aria-hidden="true">{symbol.glyph}</span><span className="visually-hidden">{symbol.label}</span>`.
      - `.slot__cell--win`: `border-color: var(--accent); background: color-mix(in srgb, var(--accent) 16%, var(--bg)); animation: slot-win-pop 220ms cubic-bezier(0.23, 1, 0.32, 1) both;` where `@keyframes slot-win-pop { from { transform: scale(0.95); opacity: 0.7; } to { transform: scale(1); opacity: 1; } }` (composite-only `transform` + `opacity`, no `scale(0)`, no `box-shadow` animation).
      - `.slot__cell--dim`: `opacity: 0.45; transition: opacity 200ms ease;`.
    - When spinning (`isSpinning && !reducedMotion && reelStrips`): render `.slot__reel-strip` with column-specific class `.slot__reel-strip--col-${colIndex}` (keyed by `${colIndex}-${spinId}`) containing all `N` `.slot__cell-slot` items (`N = 12, 15, 18` for cols `0, 1, 2`) and `style={{ animationDuration: `${reelDurationsMs[colIndex]}ms` }}`. Drive the downward scroll with 3 named CSS `@keyframes` rules in `src/index.css` (exact offsets with zero start/end jump, no inherited CSS variables):
      - `@keyframes slot-reel-spin-0 { from { transform: translateY(-75%); } to { transform: translateY(0); } }` (`N = 12`)
      - `@keyframes slot-reel-spin-1 { from { transform: translateY(-80%); } to { transform: translateY(0); } }` (`N = 15`)
      - `@keyframes slot-reel-spin-2 { from { transform: translateY(calc(-15 / 18 * 100%)); } to { transform: translateY(0); } }` (`N = 18`)
      - `.slot__reel-strip` sets `animation-timing-function: cubic-bezier(0.23, 1, 0.32, 1); animation-fill-mode: both;` so `t = 0` holds `prevCol` without flashing `nextCol` and reels 0/1 hold `translateY(0)` until the 960ms settle timer completes. Filler cells carry `aria-hidden="true"`.
    - Under `prefers-reduced-motion: reduce`: no vertical strip movement; `.slot__grid[aria-busy='true'] .slot__cell` applies a gentle `opacity: 0.55` transition (`150ms ease`) that returns to `opacity: 1` on settle; `.slot__cell--win` replaces `slot-win-pop` with `animation: none; transition: opacity 150ms ease;`.
  - Winning payline SVG overlay (rendered when `!isSpinning && activeWins.length > 0`):
    - `<svg className="slot__paylines" viewBox="0 0 300 300" preserveAspectRatio="none" aria-hidden="true">` positioned `absolute; inset: 0.5rem; pointer-events: none;`.
    - Renders one `<line>` per `win` in `activeWins` using `PAYLINE_SVG_COORDS[win.paylineId]`, styled with `stroke: var(--accent)`, `stroke-width: 6`, `stroke-linecap: round`, `data-payline={win.paylineId}`. Fades in over `200ms cubic-bezier(0.23, 1, 0.32, 1)` (`opacity` only; no `box-shadow` or layout animation).
- Status live region (`.slot__status`, `role="status"`, reserved `min-height: 3.25rem` to accommodate up to 2 wrapped lines at `320px` without shifting controls below):
  - While `isSpinning`: `Spinning…`
  - Before first spin (`lastResult === null`): `Select a bet and press Spin.`
  - After winning spin: `<span className="visually-hidden">Spin {spinCount}: </span>Won {formatBalance(lastResult.totalPayout, currency)} on {lastResult.wins.length} {lastResult.wins.length === 1 ? 'payline' : 'paylines'}!<span className="visually-hidden"> Winning paylines: {paylineNames}.</span>` where `paylineNames` joins `PAYLINES` labels for each winning `paylineId` (e.g. `Top row, Diagonal ↘`). Keeping the visible line concise prevents 3–4 line wrapping on 320px viewports while announcing every winning payline name to screen readers.
  - After losing spin: `<span className="visually-hidden">Spin {spinCount}: </span>No win. Try again.`

**4. Paytable modal (`src/games/slot-machine/PaytableDialog.tsx`)**
- New component `PaytableDialog({ ref, bet, currency }: { ref: RefObject<HTMLDialogElement | null>; bet: number; currency: Currency })`.
- Native `<dialog ref={ref} aria-labelledby="paytable-title" className="paytable">` with backdrop click-to-close (`event.target === event.currentTarget`) and `<form method="dialog">` close button (`aria-label="Close paytable"`, `.icon-button`, 44×44px).
- Header row in `SlotMachine.tsx`: flex row aligning `<h1>Slot Machine</h1>` and `<button type="button" className="slot__paytable-trigger" aria-haspopup="dialog" onClick={() => paytableRef.current?.showModal()}>Paytable</button>` (44px min-height) beneath `<Link to="/">Back to Lobby</Link>`.
- Content inside `.paytable__panel`:
  1. **Symbol multipliers section** (`aria-labelledby="paytable-symbols-title"`):
     - Semantic `<table className="paytable__table">` with `<thead>` (`Symbol`, `3× Match`, `At bet {bet}`) and `<tbody>` listing all 7 `SYMBOLS` in descending multiplier order (`Seven` `100×` down to `Cherry` `3×`).
     - Each row shows glyph (`aria-hidden="true"`) + label, `{symbol.multiplier}×` (`tabular-nums`), and `formatBalance(bet * symbol.multiplier, currency)` (`tabular-nums`).
  2. **Paylines section** (`aria-labelledby="paytable-lines-title"`):
     - Rule text: `Match 3 identical symbols along any of the 5 paylines to win Bet × Multiplier. Multiple winning paylines add together.`
     - `<ul className="paytable__lines">` rendering all 5 entries from `PAYLINES`. Each `<li>` displays a miniature 3×3 grid (`aria-hidden="true"`) highlighting the 3 `[row, col]` coordinates in `--accent` alongside the payline's `label` (`Top row`, `Middle row`, `Bottom row`, `Diagonal ↘`, `Diagonal ↗`).
- Entry animation matches `.settings`: `200ms cubic-bezier(0.23, 1, 0.32, 1)` with `@starting-style` `opacity: 0; transform: scale(0.95);`, `transform-origin: center`, and `prefers-reduced-motion: reduce` opacity-only fallback.

**5. Insufficient-funds prompt (`SlotMachine.tsx`, `src/index.css`)**
- Compute `const insufficientBalance = balance < bet;` and `const showInsufficientFunds = !isSpinning && insufficientBalance;`.
- Always mount `<div className="slot__hint">` (`display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0.5rem;`, reserved `min-height: 4.5rem` below `24rem` viewport width and `min-height: 2.75rem` at `>= 24rem`) so toggling the prompt never shifts the bet selector or `Spin` button below it even when the message and button wrap to two rows at `320px` (`fix-layout-shift`).
- Place `role="status"` on the message element only (never on the wrapper containing the button, so screen readers do not flatten the interactive button into a live-region announcement):
  - Always mount `<span role="status" className="slot__hint-text">{showInsufficientFunds ? 'Not enough balance for this bet.' : ''}</span>`.
  - When `showInsufficientFunds` is `true`, render the sibling `<button type="button" className="slot__add-funds" aria-haspopup="dialog" onClick={() => openSettings?.()}>Add money</button>` (min-height `44px`, readable `--accent` border/text on `--surface`, `:active` `scale(0.97)` with reduced-motion override, hover gated behind `@media (hover: hover) and (pointer: fine)`).

**6. CSS & Animation Performance Rules (`src/index.css`)**
- Only animate `transform` and `opacity` (never `width`, `height`, `margin`, `padding`, `top`, `left`, or `box-shadow`).
- Never use `transition: all`; always list exact properties (`transform`, `opacity`, `border-color`).
- Never use `scale(0)` entrances; use `scale(0.95)` + `opacity: 0`.
- Gate all `:hover` styles behind `@media (hover: hover) and (pointer: fine)`.
- Include `@media (prefers-reduced-motion: reduce)` overrides for `.slot__reel-strip`, `.slot__cell--win`, `.slot__paylines`, `.paytable`, `.slot__paytable-trigger`, and `.slot__add-funds`.
- Keep no horizontal scroll down to `320px` viewport width for both the Slot Machine cabinet and the Paytable dialog (`width: min(28rem, calc(100vw - 2rem))`, `max-height: calc(100dvh - 2rem); overflow-y: auto`).

## Testing Decisions

- **Validation platforms:** web
- **Unit / Integration Tests:** `npm test`, `npm run format:check`, `npm run lint`, `npm run build`.
  - `src/games/slot-machine/reelAnimation.test.ts` (new):
    - `buildReelStrip` starts with `nextCol` (indices `0..2`), ends with `prevCol` (last 3 entries), and has exact length `fillerCount + 6` with valid `SymbolId`s.
    - `getWinningCellKeys` returns exact cell coordinate keys for single-line and multi-line wins, and an empty set for no wins.
    - `PAYLINE_SVG_COORDS` has an entry for every `PAYLINES` ID in `math.ts`.
  - `src/games/slot-machine/SlotMachine.test.tsx` (update & expand):
    - Manual `Spin` with fake timers: immediately deducts bet, disables `Spin` button (label `"Spinning…"`), disables bet radios, does NOT credit payout yet, and does NOT show win highlights yet; after advancing timers by `max(REEL_DURATIONS_MS)`, credits exact payout, updates status with winning payline names, marks winning cells with `data-winning="true"`, renders matching SVG `<line data-payline="...">` elements, and re-enables `Spin` and bet radios.
    - Unmounting `SlotMachine` mid-spin on a winning spin immediately credits the pending payout to `useWallet` without double-crediting.
    - Reduced-motion (`matchMedia('(prefers-reduced-motion: reduce)')` returning `matches: true`): settles after `REDUCED_MOTION_SPIN_MS` (`150ms`) without rendering multi-symbol reel strips.
    - Paytable modal: clicking `Paytable` opens the `<dialog>` (`role="dialog"`, `name="Paytable"`), displays all 7 symbols with multipliers (`100×` down to `3×`) and current-bet payouts, lists all 5 payline labels, and closes via the `Close paytable` button.
    - Insufficient-funds flow: when `balance < bet` (and not spinning), `Spin` is disabled, prompt displays `Not enough balance for this bet.` and `Add money` button; clicking `Add money` opens the Settings dialog (verified both via `onOpenSettings` spy and via full `<RouterProvider>` integration test where adding `+500` in Settings immediately re-enables `Spin` and clears the prompt).
    - Mid-spin zero-balance edge case: starting a spin with `balance === bet` (`10`) drops balance to `0` while spinning, and does NOT flash the insufficient-funds prompt until after the spin settles (if it settled as a loss).
- **Local Deployment Check:** run `npm ci && npm run build && npm run preview`. Assert `http://localhost:4173/games/slot-machine` returns 200 and renders the Slot Machine inside `AppShell`.
- **Web / HTTP Gateway Verification (`playwright-cli`):** run against `http://localhost:4173/games/slot-machine` with cleared `localStorage`:
  1. **Reel animation & Spin lock:** Click `Spin`. Assert button immediately becomes disabled (`Spinning…`) and TopBar Balance drops by `10`; wait ~1.1s for reels to settle, assert `Spin` re-enables and status updates. Capture screenshots during/after spin at 1280px and 375px.
  2. **Win highlights (deterministic):** Inject an init script overriding `crypto.getRandomValues` to return a pre-verified winning `Uint32` seed (where `spin(10, createRng(seed)).wins.length > 0`), reload `/games/slot-machine`, click `Spin`, wait for settle (~1.1s), and assert winning cells carry `data-winning="true"` with gold border, non-winning cells dim, SVG `<line data-payline="...">` overlay renders cleanly, TopBar Balance credits the exact payout, and zero layout shift occurs.
  3. **Paytable modal:** Click `Paytable`. Assert dialog opens showing all 7 symbols (`Seven` `100×` through `Cherry` `3×`) and all 5 paylines (`Top row`, `Middle row`, `Bottom row`, `Diagonal ↘`, `Diagonal ↗`). Screenshot at 1280px and 320px (assert no horizontal overflow). Press Escape to close and verify focus returns to `Paytable` button.
  4. **Insufficient-funds → Settings flow:** Open Settings, click `Reset wallet` or lower balance via spins (or set `localStorage['lejuhas-wallet']` to `{"state":{"balance":5,"currency":"PLN"},"version":1}` and reload `/games/slot-machine`). With bet `10` selected, assert `Spin` is disabled and `Not enough balance for this bet.` + `Add money` button are visible. Click `Add money`; assert Settings dialog opens directly. Click `+500`, close Settings, assert Balance updates to `505,00 zł`, `Spin` re-enables, and insufficient-funds prompt clears.
  5. **Reduced motion:** Emulate `prefers-reduced-motion: reduce`, click `Spin`, and verify quick settle (~150ms) with no reel translation jank.
- **Mobile App Flow Verification (`maestro`):** n/a (not selected)
- **Hyper-V Lab Verification (`hyperv-lab`):** n/a (not selected)
- **Manual Verification:** Visually inspect reel settle feel (smoothness, non-uniform stagger, zero start/end jump) and verify zero layout shift when toggling between affordable and unaffordable bets or opening/closing Paytable.

## Out of Scope

- Sound effects, auto-spin, turbo/quick-stop toggle, bonus rounds, free spins, or spin history (#1 Out of Scope).
- PixiJS or Canvas-based 2D/3D reel rendering (ADR 0001 defers PixiJS to a future ADR if CSS visuals are outgrown).
- Additional games beyond Slot Machine.
- Changes to slot RNG, symbol weights, multipliers, or payline math in `src/games/slot-machine/math.ts`.
- `PRODUCT.md` or `DESIGN.md` creation (`impeccable init`).

## Further Notes

- Decided: Reel animation driver -> pure CSS `@keyframes` `translateY` on 3 vertical reel strips (follows ADR 0001 plain CSS + zero new dependencies, runs off the main thread on the GPU compositor per `animation-performance`, avoids React per-frame state updates).
- Decided: Reel settle choreography -> staggered non-uniform durations `[550, 780, 960]` ms with `cubic-bezier(0.23, 1, 0.32, 1)` ease-out (follows `choreograph` non-uniform shrinking gaps 230ms → 180ms and keeps total spin under 1s so repeat manual spins stay snappy).
- Decided: Reduced-motion spin behavior -> `150ms` opacity crossfade with no vertical strip movement (follows `animate`/`choreograph` reduced-motion rule: gentler and collapsed, not jarring instant teleportation, while keeping Spin lock and payout timing clean).
- Decided: Mid-spin unmount payout safety -> credit `pendingPayoutRef` in unmount cleanup if user navigates away before settle timer fires (prevents losing a won payout after `withdraw(bet)` already deducted the bet).
- Decided: Paytable presentation -> native `<dialog>` modal (`PaytableDialog.tsx`) triggered from Slot Machine header (matches `SettingsDialog.tsx` conventions, gives native Escape/focus-trap/focus-restoration, and avoids vertical layout shift on 320px/375px mobile screens).
- Decided: Paytable symbol order and payout column -> descending multiplier (`Seven 100×` → `Cherry 3×`) with a live `At bet <bet>` payout column alongside the base multiplier (standard casino paytable scannability while staying 100% derived from `SYMBOLS` in `math.ts`).
- Decided: Shell-to-game Settings opener -> lift `SettingsDialog` ref to `AppShell` and pass `openSettings` via React Router `<Outlet context>` with an optional `onOpenSettings` prop override on `SlotMachine` (idiomatic React Router v8 pattern, zero new state stores, and keeps `SlotMachine` unit-testable in isolation without `AppShell`).
- Decided: Mid-spin insufficient-funds suppression -> show insufficient-funds prompt only when `!isSpinning && balance < bet` (prevents prematurely warning the player during a spin that started with `balance === bet` before the outcome settles).
- Spec review round 1: all 5 findings were accepted and fixed (locked `.slot__reel` `aspect-ratio: 1 / 3` viewport with zero-gap `.slot__cell-slot` padding and 3 named `@keyframes` + easing/fill-mode; synchronous `settleTimerRef` spin lock + single `rng` reuse; `role="status"` scoped to `.slot__hint-text` with sibling button; deterministic `crypto.getRandomValues` init-script seed for Playwright win-highlight verification; explicit `.slot__cell--win`/`.slot__cell--dim`/`.slot__bets label:has(:disabled)` styles and 320px-safe `.slot__status`/`.slot__hint` height reservations); none were rejected.
