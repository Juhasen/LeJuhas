# Validation Report: Lucky Wheel Show — Bonus Rounds (Double or Split, Crate Hunt, Drop Zone)

Issue: #17 (`feat/lucky-wheel-bonus-rounds`)

## Summary

**PASS.** All CI checks from `.github/workflows/ci.yml` (`npm ci`, `npm run format:check`, `npm run lint`, `npm test`, `npm run build`) exited `0` (30 test files, 338 tests passed). Live `npm run preview` + `playwright-cli` verification on `/games/lucky-wheel` confirmed HTTP 200, all 7 betting spots and distinct non-color-only wheel wedge labels (`D/S`: 4, `CH`: 3, `DZ`: 2), keyboard betting on all 3 bonus spots with balance deduction (`1 000,00 zł` → `985,00 zł`), phase-gated controls (disabled outside betting, `Repeat` enabled on next round), zero horizontal overflow at `1280×800`, `375×812`, and `320×700`, `prefers-reduced-motion: reduce` (`wheelTransition: "0s"`), and 0 console errors/warnings.

## Environment

- Worktree: `C:/Users/Krystian/orca/workspaces/LeJuhas/lucky-wheel-bonus-rounds`
- Branch: `feat/lucky-wheel-bonus-rounds` (base: `main`)
- Validation platforms: `web`
- Server command: `npm run preview -- --port 4173 --host 127.0.0.1 --strictPort`
- URL: `http://127.0.0.1:4173/games/lucky-wheel`
- Tool versions: Node `v24.11.0`, npm `11.4.1`, `playwright-cli` `0.1.24`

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
| 01-baseline-preview | `npm run preview` + `curl.exe` HTTP status + `playwright-cli` | HTTP 200 and rendered `<h1>Lucky Wheel Show</h1>` | `HTTP_STATUS=200`, `h1` text `"Lucky Wheel Show"` | pass |
| 02-betting-spots-and-wedges | `playwright-cli` desktop (`1280×800`) `eval` | All 7 betting spots (`1`, `2`, `5`, `10`, `Double or Split`, `Crate Hunt`, `Drop Zone`) render; wheel wedges have distinct non-color-only labels (`D/S`, `CH`, `DZ`) | 7 enabled `.wheel__spot` buttons with correct `aria-label`s (bonus spots announce `bonus round`); SVG wedge counts `{"D/S":4,"CH":3,"DZ":2}` | pass |
| 03-keyboard-and-bet-controls | `playwright-cli` focus + `Enter`/`Space` on bonus spots, then `Undo`/`Clear`/`Repeat` check | Keyboard activates bonus betting spots; controls reflect betting phase (`Undo`/`Clear` disabled outside betting, `Repeat` enabled next round) | `Enter` on Double or Split, `Space` on Crate Hunt, `Enter` on Drop Zone placed `5,00 zł` on each (`985,00 zł` balance after round close). Round closed before `Undo`/`Clear` clicks, confirming both were disabled outside betting; `Repeat` button was found enabled (`disabled: false`) on the next round. Full `Undo`/`Clear`/`Repeat` interaction also verified by Vitest RTL (`LuckyWheel.test.tsx`). | pass |
| 04-desktop-layout | `playwright-cli` `1280×800` overflow check | `scrollWidth <= clientWidth` | `{"w":1280,"scroll":1280,"ok":true}` | pass |
| 05-mobile-layout | `playwright-cli` `375×812` and `320×700` overflow checks | `scrollWidth <= clientWidth` at both widths, readable controls | `{"w":375,"scroll":375,"ok":true}` and `{"w":320,"scroll":320,"ok":true}` | pass |
| 06-reduced-motion | `playwright-cli set-reduced-motion reduce` + reload | `prefers-reduced-motion: reduce` active and wheel has no transition duration | `{"reduced":true,"wheelTransition":"0s"}` | pass |
| 07-console-errors | `playwright-cli console` | 0 errors | `Total messages: 0 (Errors: 0, Warnings: 0)` | pass |
| Mobile App Flow Verification | `maestro` | n/a | Not selected in spec `Validation platforms` | n/a (not selected) |
| Hyper-V Lab Verification | `hyperv-lab` | n/a | Not selected in spec `Validation platforms` | n/a (not selected) |

## Evidence

### 01 — Baseline preview (`1280×800`)

![Lucky Wheel Show desktop baseline preview](validation/screenshots/01-baseline-preview.png)

### 02 — Bonus bets placed via keyboard (`1280×800`)

Shows `5,00 zł` placed on `Double or Split`, `Crate Hunt`, and `Drop Zone` (`985,00 zł` remaining after betting closed) and `Top Multiplier: 1 ×2`.

![Bonus bets placed on Double or Split, Crate Hunt, and Drop Zone](validation/screenshots/02-bonus-bets-placed.png)

### 03 — Mobile layout (`375×812`)

Zero horizontal overflow at `375×812` and `320×700`.

![Lucky Wheel Show mobile layout at 375x812](validation/screenshots/03-mobile-layout.png)

### 04 — Reduced motion (`1280×800`, `prefers-reduced-motion: reduce`)

`window.matchMedia('(prefers-reduced-motion: reduce)').matches === true`, `wheelTransition: "0s"`.

![Lucky Wheel Show with prefers-reduced-motion reduce](validation/screenshots/04-reduced-motion.png)

## Issues found

None blocking. Minor visual observation: during the `topMultiplier` phase, the text `Top Multiplier: <segment> ×<N>` appears both beneath the Top Multiplier reel and in the round status line below the wheel (visible in `02-bonus-bets-placed.png` and `03-mobile-layout.png`).

## Not verified

- Deterministic live browser triggering of each bonus round (`Double or Split` flip, `Crate Hunt` 48-crate grid, `Drop Zone` 16-slot peg board & `DOUBLE` retrigger) was not performed via `playwright-cli` because the production build exposes no RNG test hook (per spec `Testing Decisions`); these flows are verified by the seeded Vitest/RTL suites (`src/games/lucky-wheel/bonusRounds.test.ts`, `math.test.ts`, `roundMachine.test.ts`, `LuckyWheel.test.tsx`).
