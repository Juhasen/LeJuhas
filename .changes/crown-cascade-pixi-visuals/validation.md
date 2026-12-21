# Validation Report: PixiJS visuals and sound for Crown Cascade (#60)

## Summary

Result: **pass**, with one caveat. All Crown Cascade checks passed on the preview build: lazy loading, 10 SVGs and 6 audio clips as separate files, canvas rendering with burst/drop animation, about 100 fps headless, sound on/off, reduced motion, 390 px layout, and leaving mid-Spin. `npm run format:check`, `lint` and `build` exit 0. `npm test` exit 1 in both full runs: only `src/games/roulette/Roulette.test.tsx` timed out at 10 s (1 test in run one, 2 in run two); all 481-482 other tests pass, including every Crown Cascade test and the new `tumbleMotion` test. The same Roulette timeouts reproduce on `main` (see Not verified / caveat), and Roulette passes 32/32 on this branch when run alone, so they are not branch failures.

## Environment

- Worktree `C:/Users/Krystian/orca/workspaces/LeJuhas/crown-cascade-pixi-visuals`, branch `feat/crown-cascade-pixi-visuals`, base `main`.
- Node v24.11.0, vitest 5.1.2, playwright-cli 0.1.24 (headless Chromium).
- `npm run build` then `npx vite preview --port 4187 --strictPort` (http://localhost:4187/), session `-s=crown-cascade-pixi-visuals`. Server stopped at the end. No shared resources, no Cluster Lock.

## CI checks

Source: `.github/workflows/ci.yml` (job `check`). These commands ran locally; CI logs their output, so no files are saved for them.

| Job | Working directory | Command | Exit code |
|---|---|---|---|
| check | `.` | `npm ci` | 0 |
| check | `.` | `npm run format:check` | 0 |
| check | `.` | `npm run lint` | 0 |
| check | `.` | `npm test` | 1 (Roulette-only timeouts, pre-existing on main; see caveat) |
| check | `.` | `npm run build` | 0 |

Caveat on `npm test`: run 1 = 1 failed / 482 passed (`announces insufficient balance and table limit rejections...`); run 2 = 2 failed / 481 passed (that test plus `disables Spin wheel with no bets...`). Both are `TestTimeoutError: Test timed out in 10000ms` in `Roulette.test.tsx` under full-suite load. `npx vitest run src/games/roulette` on main (`C:/Users/Krystian/dev/LeJuhas`) also fails the `announces insufficient balance...` test (1 failed / 31 passed); on this branch it passes 5 files / 32 tests. No Crown Cascade, router, pixi or audio test failed.

## Checks

| Check | Method | Expected | Actual | Result |
|---|---|---|---|---|
| Health: `/` and `/games/crown-cascade` | curl against preview | HTTP 200 | 200 and 200 | pass |
| `math.ts` untouched | `git diff main --stat -- math.ts` | empty | empty | pass |
| No CSS animation left | `grep -nE "@keyframes\|animation:" crown-cascade.css` | no match | no match (exit 1) | pass |
| Bundle split | search `dist/assets` | entry has no sprite/audio/Pixi/Howler; lazy chunk references Pixi + Howler; assets are files | as expected, 0 data URIs ([log](validation/logs/01-bundle-and-health.txt)) | pass |
| Lobby loads nothing of the Game | reload `/`, list requests | no sprite/audio/Pixi/CrownCascade requests | 3 requests (html, index js, index css) ([log](validation/logs/02-lobby-requests.txt)) | pass |
| Game load: loading status, canvas, 10 SVGs, console | goto `/games/crown-cascade` | status "Loading the royal treasury…", canvas non-zero, 10 SVGs 200, 0 errors | all met, canvas 542x451 ([log](validation/logs/03-game-requests.txt)) | pass |
| Idle board screenshot | screenshot | palace board with symbols | see Evidence | pass |
| Win Spin: burst, drop, status, Spin re-enabled | seeded-free: spin until win | burst and drop visible; "Won" only after last Tumble; Spin enabled | met ([log](validation/logs/04-spin-fps.txt)) | pass |
| Frame rate | rAF count during 15 Spins | >= 55 fps | 99.9 fps headless | pass |
| Audio | `Howler._howls` sampling | muted: nothing plays; unmuted: sound plays; 0 errors | muted none; unmuted `spin`, `land` playing ([log](validation/logs/08-audio.txt)) | pass |
| Reduced motion | emulate `reduce`, win Spin | no burst/fall/pulse | static board ([log](validation/logs/06-reduced-motion.txt)) | pass |
| 390x844 layout | viewport resize | 6:5 canvas inside viewport, controls usable, no overflow | 356x296 canvas, scrollWidth = clientWidth ([log](validation/logs/07-mobile.txt)) | pass |
| Back to Lobby mid-Spin | leave during first Tumble of a win | 0 console errors, Balance credited once | 950 - 10 + 10 = 950, 0 errors ([log](validation/logs/09-lobby-midspin.txt)) | pass |
| `ASSETS.md` rows | compare with files on disk | all 22 new files listed | 22 rows, 22 files, none missing | pass |
| Mobile (maestro) | n/a | n/a | n/a | n/a (not selected) |
| Hyper-V lab | n/a | n/a | n/a | n/a (not selected) |

## Evidence

Idle board (symbols, gold frame, palace background):

![Idle board](validation/screenshots/03-idle-board.png)

Mid-burst, about 330 ms into the first Tumble: winning symbols faded with sparkles flying out:

![Mid-burst](validation/screenshots/04-mid-burst.png)

Mid-drop, 120 ms into the dropping phase:

![Mid-drop](validation/screenshots/05-mid-drop.png)

Reduced motion, 100 ms into a winning Tumble: no burst or fall:

![Reduced motion](validation/screenshots/06-reduced-motion-clearing.png)

390x844 viewport:

![Mobile 390](validation/screenshots/07-mobile-390.png)

Logs: [01 bundle and health](validation/logs/01-bundle-and-health.txt), [02 lobby requests](validation/logs/02-lobby-requests.txt), [03 game requests](validation/logs/03-game-requests.txt), [04 spin and fps](validation/logs/04-spin-fps.txt), [06 reduced motion](validation/logs/06-reduced-motion.txt), [07 mobile](validation/logs/07-mobile.txt), [08 audio](validation/logs/08-audio.txt), [09 lobby mid-Spin](validation/logs/09-lobby-midspin.txt).

## Issues found

- Pre-existing, unrelated: two Roulette tests time out at 10 s under full-suite load (also on `main`).
- Observation, not a failure: the gold-outlined cells visible in screenshots are persistent Multiplier Spot plates from earlier hits, not leftover win highlights.
- Observation: the TopBar sound toggle's `aria-label` read "Mute sound" in both states (foundation code, outside this Delivery).
- Console: 0 errors or warnings in every browser session.

## Not verified

- Listening to each sound (chime pitches t1 to t8, fanfare character, clipping): no audio output available to the agent. Only playback start/stop was verified through Howler state.
- Multi-Tumble chime pitch rise and the fanfare trigger in the live browser: covered only by the jsdom component test, not observed in the browser (no seeded RNG available through the UI).
- Headed frame-rate run: not needed, headless result (99.9 fps) already met the target.
- `npm test` full-suite exit 0: not achieved because of the Roulette timeouts described above.
