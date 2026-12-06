# Game registry, Lobby launcher, and playable Slot Machine core

Issue: #4

## Problem Statement

The Lobby currently renders a hardcoded placeholder ("No games available yet."), and `/games/:slug` always renders `Not found`. There is no game registry, no lazy-loaded game routing, no Wallet actions for deducting bets or crediting payouts, and no playable game. Players cannot launch or play the first in-house Slot Machine.

## Solution

Introduce a modular game registry (`src/games/registry.ts`) where each Game is a self-contained module exposing metadata, a route slug, and a React Router v8 `lazy` route loader. Connect `src/router.tsx` to generate lazy child routes under `AppShell` directly from the registry while keeping unregistered `/games/<unknown>` slugs falling back to `NotFound`. Update `Lobby` to render playable game cards directly from the registry with no placeholder cards.

Extend the Zustand Wallet store (`src/wallet/walletStore.ts`) with validated `withdraw` and `credit` actions so Games modify the Balance only through the Wallet. Implement the first Game under `src/games/slot-machine/`: pure, seedable 3×3 slot math (`math.ts`) with 7 classic symbols, 5 paylines (3 horizontal, 2 diagonal), and integer multipliers, paired with a playable `SlotMachine` view supporting fixed bet presets (`1`, `5`, `10`, `25`, `50`) and instant manual Spin.

## User Stories

1. **As a player**, I want the Lobby to list only real, playable games from the registry so that every card I click opens a working game.
2. **As a player**, I want clicking the Slot Machine card to open `/games/slot-machine` inside the persistent shell so that my Balance and Settings stay accessible while playing.
3. **As a player who visits an unknown game URL** (such as `/games/unknown`), I want to see the `Not found` view with a `Back to Lobby` link so that I can recover cleanly.
4. **As a player**, I want to pick a fixed Bet preset (`1`, `5`, `10`, `25`, `50`) and click Spin on a 3×3 Slot Machine so that my Bet is deducted from the Wallet and any 5-payline wins are credited immediately.
5. **As a keyboard or screen-reader user**, I want Lobby cards, bet presets, reel symbols, and spin outcomes to be keyboard-operable and clearly announced.
6. **As a developer**, I want pure, seedable slot math with deterministic Vitest unit tests so that RNG, grid generation, payline evaluation, and payouts are verifiable and ready for #5's animations and paytable.

## Repo facts

- **Build / test / lint / format:** `npm ci`, `npm run build` (`tsc -b && vite build`), `npm test` (`vitest run`), `npm run lint` (`eslint .`), `npm run format:check` (`prettier --check .`), `npm run format`. CI (`.github/workflows/ci.yml`) runs format check, lint, test, build.
- **Start / redeploy / health check:** `npm run dev` serves `http://localhost:5173/`. `npm run build && npm run preview` serves `http://localhost:4173/`. Frontend-only SPA; no backend or env vars. Node 24 (`.nvmrc`).
- **Compiler & test constraints:** TypeScript `erasableSyntaxOnly: true` (no `enum`, use `as const`), `verbatimModuleSyntax: true`, `allowImportingTsExtensions: true`. ESLint uses `eslint-plugin-react-refresh` (keep non-component exports in `.ts` files). Vitest uses jsdom with `globals: false`; `src/test/setup.ts` resets `useWallet` and clears `localStorage` in `afterEach`.
- **Relevant files and interfaces:**
  - `src/router.tsx`: React Router v8 data-mode `routes: RouteObject[]` under `AppShell` (`/` → `Lobby`, `games/:slug` → `NotFound`, `*` → `NotFound`).
  - `src/views/Lobby.tsx`: currently static placeholder; `src/views/NotFound.tsx`: `Not found` + `Back to Lobby` link.
  - `src/wallet/walletStore.ts`: `useWallet` Zustand store persisted to `localStorage['lejuhas-wallet']` (v1), `DEFAULT_BALANCE = 1000`, `MAX_BALANCE = 1_000_000_000`, actions `deposit`, `setCurrency`, `reset`.
  - `src/lib/formatBalance.ts`: `formatBalance(amount, currency)` (`PLN`/`EUR`/`USD`).
  - `src/index.css`: dark casino tokens (`--bg`, `--surface`, `--border`, `--accent`, `--text`, `--text-muted`, `--danger`), `:focus-visible`, `.icon-button` / `.settings__button` press scale (`160ms cubic-bezier(0.23, 1, 0.32, 1)`), `prefers-reduced-motion`.
- **Decisions already made:**
  - ADR `docs/adr/0001-v1-frontend-stack.md`: React Router v8 data mode with lazy game routes from a registry; Zustand Wallet; plain global CSS with custom properties; Vitest for pure Game math; no new dependencies unless needed.
  - `GLOSSARY.md`: `Lobby`, `Game`, `Wallet`, `Balance` (plain integer), `Spin`, `Bet`, `Payline`. Games read/change Balance only through Wallet.
- **Stack packages:** Web Frontend core: `emil-design-eng`, `impeccable` (no `PRODUCT.md` or `DESIGN.md` exists; `src/index.css` is the incumbent design authority), `accessibility`. No specialized skills loaded.

## Implementation Decisions

**Wallet store extensions: `src/wallet/walletStore.ts`**
- Add two actions to `WalletState`:
  - `export type WithdrawResult = 'ok' | 'invalid' | 'insufficient';`
  - `withdraw(amount: number): WithdrawResult`:
    - Return `'invalid'` unless `Number.isInteger(amount) && amount >= 1`.
    - Return `'insufficient'` if `amount > get().balance`.
    - Otherwise subtract `amount` from `balance` and return `'ok'`.
  - `export type CreditResult = 'ok' | 'invalid';`
  - `credit(amount: number): CreditResult`:
    - Return `'invalid'` unless `Number.isInteger(amount) && amount >= 1`.
    - Otherwise add `amount` to `balance`, clamped at `MAX_BALANCE` (`Math.min(MAX_BALANCE, get().balance + amount)`), and return `'ok'`.
- Rejected calls leave state unchanged. Both actions persist automatically through the existing `persist` middleware.

**Game registry: `src/games/registry.ts` (new)**
- Define the registry contract:
  ```ts
  export interface GameDefinition {
    readonly slug: string;
    readonly name: string;
    readonly description: string;
    readonly lazy: () => Promise<{ Component: ComponentType }>;
  }
  ```
- Export `GAMES: readonly GameDefinition[] = [slotMachineGame]`.
- Each Game lives in its own directory (`src/games/<slug>/`) with a lightweight metadata entry (`src/games/slot-machine/index.ts`) that dynamically imports its route component so Vite code-splits the game into a separate lazy chunk:
  ```ts
  export const slotMachineGame: GameDefinition = {
    slug: 'slot-machine',
    name: 'Slot Machine',
    description: '3×3 classic reels · 5 paylines',
    lazy: async () => {
      const { SlotMachine } = await import('./SlotMachine.tsx');
      return { Component: SlotMachine };
    },
  };
  ```

**Routing: `src/router.tsx`**
- Generate one child route per registered game inside `AppShell`:
  ```ts
  ...GAMES.map((game) => ({
    path: `games/${game.slug}`,
    lazy: game.lazy,
    HydrateFallback: GameLoadingFallback,
  })),
  ```
- Keep `{ path: 'games/:slug', Component: NotFound }` and `{ path: '*', Component: NotFound }` so any unregistered game slug (e.g. `/games/unknown`) continues to render `NotFound` inside `AppShell`.
- `GameLoadingFallback` (in `src/shell/GameLoadingFallback.tsx`, separate from `router.tsx` to satisfy `react-refresh`) renders `<p role="status">Loading game…</p>` during initial lazy hydration without React Router hydration warnings.

**Lobby launcher: `src/views/Lobby.tsx`**
- Import `GAMES` from `../games/registry.ts`.
- Render `<h1>Lobby</h1>` followed by a responsive `<ul className="game-grid">` where each `<li>` contains a `<Link to={`/games/${game.slug}`} className="game-card" aria-labelledby={`game-title-${game.slug}`} aria-describedby={`game-desc-${game.slug}`}>` with `<h2 id={`game-title-${game.slug}`}>{game.name}</h2>`, `<p id={`game-desc-${game.slug}`}>{game.description}</p>`, and a visual `<span aria-hidden="true">Play</span>` cue. This keeps the link's accessible name concise (`"Slot Machine"`) while exposing the description via `aria-describedby`.
- Render zero "Coming soon" placeholders. Keep a `<p>No games available yet.</p>` fallback only if `GAMES.length === 0`.

**Pure slot math: `src/games/slot-machine/math.ts` (new)**
- Constants and types (no `enum`, `as const` only):
  - `GRID_ROWS = 3`, `GRID_COLS = 3`.
  - `BET_PRESETS = [1, 5, 10, 25, 50] as const`, `DEFAULT_BET = 10`.
  - `SYMBOLS` (7 classic symbols, total weight `40`, integer multipliers yielding ~92.1% theoretical RTP across 5 paylines):
    | `id` | `label` | `glyph` | `weight` | `multiplier` |
    | --- | --- | --- | --- | --- |
    | `cherry` | `Cherry` | `🍒` | `10` | `3` |
    | `lemon` | `Lemon` | `🍋` | `9` | `4` |
    | `grape` | `Grape` | `🍇` | `7` | `6` |
    | `bell` | `Bell` | `🔔` | `5` | `10` |
    | `bar` | `Bar` | `BAR` | `4` | `15` |
    | `diamond` | `Diamond` | `💎` | `3` | `30` |
    | `seven` | `Seven` | `7` | `2` | `100` |
  - Export `SYMBOL_MAP: Record<SymbolId, SlotSymbol>` for O(1) lookup by ID.
  - `PAYLINES: readonly PaylineDefinition[]` (5 paylines, coordinates as `[row, col]`):
    - `top` (`Top row`): `[[0, 0], [0, 1], [0, 2]]`
    - `middle` (`Middle row`): `[[1, 0], [1, 1], [1, 2]]`
    - `bottom` (`Bottom row`): `[[2, 0], [2, 1], [2, 2]]`
    - `diag-down` (`Diagonal ↘`): `[[0, 0], [1, 1], [2, 2]]`
    - `diag-up` (`Diagonal ↗`): `[[2, 0], [1, 1], [0, 2]]`
  - `type Grid = readonly [readonly [SymbolId, SymbolId, SymbolId], readonly [SymbolId, SymbolId, SymbolId], readonly [SymbolId, SymbolId, SymbolId]]`.
  - `interface PaylineWin { readonly paylineId: string; readonly symbol: SymbolId; readonly multiplier: number; readonly payout: number; readonly positions: PaylineDefinition['positions']; }`
  - `interface SpinResult { readonly grid: Grid; readonly bet: number; readonly wins: readonly PaylineWin[]; readonly totalPayout: number; }`
- Pure functions:
  - `createRng(seed: number): () => number`: Mulberry32 PRNG returning floats in `[0, 1)`, deterministic for any integer seed.
  - `pickSymbol(rng: () => number): SymbolId`: weighted pick across `SYMBOLS`; clamps out-of-range inputs (`<= 0` → first symbol, `>= 1` → last symbol).
  - `generateGrid(rng: () => number): Grid`: fills 3 rows × 3 cols in row-major order using `pickSymbol(rng)`.
  - `evaluatePaylines(grid: Grid, bet: number): PaylineWin[]`: throws `RangeError` unless `Number.isInteger(bet) && bet >= 1`; evaluates all 5 paylines; a payline wins when all 3 positions match the same `SymbolId`, paying `bet * SYMBOL_MAP[symbol].multiplier`.
  - `calculateTotalPayout(wins: readonly PaylineWin[]): number`: sums `win.payout`.
  - `spin(bet: number, rng: () => number): SpinResult`: validates `bet`, calls `generateGrid`, `evaluatePaylines`, and `calculateTotalPayout`, and returns `{ grid, bet, wins, totalPayout }`.
  - `createRandomSeed(): number`: reads one `Uint32` from `crypto.getRandomValues(new Uint32Array(1))[0]`.

**Slot Machine UI: `src/games/slot-machine/SlotMachine.tsx` (new)**
- Accept optional prop `createSpinRng?: () => () => number` (defaults to `() => createRng(createRandomSeed())`) so component tests can inject deterministic RNGs without mocking globals.
- Initial state: `bet = DEFAULT_BET` (`10`), `grid = INITIAL_GRID` (a deterministic 3×3 grid via `generateGrid(createRng(1))` so reels are populated on first render), `lastResult: SpinResult | null = null`, `spinCount = 0`.
- Read `balance`, `currency`, `withdraw`, `credit` from `useWallet`.
- Layout (centered cabinet `max-width: 28rem`, single column, no horizontal scroll down to 320px):
  - Header row: `<Link to="/">Back to Lobby</Link>` and `<h1>Slot Machine</h1>`.
  - 3×3 reel grid: `<div className="slot__grid" role="group" aria-label="Slot machine reels">` with 9 cells (`data-row`, `data-col`, `data-symbol`), each rendering `<span aria-hidden="true">{symbol.glyph}</span>` and `<span className="visually-hidden">{symbol.label}</span>` (no `aria-label` on generic `<div>` cells) so assistive tech reads `"Seven"`, `"Cherry"`, etc.
  - Outcome status line: always render `<p role="status" className="slot__status">` with reserved `min-height: 1.5em`:
    - When `lastResult === null`: `Select a bet and press Spin.`
    - When `lastResult` has `totalPayout > 0`: `<span className="visually-hidden">Spin {spinCount}: </span>Won ${formatBalance(lastResult.totalPayout, currency)} on ${lastResult.wins.length} ${lastResult.wins.length === 1 ? 'payline' : 'paylines'}!`
    - When `lastResult` has `totalPayout === 0`: `<span className="visually-hidden">Spin {spinCount}: </span>No win. Try again.`
    - Including the incrementing `spinCount` ensures consecutive identical outcomes (e.g. back-to-back losses) mutate the live region's text and are announced by screen readers.
  - Insufficient-balance hint: always render `<p role="status" className="slot__hint">` with reserved `min-height: 1.5em` directly below `slot__status`. Render `Not enough balance for this bet.` when `balance < bet`, and empty text otherwise. Keeping it permanently mounted prevents layout shift and notifies screen readers when switching to an unaffordable bet without overwriting the latest spin outcome.
  - Bet selector: `<fieldset className="slot__bets"><legend>Bet</legend>` with 5 native `<input type="radio" name="bet">` options for `BET_PRESETS` (`1`, `5`, `10`, `25`, `50`), styled as a segmented control matching `SettingsDialog` (44px min height, `tabular-nums`, `:has(:checked)` accent fill, `:has(:focus-visible)` focus ring).
  - Primary Spin button: `<button type="button" className="slot__spin" disabled={balance < bet} onClick={handleSpin}>Spin</button>` (min-height `48px`, accent background with `--bg` text when enabled; muted surface/border with readable `--text-muted` text ≥ 4.5:1 contrast and `cursor: not-allowed` when `:disabled`).
- `handleSpin`:
  1. Call `withdraw(bet)`. If it does not return `'ok'`, return early.
  2. Run `const result = spin(bet, createSpinRng())`.
  3. If `result.totalPayout > 0`, call `credit(result.totalPayout)`.
  4. Set `grid` to `result.grid`, `lastResult` to `result`, and increment `spinCount` (`c => c + 1`).

**Styling: `src/index.css` (append, plain CSS, existing tokens only)**
- Add `.visually-hidden` utility class for accessible symbol labels.
- Add `.game-grid` and `.game-card` styles for Lobby: responsive CSS grid (`grid-template-columns: repeat(auto-fill, minmax(min(16rem, 100%), 1fr))`), `--surface` background, `1px solid var(--border)`, `12px` radius, `padding: 1.25rem`, `:active { transform: scale(0.97); }` with `160ms cubic-bezier(0.23, 1, 0.32, 1)`, hover border `--accent` gated behind `@media (hover: hover) and (pointer: fine)`.
- Add `.slot`, `.slot__grid`, `.slot__cell`, `.slot__bets`, `.slot__spin`, `.slot__status`, `.slot__hint` styles reusing existing tokens, `44px+` touch targets, `tabular-nums`, `min-height: 1.5em` on both `.slot__status` and `.slot__hint`, `.slot__spin:disabled` readable styling (`cursor: not-allowed`), `:not(:disabled)` guards on `.slot__spin:active` (`scale(0.97)`) and `.slot__spin:hover`, and `prefers-reduced-motion: reduce` overrides removing transform press scaling.

## Testing Decisions

- **Validation platforms:** web
- **Unit / Integration Tests:** `npm test`, `npm run format:check`, `npm run lint`, `npm run build`.
  - `src/wallet/walletStore.test.ts`:
    - `withdraw(50)` reduces `1000` → `950` and returns `'ok'`.
    - `withdraw` returns `'insufficient'` when `amount > balance` without changing state; exact-balance `withdraw(1000)` succeeds (`0`).
    - `withdraw` rejects `0`, `-5`, `12.5`, `NaN` with `'invalid'`.
    - `credit(250)` increases `1000` → `1250` and returns `'ok'`.
    - `credit` clamps at `MAX_BALANCE` when `balance + amount > MAX_BALANCE` and returns `'ok'`.
    - `credit` rejects `0`, `-5`, `12.5`, `NaN` with `'invalid'`.
  - `src/games/slot-machine/math.test.ts`:
    - `createRng`: identical seed produces identical sequence; distinct seeds diverge; outputs stay in `[0, 1)`.
    - `pickSymbol`: handles boundary values `0`, `0.999999`, and out-of-range clamping (`-0.1`, `1.5`).
    - `generateGrid`: always returns a 3×3 grid of valid `SymbolId`s and is deterministic for a fixed seed.
    - `evaluatePaylines` & `calculateTotalPayout` & `spin`:
      - Loss grid (no matching payline) → `wins: []`, `totalPayout: 0`.
      - Single-line win for each of the 5 paylines individually (`top`, `middle`, `bottom`, `diag-down`, `diag-up`) with exact multiplier × bet payout.
      - Multi-line wins: 2-line intersection (e.g. middle row + diagonal) and all-same 3×3 grid hitting all 5 paylines (`5 * bet * multiplier`).
      - Payout scaling across bet presets (`1`, `10`, `50`).
      - Edge cases: `bet` of `0`, `-1`, `1.5`, `NaN` throws `RangeError`.
  - `src/router.test.tsx`:
    - `/` renders Lobby with the `Slot Machine` card from `GAMES` and no "Coming soon" text.
    - Clicking `Slot Machine` lazy-loads and renders `/games/slot-machine` inside `AppShell` (keeping TopBar).
    - Direct navigation to `/games/slot-machine` lazy-loads and renders the Slot Machine.
    - `/games/unknown` continues to render `Not found` with `Back to Lobby` link and TopBar.
  - `src/games/slot-machine/SlotMachine.test.tsx`:
    - Renders 3×3 grid (9 cells), bet presets (`1`, `5`, `10`, `25`, `50`), and `Spin` button.
    - Selecting a bet preset (e.g. `25`) and clicking `Spin` with a deterministic losing RNG deducts `25` from Wallet (`975`) and announces `No win. Try again.`.
    - Two consecutive losing spins mutate the `slot__status` live region text (`Spin 1: …` → `Spin 2: …`) so repeat outcomes remain announced.
    - Clicking `Spin` with a deterministic winning RNG deducts bet and credits exact payout to Wallet and announces the win.
    - When `balance < bet`, `Spin` is disabled, `slot__hint` displays `Not enough balance for this bet.`, and Wallet balance cannot go negative.
- **Local Deployment Check:** run `npm ci && npm run build && npm run preview`. Assert `http://localhost:4173/` returns 200 and renders the Lobby with the `Slot Machine` card. Confirm `vite build` emits a separate lazy JS chunk for `SlotMachine`.
- **Web / HTTP Gateway Verification (`playwright-cli`):** run against the preview server started above at `http://localhost:4173/` with cleared `localStorage`:
  1. Open `/`. Assert `Slot Machine` card is visible and no "Coming soon" text is present. Screenshot at 1280px and 375px.
  2. Click the `Slot Machine` card. Assert URL is `/games/slot-machine`, TopBar is visible with `1 000,00 zł`, 3×3 reel grid, bet presets (`1`, `5`, `10`, `25`, `50`), and `Spin` button render. Screenshot at 1280px, 375px, and 320px; assert no horizontal scroll at 375px and 320px.
  3. Select bet `25` and click `Spin`. Assert the status message updates (win or loss), TopBar Balance updates to reflect `-25 + payout`, and reloading `/games/slot-machine` preserves the updated Balance.
  4. Navigate to `/games/unknown`. Assert `Not found` heading and `Back to Lobby` link render with TopBar intact.
  5. Keyboard: on `/`, Tab to the `Slot Machine` card and press Enter to launch; on `/games/slot-machine`, Tab to the bet radio group, use Arrow keys across bet presets verifying visible focus rings, then Tab to `Spin`.
- **Mobile App Flow Verification (`maestro`):** n/a (not selected)
- **Hyper-V Lab Verification (`hyperv-lab`):** n/a (not selected)
- **Manual Verification:** Inspect `vite build` output to confirm `SlotMachine` is split into its own chunk; emulate `prefers-reduced-motion: reduce` and confirm button/card press scale transitions are disabled.

## Out of Scope

- Reel spin animation, disabling Spin during animation, and visual winning-payline highlights (#5).
- Paytable panel/modal displaying symbol multipliers and payline rules (#5).
- Insufficient-funds prompt that opens the Settings modal directly (#5).
- Sound effects, auto-spin, turbo/quick-stop, bonus rounds, free spins, and spin history (#1 Out of Scope).
- Additional games beyond Slot Machine, or fake "Coming soon" cards.
- `PRODUCT.md` or `DESIGN.md` creation (`impeccable init`).

## Further Notes

- Decided: Number of classic symbols -> 7 (`cherry`, `lemon`, `grape`, `bell`, `bar`, `diamond`, `seven`) (Issue allows 6–7; 7 gives a clean tiered payout curve from 3× to 100× with ~92.1% theoretical RTP across 5 paylines).
- Decided: Payout calculation -> integer multipliers on total Bet (`bet * multiplier` per winning payline) (Wallet Balance is whole-number only; integer multipliers guarantee exact integer payouts with zero rounding).
- Decided: Default selected bet preset -> `10` from `[1, 5, 10, 25, 50]` (gives 100 spins on the default `1 000` Balance and lets players step both down and up immediately).
- Decided: Wallet API for gameplay -> separate `withdraw(amount)` and `credit(amount)` actions on `useWallet` (mirrors `GLOSSARY.md` where Bet is deducted at Spin start and wins are credited on settle, so #5 can animate between `withdraw` and `credit` without changing the Wallet interface).
- Decided: Wallet `credit` behavior at `MAX_BALANCE` -> clamp to `MAX_BALANCE` instead of rejecting (prevents silently dropping a player's win while preserving the persisted Balance invariant `0 <= balance <= MAX_BALANCE`).
- Decided: Insufficient funds in #4 -> disable `Spin` and show a static text hint (`Not enough balance for this bet.`) without opening Settings (prevents negative balances now while leaving the Settings-opener prompt cleanly to #5).
- Decided: Seedable PRNG algorithm -> Mulberry32 (`createRng(seed)`) (6-line standard 32-bit PRNG, zero dependencies, deterministic across JS runtimes).
- Decided: Lazy route structure -> React Router v8 `RouteObject.lazy` generated from `GAMES` with a minimal `HydrateFallback` (`GameLoadingFallback`) (native data-mode code splitting per ADR 0001 and avoids React Router hydration warnings).
- Spec review round 1: all 8 findings were accepted and fixed; none were rejected.
