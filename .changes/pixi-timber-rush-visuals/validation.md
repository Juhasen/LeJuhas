# Validation Report: PixiJS visuals and sound for Timber Rush

## Summary

**Result: pass.** All CI checks (`npm ci`, `format:check`, `lint`, `test`, `build`), bundle isolation checks, pure-file/CSS/asset checks, and `playwright-cli` web verification checks passed with zero console errors and zero WebGL errors. Average frame rate during a 3 s spin + leaves window was **99.82 fps**. Amber payline contrast (`#f0a830`) is **7.39:1** against the stage background (`#1b2a22`), **8.56:1** against dark forest (`#101d16`), and **9.12:1** against its under-stroke (`#1a120b`).

## Environment

- Worktree: `C:\Users\Krystian\orca\workspaces\LeJuhas\pixi-timber-rush-visuals`
- Branch: `feat/pixi-timber-rush-visuals` (base `main`)
- Preview server: `node node_modules/vite/bin/vite.js preview --port 4189 --strictPort` (static SPA, no backend)
- Browser session: `playwright-cli -s=pixi-timber-rush-visuals` (headless Chromium)
- Tool versions: Node `v24.11.0`, npm `11.4.1`, playwright-cli `0.1.24`

## CI checks

Source: `.github/workflows/ci.yml`. These commands ran locally and passed; CI logs their output, so no files are saved for them.

| Job | Working directory | Command | Exit code |
| --- | --- | --- | --- |
| check | `.` | `npm ci` | 0 |
| check | `.` | `npm run format:check` | 0 |
| check | `.` | `npm run lint` | 0 |
| check | `.` | `npm test` | 0 |
| check | `.` | `npm run build` | 0 |

`npm test`: 48 test files passed (483 tests passed), including all 17 `TimberRush.test.tsx` cases (updated scene/mirror assertions and 7 new sound cases), `reelAnimation.test.ts`, `math.test.ts`, `featureStorage.test.ts`, and `router.test.tsx`.

## Checks

| Check | Method | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| Unchanged pure files & removed CSS keyframes | `git diff main` on `math.ts`, `featureStorage.ts`; `Select-String` on `timber-rush.css` | Empty diff and no legacy keyframe/strip rules; `SymbolIcon.tsx` removed | Empty diff; 0 legacy keyframe/strip matches; `SymbolIcon.tsx` absent | pass |
| Asset manifest & `ASSETS.md` | File inventory in `src/games/timber-rush/assets/`, `ffprobe` durations, and `ASSETS.md` rows | 15 SVGs + 14 audio files tracked; SFX under 1.5 s and 40 KB | 15 SVGs + 14 audio files; 29 `ASSETS.md` rows; all SFX `<= 1.488 s` and `<= 14.6 KB`; `ambience` `~20.0 s` | pass |
| Local deployment & bundle isolation | `vite preview` + `curl` + scan `dist/` | HTTP 200 on `/` and `/games/timber-rush`; no Pixi/Howler fingerprints or `modulepreload` of Timber Rush in entry; SVG/audio emitted as separate files | HTTP 200 on both routes; 0 fingerprints (`WebGLRenderer`, `HowlerGlobal`, `new Howl`, `autoDetectRenderer`) in `index-DIJu5Ese.js`; no `modulepreload` of `TimberRush`; 29 separate asset files emitted; 0 inline data URIs in `TimberRush-Ce7bCZN5.js` | pass |
| Lobby isolation (`playwright-cli`) | `performance.getEntriesByType('resource')` on `/` | No Timber Rush chunk, Pixi, Howler, or Timber Rush SVG/audio requests on Lobby | `totalResources: 2`, `badRequests: []` | pass |
| Timber Rush idle scene & canvas (`playwright-cli`) | Navigate to `/games/timber-rush`, verify canvas & screenshot | `<canvas>` mounts in `Timber Rush reels` region with non-zero size; forest, frame, and wood symbol art visible; no console/WebGL errors | Canvas `764×457` inside `768×460.8` stage; 15 mirrored `[data-symbol]` cells; forest, frame, wood symbols, and green leaves rendered; 0 console/WebGL errors | pass |
| Stage aspect ratio at 1280×800 and 390×844 (`playwright-cli`) | Bounding box & overflow check | Width/height ratio is 5:3 (±2%); no horizontal overflow at 390×844 | `1.6667` at 1280×800 and `1.6667` at 390×844; `scrollWidth: 390`, `clientWidth: 390` | pass |
| Spin with motion & settle (`playwright-cli`) | Click Spin, screenshot mid-spin and after settle | Strips move smoothly mid-spin and settle cleanly | Mid-spin screenshot shows staggered moving strips masked by frame; settled screenshot shows crisp final grid | pass |
| Win highlight & payline contrast (`playwright-cli`) | Spin until win occurs, measure `#f0a830` contrast | Payline highlight visible; amber line contrast against background >= 3:1 | Win on spin 3 (`Top dip`, `10,00 zł`); contrast `7.39:1` vs `#1b2a22`, `8.56:1` vs `#101d16`, `9.12:1` vs `#1a120b` under-stroke | pass |
| Frame rate during spin + leaves (`playwright-cli`) | Count `requestAnimationFrame` callbacks over 3 s | Average >= 50 fps | `300` frames in `3006 ms` (**99.82 fps**) in headless Chromium | pass |
| Free Spins dusk scene & return to day (`playwright-cli`) | Seed `lejuhas-timber-rush-feature` (`remainingSpins: 2`), screenshot dusk scene, finish Feature, screenshot day scene | Dusk scene & Feature bar shown; returns to day scene after summary closes | Dusk pine forest, amber/red leaves, and Feature bar (`2 left`, `×3`, `50,00 zł`) rendered; summary dialog opened and closed; returned to cool green day scene | pass |
| Sound mute/unmute behaviour (`playwright-cli`) | Check TopBar mute toggle and `Howler._howls` / `Howler._muted` | Default muted (`aria-pressed="true"`, no sound plays on Spin); unmute + Spin plays sound; re-mute sets `muted: true` | Initial: `aria-pressed="true"`, `Howler._muted: true`, `howlsPlaying: false`; Unmuted + Spin: `aria-pressed="false"`, `Howler._muted: false`, `howlsPlaying: true`; Re-muted: `aria-pressed="true"`, `lejuhas-audio` persisted `muted: true` | pass |
| Reduced motion (`playwright-cli`) | Emulate `prefers-reduced-motion: reduce`, Spin, screenshot | Settles in ~150 ms without strip motion; no drifting leaves visible | Settled in `213 ms` (incl. Playwright polling overhead); static payline highlight shown with 0 drifting leaves | pass |
| Navigate back to Lobby mid-spin (`playwright-cli`) | Click Lobby link during a spin | No console errors and no sound continues | Navigated cleanly to `http://localhost:4189/`; 0 console errors, 0 warnings | pass |
| Mobile App Flow Verification (`maestro`) | n/a | n/a (not selected) | n/a | n/a (not selected) |
| Hyper-V Lab Verification (`hyperv-lab`) | n/a | n/a (not selected) | n/a | n/a (not selected) |

## Evidence

- Bundle isolation & local preview log: [01-local-deploy.txt](validation/logs/01-local-deploy.txt)
- `playwright-cli` web verification JSON & console log: [02-web-checks.txt](validation/logs/02-web-checks.txt)

![Idle scene at 1280x800](validation/screenshots/02-idle-1280.png)

![Idle scene at 390x844](validation/screenshots/03-idle-390.png)

![Mid-spin reels moving](validation/screenshots/04-mid-spin.png)

![Settled grid with Wild symbol](validation/screenshots/05-settled.png)

![Win highlight and amber payline](validation/screenshots/06-win-payline.png)

![Free Spins dusk scene and Feature bar](validation/screenshots/07-free-spins-dusk.png)

![Returned to day scene after Free Spins summary](validation/screenshots/08-return-day.png)

![Reduced motion settled win with no leaves](validation/screenshots/09-reduced-motion.png)

## Issues found

None. (Non-blocking visual note: at `1280×800`, the wider `5:3` stage pushes the Bet buttons and Spin button just below the initial viewport fold; on `390×844` mobile they fit above the fold. Loading overlay `"Loading Timber Rush…"` resolved faster than the 2 s selector poll on localhost because all assets are local and tiny, so `sawLoading` recorded `false`.)

## Not verified

- Subjective listening check of all 14 audio files for loop-point clicks and level balance (not possible in headless browser automation; all durations and file sizes were verified with `ffprobe`).
- Note: a Wild did not appear on the winning payline during the 35-spin sample (a Wild landed on a non-winning settled spin in `05-settled.png` and in the dusk idle screen in `07-free-spins-dusk.png`); the axe-chop Wild sound trigger (`wildChop`) is covered by `TimberRush.test.tsx`.
