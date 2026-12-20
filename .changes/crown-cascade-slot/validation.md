# Validation Report: Crown Cascade (6x5 Cluster-Pays Slot)

## Summary

**Result: fail**

All web UI, responsive (`320×568`, `375×812`, `1280×800`), keyboard dialog, and reduced-motion checks executed and passed via `playwright-cli`, and `npm ci`, `npm run format:check`, `npm run lint`, and `npm run build` exited `0` (including the 1,000,000-round Monte Carlo RTP test in `src/games/crown-cascade/math.test.ts` and all 10 tests in `CrownCascade.test.tsx`). However, `npm test` exited with code `1` because one existing `SlotMachine` test timed out waiting for the lazy-loaded game route under parallel test load.

## Environment

- Worktree: `C:/Users/Krystian/orca/workspaces/LeJuhas/crown-cascade-slot`
- Branch: `feat/crown-cascade-slot` (base: `origin/main`)
- Local server command: `npm run preview -- --port 4173 --strictPort`
- Ports: `4173`
- Tool versions: Node `v24.11.0`, npm `11.4.1`, `playwright-cli 0.1.24`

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
| 01. Local startup & HTTP 200 | Start `npm run preview -- --port 4173 --strictPort` and probe `/` and `/games/crown-cascade` with `curl.exe` | HTTP 200 for both routes | Both `/` and `/games/crown-cascade` returned HTTP `200` (`validation/logs/01-http-probe.txt`) | pass |
| 02. Lobby card & navigation | `playwright-cli` on `/` -> click `a[href="/games/crown-cascade"]` | Lobby card visible and navigates to `/games/crown-cascade` | Card visible (`Crown Cascade6×5 cluster pays · tumbles & multiplier spotsPlay`), clicked and navigated to `http://localhost:4173/games/crown-cascade` | pass |
| 03. 6x5 grid, Bet selector & Paytable dialog (keyboard) | `playwright-cli` `run-code` click Bet label `25`, focus `Paytable`, press `Enter`, then `Escape` | 30 grid cells (6x5), Bet radio presets selectable, Paytable opens/closes via keyboard | `cells: 30`, `selectedBet: "25"`, `focusedBeforeEnter: true`, `open: true`, `title: "Crown Cascade Paytable"`, `rows: 7`, `dlgOverflow: false`, `closedOnEscape: true` | pass |
| 04. Spin flow & Balance update | `playwright-cli` select Bet `10`, click `Spin`, wait for settle | Bet deducted on spin, status updates, Balance updated accurately | Before: `1 000,00 zł` / `"Select a bet and press Spin."`; During: `990,00 zł` / `"Spinning…"` (`phase: "dropping"`, `btnDisabled: true`); After: `990,00 zł` / `"Spin 1: No win. Try again."` | pass |
| 05. Responsive layout (`320×568`, `375×812`, `1280×800`) | `playwright-cli` resize + `scrollWidth <= clientWidth` check (incl. open Paytable dialog at `320px`) | Zero horizontal overflow at all three viewports | `320×568`: `320<=320` (`overflow: false`); `320×568` Paytable dialog: `pageOverflow: false`, `dlgScrollW: 280`, `dlgClientW: 280`, `dlgOverflow: false`; `375×812`: `375<=375` (`overflow: false`); `1280×800`: `1280<=1280` (`overflow: false`) | pass |
| 06. Reduced motion Spin | `playwright-cli` `emulateMedia({ reducedMotion: 'reduce' })` + click `Spin` | Spin completes cleanly with reduced motion active | `mediaMatches: true`, before: `990,00 zł`, after: `980,00 zł` / `"Spin 2: No win. Try again."` | pass |
| 07. Visual inspection (contrast & symbol distinctness) | Read all 8 captured screenshots (`01`–`08`) | High-contrast UI elements and distinct jewel/regalia icons | Jewel/regalia icons are clearly distinct in shape and color on dark plum board. Minor contrast note: Paytable dialog background is translucent and shows grid icons behind text (see Issues found). | pass |
| 08. Browser console errors | `playwright-cli console` | Zero errors or page errors | Final run: `Total messages: 0 (Errors: 0, Warnings: 0)` (`validation/logs/08-console.txt`). Initial run logged 1 `404` for `/favicon.ico` (see Issues found). | pass |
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

1. **CI check failure (`npm test` exit code `1`):** `src/games/slot-machine/SlotMachine.test.tsx > SlotMachine > opens Settings from Add money inside AppShell and re-enables Spin after topping up` failed with `TestingLibraryElementError: Unable to find role="button" and name "Spin"`. The DOM snapshot showed `<p role="status">Loading game…</p>` still rendered when `findByRole` timed out (likely due to parallel test load — total run duration `63.71s`, `environment 68%`). All 10 tests in `CrownCascade.test.tsx`, all 13 tests in `math.test.ts` (including 1,000,000-round Monte Carlo RTP), all 2 tests in `rng.test.ts`, and all 8 tests in `router.test.tsx` passed (125 passed, 1 failed).
2. **Visual contrast note on `CrownPaytableDialog`:** As seen in `03-paytable-dialog.png` and `06-mobile-320-paytable.png`, the Paytable dialog surface appears semi-transparent / mid-fade over the game board so bright jewel/regalia icons show through behind the table and rules text, reducing readability.
3. **Favicon 404 (initial probe run):** During the first browser session on `http://localhost:4173/`, console logged `[ERROR] Failed to load resource: the server responded with a status of 404 (Not Found) @ http://localhost:4173/favicon.ico:1`. The final verification run reported `0` console errors.

## Not verified

- **Live visual contrast of active Multiplier Spot badges (`×2`–`×128`):** The two live random Spins executed in `playwright-cli` were 0-tumble losing Spins, so no active Multiplier Spot badges appeared in the captured browser screenshots (badge rendering and reset behavior are covered by unit/component tests in `CrownCascade.test.tsx`).
