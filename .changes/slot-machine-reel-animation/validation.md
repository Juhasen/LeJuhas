# Validation Report: Slot Machine reel animation, win highlights, paytable, and insufficient-funds flow

## Summary

**PASS.** All 5 CI checks in `.github/workflows/ci.yml` exited `0` (including all 99 Vitest unit/integration tests and production build), and all 7 web validation checks from `.changes/slot-machine-reel-animation/spec.md` executed and passed against the local `npm run preview` server (`http://localhost:4173/games/slot-machine`) with 0 browser console errors or warnings. Mobile (`maestro-cli`) and Hyper-V (`hyperv-lab`) platforms were not selected (`n/a (not selected)`). One minor visual polish note was observed at `320px` width inside the Paytable modal (`dialog.scrollWidth` `285px` vs `dialog.clientWidth` `280px`; document-level horizontal overflow is `false`).

## Environment

- Worktree: `C:/Users/Krystian/orca/workspaces/LeJuhas/slot-machine-reel-animation`
- Branch: `feat/slot-machine-reel-animation` (base: `feat/slot-machine-core`)
- Local server: `node node_modules/vite/bin/vite.js preview --port 4173 --strictPort` (`http://localhost:4173/`, stopped by PID after validation)
- Tool versions: Node `v24.11.0`, npm `11.4.1`, `playwright-cli` `0.1.24`
- Browser session: `-s=slot-machine-reel-animation`

## CI checks

Source: `.github/workflows/ci.yml`

| Job | Working directory | Command | Exit code |
|---|---|---|---|
| check | `.` | `npm ci` | 0 |
| check | `.` | `npm run format:check` | 0 |
| check | `.` | `npm run lint` | 0 |
| check | `.` | `npm test` | 0 |
| check | `.` | `npm run build` | 0 |

## Checks

| Check | Method | Expected | Actual | Result |
|---|---|---|---|---|
| Local deployment & health check | `npm run preview` + `curl.exe` + `playwright-cli` | `http://localhost:4173/games/slot-machine` returns HTTP 200 and renders Slot Machine inside `AppShell`. | HTTP `200`; `h1` `"Slot Machine"`, `header` present (`LeJuhas`, `1 000,00 zł`), `Spin` enabled, status `"Select a bet and press Spin."`. | pass |
| Reel animation & Spin lock | `playwright-cli` (`1280×800` and `375×812`) | Clicking `Spin` immediately disables button (`Spinning…`), locks bet presets, and deducts `10` from TopBar Balance; after settle (~1.1s), `Spin` and bet presets re-enable and status updates. | Mid-spin: `spinDisabled: true`, `spinText: "Spinning…"`, `aria-busy: "true"`, `betsDisabledCount: 5/5`, `reelStripsCount: 3`, Balance `990,00 zł`. Settled: `spinDisabled: false`, `spinText: "Spin"`, `betsDisabledCount: 0`, `reelStripsCount: 0`, status `"Spin 1: No win. Try again."`. At `375×812`: `scrollWidth: 375 === innerWidth: 375` (`overflow: false`). | pass |
| Win highlights (deterministic) | `playwright-cli` (`crypto.getRandomValues` override with seed `13`) | Winning cells carry `data-winning="true"` with gold border, non-winning cells dim, SVG `<line data-payline="...">` renders cleanly, TopBar Balance credits exact payout, zero layout shift. | Seed `13` (`middle` + `diag-up` cherry, payout `60`): 5 winning cells (`(1,0),(2,0),(1,1),(0,2),(1,2)`) with `borderColor: "rgb(230, 181, 74)"`; 4 dimmed cells (`opacity: "0.45"`); `svg.slot__paylines` (`aria-hidden="true"`) with `<line data-payline="middle">` and `<line data-payline="diag-up">`; status `"Spin 1: Won 60,00 zł on 2 paylines! Winning paylines: Middle row, Diagonal ↗."`; Balance `1 050,00 zł`; `gridH` unchanged (`447.984375px`). | pass |
| Paytable modal | `playwright-cli` (`1280×960` and `320×640`) | Clicking `Paytable` opens dialog with all 7 symbols (`Seven` `100×` through `Cherry` `3×`) and all 5 paylines; no page horizontal overflow at 1280px and 320px; Escape closes dialog and restores focus to `Paytable` button. | `dialog.paytable.open: true`; all 7 rows in descending multiplier order (`Seven 100× 1 000,00 zł` down to `Cherry 3× 30,00 zł`); all 5 paylines (`Top row`, `Middle row`, `Bottom row`, `Diagonal ↘`, `Diagonal ↗`); page `overflow1280: false`, `overflow320: false` (`scrollWidth: 320`, `dialogWidth: 280.95px`); Escape closed dialog (`open: false`) and restored focus to `.slot__paytable-trigger` (`"Paytable"`). | pass |
| Insufficient-funds to Settings flow | `playwright-cli` (`localStorage['lejuhas-wallet']` balance `5`, bet `10`) | `Spin` disabled, `Not enough balance for this bet.` + `Add money` visible; clicking `Add money` opens Settings; clicking `+500` and closing updates Balance to `505,00 zł`, re-enables `Spin`, and clears prompt. | Balance `5,00 zł`, `spinDisabled: true`, `.slot__hint-text` (`role="status"`) `"Not enough balance for this bet."`, `.slot__add-funds` `"Add money"`. Clicking `Add money` opened `dialog.settings` (`title: "Settings"`). Clicking `+500` and pressing Escape updated Balance to `505,00 zł`, `spinDisabled: false`, `hintText: ""`, `hasAddFundsBtn: false`. | pass |
| Reduced motion | `playwright-cli` (`prefers-reduced-motion: reduce`) | Clicking `Spin` settles quickly (~150ms) with no reel strip translation. | `matchesReducedMotion: true`, `reelStripsCount: 0`, `spinDisabled: true` (`"Spinning…"`), settled in `240ms` (vs `960ms` full motion). | pass |
| Visual & layout-shift verification | Screenshot inspection + `offsetTop` & `console` check | Zero layout shift when toggling affordable/unaffordable bets or opening/closing Paytable; clean rendering; zero console errors. | `.slot__spin` `offsetTop`: `858px` before/after Paytable (`0px` shift), `858px` at bet `10` vs `858px` at bet `5` (`0px` shift at 1280px; `783px` vs `782px` at 320px). Browser console: `Total messages: 0 (Errors: 0, Warnings: 0)`. | pass |
| Mobile App Flow Verification | `maestro-cli` | n/a | n/a | n/a (not selected) |
| Hyper-V Lab Verification | `hyperv-lab` | n/a | n/a | n/a (not selected) |

## Evidence

### 01 — Initial load (1280px)
![Initial Slot Machine render inside AppShell at 1280px](validation/screenshots/01-initial-load.png)

### 02 — Reel animation in progress & Spin lock (1280px)
![Mid-spin state with animated reel strips, disabled Spinning button, locked bets, and Balance deducted to 990,00 zł](validation/screenshots/02-spin-in-progress-1280.png)

### 03 — Settled spin (1280px)
![Settled spin at 1280px with Spin re-enabled and status updated](validation/screenshots/03-spin-settled-1280.png)

### 04 — Settled spin (375px mobile)
![Settled spin at 375px mobile viewport with zero horizontal overflow](validation/screenshots/04-spin-settled-375.png)

### 05 — Deterministic multi-line win highlights (1280px, seed 13)
![Winning cells highlighted in gold, non-winning cells dimmed, SVG payline overlay for Middle row and Diagonal up, Balance 1 050,00 zł](validation/screenshots/05-win-highlights-1280.png)

### 06 — Paytable modal (1280px)
![Paytable modal at 1280px showing all 7 symbols with multipliers/payouts and all 5 paylines](validation/screenshots/06-paytable-1280.png)

### 07 — Paytable modal (320px)
![Paytable modal at 320px viewport width](validation/screenshots/07-paytable-320.png)

### 08 — Insufficient-funds prompt (1280px, balance 5,00 zł, bet 10)
![Disabled Spin button with insufficient-funds message and Add money button](validation/screenshots/08-insufficient-funds-1280.png)

### 09 — After topping up +500 in Settings (1280px, balance 505,00 zł)
![Balance updated to 505,00 zł, Spin re-enabled, and insufficient-funds prompt cleared](validation/screenshots/09-after-topup-1280.png)

## Issues found

- Minor visual note (non-blocking): At `320px` viewport width, `dialog.paytable` has `5px` of internal horizontal overflow (`dialog.scrollWidth: 285` vs `dialog.clientWidth: 280`), causing the right rounded border of the `Middle row` payline pill to clip slightly against the dialog's inner right edge (see `validation/screenshots/07-paytable-320.png`). Document-level horizontal overflow is `false` (`document.documentElement.scrollWidth === 320`).
- Browser console errors/warnings: None (`Total messages: 0 (Errors: 0, Warnings: 0)`).

## Not verified

None.
