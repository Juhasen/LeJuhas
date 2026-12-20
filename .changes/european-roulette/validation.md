# Validation Report: European Roulette (Issue #19)

## Summary

**PASS.** All CI checks (`npm ci`, `npm run format:check`, `npm run lint`, `npm test`, `npm run build`) exited `0`, with 33 test files (344 tests) passing. Local preview server (`http://localhost:4173/`) returned HTTP 200 for `/` and `/games/roulette`. All `playwright-cli` web UI checks passed with 0 console errors or warnings, accurate wheel/ball landing alignment on pocket `3`, accurate Wallet settlement, working Undo/Clear/Rebet controls, disjoint hot/cold stats, and zero page-level horizontal overflow at `320×568`.

## Environment

- **Worktree:** `C:/Users/Krystian/orca/workspaces/LeJuhas/european-roulette`
- **Branch:** `feat/european-roulette` (base: `main`)
- **Node / npm:** `v24.11.0` / `11.4.1`
- **Server:** `npm run preview -- --port 4173 --strictPort` (`http://localhost:4173/`)
- **Browser tool:** `playwright-cli` `0.1.24` (session `-s=european-roulette`)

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
| Local preview server & SPA route health | `curl.exe` against `http://localhost:4173/` and `http://localhost:4173/games/roulette` | Both return HTTP 200 | `root=200`, `route=200` ([01-health.txt](validation/logs/01-health.txt)) | pass |
| Lobby navigation & lazy load | `playwright-cli`: open `/`, click `European Roulette` card | Navigates to `/games/roulette`, renders `European Roulette` heading | `url: "http://localhost:4173/games/roulette"`, `heading: "European Roulette"` | pass |
| Chip selection & bet placement (straight + split) | `playwright-cli`: select chip `10`, click `Straight 17` and `Split 17/20` | `Spin wheel` disabled initially, spots show `<label>, <stake> staked`, `Spin wheel` enabled | `spinDisabledInitially: true`, `straightLabel: "Straight 17, 10 staked"`, `splitLabel: "Split 17/20, 10 staked"`, `spinEnabledAfter: true` | pass |
| Undo / Clear controls | `playwright-cli`: click `Undo`, then `Clear` | Undo removes `Split 17/20` leaving `Straight 17`; Clear empties board and disables `Spin wheel` | `splitAfterUndo: "Split 17/20"`, `straightAfterUndo: "Straight 17, 10 staked"`, `straightAfterClear: "Straight 17"`, `spinDisabledAfterClear: true` | pass |
| Round execution & settlement | `playwright-cli`: bet `Straight 17` + `Red` (`10` each), click `Spin wheel`, wait for `[data-winning="true"]` | Wheel & ball land on announced winning pocket, status announces pocket + colour + payout/net, Balance & history & hot/cold stats update | `winningPocket: "3"`, `statusText: "Ball landed on 3 Red. Won 20,00 zł (net 0,00 zł)."`, `balanceBefore: "LeJuhas1 000,00 zł"`, `balanceAfter: "LeJuhas1 000,00 zł"`, `historyItems: ["3"]`, `hotCount: 1`, `coldCount: 4` | pass |
| Rebet after Round | `playwright-cli`: click `Rebet` in result phase | Restores previous Round's bets (`Straight 17`, `Red`) and clears winning highlight | `straightLabel: "Straight 17, 10 staked"`, `redLabel: "Red, 10 staked"`, `winningCount: 0` | pass |
| Narrow viewport responsiveness (`320×568`) | `playwright-cli`: resize to `320×568`, check `scrollWidth <= clientWidth` on `documentElement`, scroll table & focus `Straight 17` | No page-level horizontal overflow; table scrollable internally; focused spot retains accessible name | `pageOverflow: false` (`320 <= 320`), `tableScrollWidth: 988`, `tableClientWidth: 286`, `tableScrollable: true`, `focusedLabel: "Straight 17, 10 staked"` | pass |
| Console errors check | `playwright-cli console` after all checks | Zero runtime/console errors | `Total messages: 0 (Errors: 0, Warnings: 0)` | pass |
| Mobile App Flow Verification (`maestro`) | n/a | Not selected in spec `Validation platforms` | n/a | n/a (not selected) |
| Hyper-V Lab Verification (`hyperv-lab`) | n/a | Not selected in spec `Validation platforms` | n/a | n/a (not selected) |

## Evidence

- Health check output: [01-health.txt](validation/logs/01-health.txt)
- Initial European Roulette screen (`1280×900`):

![European Roulette initial view](validation/screenshots/02-roulette-initial.png)

- Bets placed (`10` chip selected, `Straight 17` and `Split 17/20` staked, `Total bet: 20,00 zł`):

![Bets placed on Straight 17 and Split 17/20](validation/screenshots/03-bets-placed.png)

- Settled Round (`3 Red` winning pocket under 12 o'clock pointer with ball inside pocket, `Last 20` history, disjoint `Hot numbers` and `Cold numbers`, `Red` winning spot highlighted):

![Round result on pocket 3 Red](validation/screenshots/05-round-result.png)

- Mobile narrow viewport (`320×568`, no page-level overflow, table scrolls horizontally, `Straight 17` scrolled into view with staked chip):

![Narrow 320x568 mobile layout](validation/screenshots/07-mobile-320.png)

## Issues found

None.

## Not verified

None.
