# Validation Report: Crown Cascade (6x5 Cluster-Pays Slot)

## Summary

**Result: pass**

Validation round 2 passed all CI checks from `.github/workflows/ci.yml` (`npm ci`, `npm run format:check`, `npm run lint`, `npm test` with all 10 test files / 126 tests passing, and `npm run build` all exiting `0`) and all selected web UI, responsive (`320×568`, `375×812`, `1280×800`), keyboard dialog, reduced-motion, and visual inspection checks via `playwright-cli`. Both round 1 issues are resolved: plain `npm test` now passes cleanly (commit `5bc1305`), and `.crown-paytable` renders as a solid opaque surface (`rgb(28, 20, 38)`, `opacity: 1`, `background-image: none`) on both desktop and `320px` mobile (commit `82f33c9`).

## Environment

- Worktree: `C:/Users/Krystian/orca/workspaces/LeJuhas/crown-cascade-slot`
- Branch: `feat/crown-cascade-slot` (base: `origin/main`)
- Local server command: `npm run preview -- --port 4173 --strictPort`
- Ports: `4173`
- Tool versions: Node `v24.11.0`, npm `11.4.1`, `playwright-cli 0.1.24`

## CI checks

Source: `.github/workflows/ci.yml`. These commands ran locally and passed; CI logs their output, so no files are saved for them.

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
| 01. Local startup & HTTP 200 | Start `npm run preview -- --port 4173 --strictPort` and probe `/` and `/games/crown-cascade` with `curl.exe` | HTTP 200 for both routes | Both `/` and `/games/crown-cascade` returned HTTP `200` (`validation/logs/01-http-probe.txt`) | pass |
| 02. Lobby card & navigation | `playwright-cli` on `/` -> click `a[href="/games/crown-cascade"]` | Lobby card visible and navigates to `/games/crown-cascade` | Card visible (`Crown Cascade 6×5 cluster pays · tumbles & multiplier spots Play`), clicked and navigated to `http://localhost:4173/games/crown-cascade` | pass |
| 03. 6x5 grid, Bet selector & Paytable dialog (keyboard) | `playwright-cli` `run-code` click Bet label `25`, focus `Paytable`, press `Enter`, then `Escape` | 30 grid cells (6x5), Bet radio presets selectable, Paytable opens/closes via keyboard with opaque background | `cells: 30`, `selectedBet: "25"`, `focusedBeforeEnter: true`, `open: true`, `title: "Crown Cascade Paytable"`, `rows: 7`, `backgroundColor: "rgb(28, 20, 38)"`, `backgroundImage: "none"`, `opacity: "1"`, `scrollW: 446`, `clientW: 446`, `overflow: false`, `closedOnEscape: true` | pass |
| 04. Spin flow & Balance update | `playwright-cli` select Bet `10`, click `Spin`, wait for settle | Bet deducted on spin, status updates, Balance updated accurately | Before: `1 000,00 zł` / `"Select a bet and press Spin."`; During: `990,00 zł` / `"Spinning…"` (`btnDisabled: true`); After: `990,00 zł` / `"Spin 1:\nNo win. Try again."` | pass |
| 05. Responsive layout (`320×568`, `375×812`, `1280×800`) | `playwright-cli` resize + `scrollWidth <= clientWidth` check (incl. open Paytable dialog at `320px`) | Zero horizontal overflow at all three viewports, opaque `.crown-paytable` at `320px` | `320×568`: `320<=320` (`overflow: false`); `320×568` Paytable dialog: `pageOverflow: false`, `dlgScrollW: 280`, `dlgClientW: 280`, `dlgOverflow: false`, `backgroundColor: "rgb(28, 20, 38)"`, `opacity: "1"`; `375×812`: `375<=375` (`overflow: false`); `1280×800`: `1280<=1280` (`overflow: false`) | pass |
| 06. Reduced motion Spin | `playwright-cli` `emulateMedia({ reducedMotion: 'reduce' })` + click `Spin` | Spin completes cleanly with reduced motion active | `mediaMatches: true`, before: `990,00 zł`, after: `980,00 zł` / `"Spin 2:\nNo win. Try again."` | pass |
| 07. Visual inspection (contrast, opaque `.crown-paytable` & symbol distinctness) | Read all 8 captured screenshots (`01`–`08`) | High-contrast UI elements, solid opaque `.crown-paytable` surface over game board, and distinct jewel/regalia icons | Confirmed solid opaque `.crown-paytable` surface with crisp readable text and no board icon bleed-through in both `03-paytable-dialog.png` and `06-mobile-320-paytable.png`. Jewel/regalia icons are clearly distinct in shape and color on the dark plum board. | pass |
| 08. Browser console errors | `playwright-cli console` | Zero app/runtime console errors | `Total messages: 1 (Errors: 1, Warnings: 0)` — single `404` for missing `/favicon.ico` (`validation/logs/08-console.txt`); zero JS/runtime errors | pass |
| Mobile app flow verification (maestro) | n/a | Not selected in `spec.md` | n/a | n/a (not selected) |
| Hyper-V lab verification (hyperv-lab) | n/a | Not selected in `spec.md` | n/a | n/a (not selected) |

## Evidence

- Logs:
  - [01-http-probe.txt](validation/logs/01-http-probe.txt)
  - [02-web-assertions.txt](validation/logs/02-web-assertions.txt)
  - [08-console.txt](validation/logs/08-console.txt)
- Screenshots:
  - ![Lobby with Crown Cascade card at 1280x800](validation/screenshots/01-lobby.png)
  - ![Crown Cascade initial 6x5 grid at 1280x800](validation/screenshots/02-game-desktop.png)
  - ![Crown Cascade Paytable dialog opened via Enter at 1280x800](validation/screenshots/03-paytable-dialog.png)
  - ![Crown Cascade after Spin 1 at 1280x800](validation/screenshots/04-after-spin.png)
  - ![Crown Cascade at 320x568](validation/screenshots/05-mobile-320.png)
  - ![Crown Cascade Paytable dialog at 320x568](validation/screenshots/06-mobile-320-paytable.png)
  - ![Crown Cascade at 375x812](validation/screenshots/07-mobile-375.png)
  - ![Crown Cascade after reduced-motion Spin 2 at 1280x800](validation/screenshots/08-reduced-motion-spin.png)

## Issues found

1. **Minor (non-blocking): Missing `/favicon.ico` 404.** `playwright-cli console` logged `[ERROR] Failed to load resource: the server responded with a status of 404 (Not Found) @ http://localhost:4173/favicon.ico:1`. No application or runtime JS errors occurred.

## Not verified

- **Live visual contrast of active Multiplier Spot badges (`×2`–`×128`):** Both live random Spins executed in `playwright-cli` were 0-tumble losing Spins, so no active Multiplier Spot badges appeared in the captured browser screenshots (badge rendering and reset behavior are covered by unit/component tests in `CrownCascade.test.tsx`).
