# Validation Report: Rocket Crash

## Summary

**Result: pass.** All CI checks (`npm ci`, `npm run format:check`, `npm run lint`, `npm test` — 31 files / 342 tests, `npm run build`) exited `0`. The built production preview server answered HTTP `200` on `/` and `/games/rocket-crash`. All web UI checks with `playwright-cli` passed with 0 console errors and 0 warnings. Mobile (`maestro`) and Hyper-V (`hyperv-lab`) were not selected in `spec.md`.

## Environment

- Worktree: `C:\Users\Krystian\orca\workspaces\LeJuhas\rocket-crash`
- Branch: `feat/rocket-crash`
- Local server command: `npx.cmd vite preview --port 4173 --strictPort --host 127.0.0.1`
- Port: `4173`
- Tool versions: Node `v24.11.0`, npm `11.4.1`, playwright-cli `0.1.24`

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
| Local preview server startup & health check | `vite preview` + `curl.exe` | HTTP 200 on `/` and `/games/rocket-crash` | `GET http://127.0.0.1:4173/ -> HTTP 200`, `GET http://127.0.0.1:4173/games/rocket-crash -> HTTP 200` ([01-health-check.txt](validation/logs/01-health-check.txt)) | pass |
| Lobby lists Rocket Crash card and navigates to `/games/rocket-crash` | `playwright-cli` | Card visible on `/`, clicking navigates to `/games/rocket-crash` showing `Rocket Crash` heading | Link `href="/games/rocket-crash"` with text `"Rocket CrashRising multiplier · cash out before the crashPlay"` visible and navigated to `/games/rocket-crash` ([02-playwright-checks.txt](validation/logs/02-playwright-checks.txt)) | pass |
| Game UI elements rendered (multiplier, SVG curve chart, bet controls, auto cash-out input, history strip, help details) | `playwright-cli` | All controls, SVG chart (`role="img"`), `"No crashes yet"` history, and `<details>` help documenting leaving-mid-Round rule are present | `h1: "Rocket Crash"`, `chart: "Rocket flight chart ready at 1.00×"`, `history: "No crashes yet"`, `autoInput: true`, `helpHasLeaveRule: true` | pass |
| Play a Round: start, balance drop, cash out, history update | `playwright-cli` | Starting deducts bet from balance; cashing out credits payout and Round continues until crash point is recorded in history | Balance `1 000,00 zł` → `990,00 zł` on start; manual cash-out at `1.06×` credited `10,00 zł` (`1 000,00 zł`), Round continued to crash at `2.60×` and recorded `"2.60×"` in history | pass |
| Navigate back to Lobby mid-Round settles Round | `playwright-cli` | Leaving `/games/rocket-crash` mid-Round returns cleanly to `/` and settles immediately | Started Round (balance `1 000,00 zł`), clicked `Back to Lobby` mid-Round, arrived at `/` with balance `990,00 zł` | pass |
| Mobile viewport (375×812) responsiveness & focus visibility | `playwright-cli` | `scrollWidth <= clientWidth` on `documentElement`, no horizontal overflow | `innerWidth: 375`, `scrollWidth: 375`, `clientWidth: 375`, `noOverflow: true` | pass |
| Browser console errors check | `playwright-cli console` | Zero console errors | `Total messages: 0 (Errors: 0, Warnings: 0)` ([07-console.txt](validation/logs/07-console.txt)) | pass |
| Mobile app flow verification (`maestro`) | `n/a` | Not selected in spec | n/a (not selected) | n/a (not selected) |
| Hyper-V lab verification (`hyperv-lab`) | `n/a` | Not selected in spec | n/a (not selected) | n/a (not selected) |

## Evidence

### Logs

- [01-health-check.txt](validation/logs/01-health-check.txt) — `curl.exe` HTTP 200 checks on `/` and `/games/rocket-crash`.
- [02-playwright-checks.txt](validation/logs/02-playwright-checks.txt) — structured JSON assertions from `playwright-cli run-code`.
- [07-console.txt](validation/logs/07-console.txt) — `playwright-cli console` output (`Total messages: 0 (Errors: 0, Warnings: 0)`).

### Screenshots

![Lobby showing Rocket Crash card](validation/screenshots/02-lobby.png)

![Rocket Crash initial game screen](validation/screenshots/03-game-initial.png)

![Rocket Crash mid-round after manual cash-out at 1.06x](validation/screenshots/04-round-result.png)

![Back on Lobby after leaving mid-round with settled 990,00 zł balance](validation/screenshots/05-back-to-lobby.png)

![Rocket Crash mobile viewport 375x812](validation/screenshots/06-mobile-375x812.png)

## Issues found

None blocking. Minor visual observation: at `375×812` mobile viewport, the SVG chart's inline axis tick labels (`1.00×`, `1.50×`, `2.00×`, `0s`, `3s`, `6s`) scale down with the SVG and are small to read, though layout has zero horizontal overflow (`375 <= 375`).

## Not verified

None.
