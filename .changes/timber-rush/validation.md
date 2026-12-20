# Validation Report: Timber Rush (5×3 video slot with wilds, scatters and free spins)

## Summary

**Result: fail.** All `web` Playwright runtime checks, local preview HTTP checks, `npm ci`, `npm run format:check`, `npm run lint`, and `npm run build` passed. Overall validation is `fail` because `npm test` exited with code `1` twice in full-suite runs due to a 1000 ms `findByRole` timeout waiting for the lazy-loaded `SlotMachine` route in `src/games/slot-machine/SlotMachine.test.tsx` (139/140 passed; isolated re-run passed 11/11). No Timber Rush tests or runtime checks failed.

## Environment

- Worktree: `C:/Users/Krystian/orca/workspaces/LeJuhas/timber-rush`
- Branch: `feat/timber-rush` (base `main`)
- Local server command: `npm run preview -- --port 4173 --strictPort` (`http://localhost:4173/`)
- Browser session: `playwright-cli -s=timber-rush`
- Tool versions: Node `v24.11.0`, npm `11.4.1`, `playwright-cli` `0.1.24`

## CI checks

Source: `.github/workflows/ci.yml`. These commands ran locally; CI logs their output, so no files are saved for them.

| Job | Working directory | Command | Exit code |
|---|---|---|---|
| check | `.` | `npm ci` | 0 |
| check | `.` | `npm run format:check` | 0 |
| check | `.` | `npm run lint` | 0 |
| check | `.` | `npm test` | 1 |
| check | `.` | `npm run build` | 0 |

## Checks

| Check | Method | Expected | Actual | Result |
|---|---|---|---|---|
| Local preview server & HTTP 200 | `npm run preview` + `curl.exe` | `/` and `/games/timber-rush` return HTTP 200 | `GET / -> 200`, `GET /games/timber-rush -> 200` | pass |
| Lobby & lazy route (1280px, 375px, 320px) | `playwright-cli` | Timber Rush card visible in Lobby, clicking opens `/games/timber-rush` with 5×3 grid inside `AppShell`, zero horizontal overflow at 1280/375/320px | Lobby card visible; `/games/timber-rush` rendered 15 cells inside `AppShell`; `scrollWidth === clientWidth` at `1280`, `375`, and `320` | pass |
| Spin, Wilds & Win Highlights | `playwright-cli` | Deterministic seeded spin deducts bet, disables Spin during spin, settles with Wild substitution winning cells highlighted, SVG `<polyline>` overlay rendered, and Balance credited accurately | Seed `14` deducted bet (`990`), disabled button (`Spinning…`), settled with balance `1000`, status `Spin 1: Won 10,00 zł on 1 payline! Winning paylines: Lower arch.`, 3 winning cells highlighted, 1 SVG `<polyline points="50,150 150,250 250,250">` | pass |
| Free Spins trigger, multiplier & reload safety | `playwright-cli` | Deterministic seed triggers 3 Scatters, enters Free Spins HUD (`8 left`, `×1`), Free Spin does not decrease Balance, reload preserves remaining spins/multiplier/win, finishing opens summary dialog and credits Wallet once | Seed `178` triggered 8 Free Spins (balance `1070`, HUD `8 left`, `×1`, `0,00 zł`); 1 Free Spin kept balance `1070` (`7 left`, `×1`); reload preserved `7 left`, `×1`, `0,00 zł` and `localStorage` state; finishing 7 remaining spins opened `Free Spins Complete` (`Spins played 8`, `Final multiplier ×3`, `Total win 0,00 zł`), cleared `lejuhas-timber-rush-feature`, and `Continue` restored focus to `Spin` | pass |
| Paytable dialog (1280px, 320px) | `playwright-cli` | Opens with symbol payouts, Free Spins rules, and 10 Payline diagrams, no horizontal overflow at 1280px/320px, Escape closes and returns focus to Paytable | `hasFreeSpins: true`, `missingLabels: []` (all 10 labels present); 1280px `docSW=docCW=1280, dlgSW=dlgCW=510`; 320px `docSW=docCW=320, dlgSW=dlgCW=280`; `Escape` closed dialog (`dlgOpen: 0`) and restored focus to `Paytable` | pass |
| Insufficient funds & keyboard/reduced-motion | `playwright-cli` | Wallet balance `5` disables Spin in base game and `Add money` opens Settings; Tab focus rings visible; `prefers-reduced-motion: reduce` settles quickly | Balance `5` disabled `Spin`, displayed `Not enough balance for this bet.`, and `Add money` opened `Settings` dialog; Tab focused button with `outlineStyle: "solid"`, `outlineWidth: "2px"`; `prefers-reduced-motion: reduce` settled in `182ms` | pass |
| Mobile App Flow Verification (`maestro`) | n/a | Not selected | n/a | n/a (not selected) |
| Hyper-V Lab Verification (`hyperv-lab`) | n/a | Not selected | n/a | n/a (not selected) |

## Evidence

- HTTP preview check: [01-preview-http.txt](validation/logs/01-preview-http.txt)
- Lobby (1280px): ![Lobby with Timber Rush card](validation/screenshots/02-lobby-1280.png)
- Timber Rush route (1280px): ![Timber Rush 5x3 grid at 1280px](validation/screenshots/03-timber-rush-1280.png)
- Timber Rush route (375px): ![Timber Rush 5x3 grid at 375px](validation/screenshots/04-timber-rush-375.png)
- Timber Rush route (320px): ![Timber Rush 5x3 grid at 320px](validation/screenshots/05-timber-rush-320.png)
- Wild substitution win (seed 14): ![Wild substitution win with Lower arch polyline overlay](validation/screenshots/06-wild-win-1280.png)
- Free Spins HUD triggered (seed 178): ![Free Spins HUD 8 left x1 after 3 Scatters](validation/screenshots/07-free-spins-hud-1280.png)
- Free Spins after reload mid-Feature: ![Free Spins HUD 7 left x1 preserved after reload](validation/screenshots/08-free-spins-reload-1280.png)
- Free Spins complete summary dialog: ![Free Spins Complete summary dialog](validation/screenshots/09-free-spins-summary-1280.png)
- Paytable dialog (1280px): ![Paytable dialog at 1280px](validation/screenshots/10-paytable-1280.png)
- Paytable dialog (320px): ![Paytable dialog at 320px](validation/screenshots/11-paytable-320.png)
- Insufficient funds opening Settings: ![Settings dialog opened from Add money at balance 5](validation/screenshots/12-insufficient-funds-settings.png)

## Issues found

1. **CI test failure (`npm test` exit code `1`):** In both full-suite runs (`vitest run`), `src/games/slot-machine/SlotMachine.test.tsx > SlotMachine > opens Settings from Add money inside AppShell and re-enables Spin after topping up` failed at line 290 (`await screen.findByRole('button', { name: 'Spin' })`) while `<main>` still showed `Loading game…` (default 1000 ms timeout under parallel test load). Running that file alone passed (`11/11`, 12.24 s). Timber Rush tests (`src/games/timber-rush/*.test.ts(x)`) all passed in every run.
2. **Minor visual note — Payline `<polyline>` overlay:** In `06-wild-win-1280.png` and `07-free-spins-hud-1280.png`, the opaque amber SVG `<polyline>` sits over the center of the winning symbol glyphs (`K`, `WILD`, `J`, `A`), partially covering the lettering while remaining accurate in path geometry.
3. **Minor visual note — Paytable table header alignment:** In `10-paytable-1280.png` and `11-paytable-320.png`, the `3×`, `4×`, `5×` column headers are right-aligned while the multiplier/payout values underneath are left-aligned, creating a slight visual offset.
4. **Console note:** Initial `playwright-cli open` logged 1 console error before reload (uninspected, cleared on reload); final `playwright-cli -s=timber-rush console` after Checks 5–6 reported `Total messages: 0 (Errors: 0, Warnings: 0)`.

## Not verified

- Single non-zero Wallet credit on Free Spins completion with a `totalWin > 0` seed in the browser: the seeded browser run (`178` followed by unseeded `crypto.getRandomValues` Free Spins) happened to end with `Total win 0,00 zł` and multiplier `×3`, so the browser check verified reload preservation, multiplier progression (`×1` to `×3`), storage clearing, and dialog dismissal, while `totalWin > 0` single-credit settlement is covered by unit/integration tests in `src/games/timber-rush/TimberRush.test.tsx`.
