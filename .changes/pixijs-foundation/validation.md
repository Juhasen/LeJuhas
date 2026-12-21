# Validation Report: PixiJS Foundation for Game Visuals and Audio

## Summary

**PASS.** All CI checks (`npm ci`, `format:check`, `lint`, `test`, `build`), production bundle isolation, local preview health, Playwright WebGL/DOM/resize/reduced-motion/mute-persistence checks, and ADR 0002 / `ASSETS.md` review passed with zero console or WebGL errors.

## Environment

- Worktree: `C:/Users/Krystian/orca/workspaces/LeJuhas/pixijs-foundation`
- Branch: `feat/pixijs-foundation` (base: `main`)
- HEAD: `be856a5`
- Validation platforms: `web`
- Shared resources: `none`
- Tool versions: Node `v24.11.0`, npm `11.4.1`, `playwright-cli` `0.1.24`
- Local preview server: `npx vite preview --port 4179 --strictPort --host 127.0.0.1` (`http://localhost:4179`)
- Browser session: `-s=pixijs-foundation`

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
| 01 Bundle isolation | Inspect `dist/index.html`, `dist/assets/index-BX96hS0K.js`, and `dist/assets/PixiDemo-D_nK_Xnd.js` | Main entry and `dist/index.html` do not reference/preload PixiJS or Howler; `PixiDemo` lazy chunk exists separately | `dist/index.html` has no Pixi/Howler/`PixiDemo` references. Entry chunk (`index-BX96hS0K.js`, 335 KB) contains `lejuhas-audio` and only the dynamic import string for `PixiDemo-D_nK_Xnd.js`, with no `howler`, `PixiStage`, or renderer code. Lazy chunk (`PixiDemo-D_nK_Xnd.js`, 450 KB) contains `Howler`, `pixi-stage`, `demo-chip`, and `WebGLRenderer`/`WebGPURenderer`/`CanvasRenderer`. | pass |
| 02 Local preview health | `npx vite preview --port 4179 --strictPort --host 127.0.0.1` + `curl.exe` | `/` returns HTTP 200 | HTTP `200` | pass |
| 03 Lobby load & mute toggle persistence | `playwright-cli -s=pixijs-foundation` on `/` | Zero Pixi/Howler requests on Lobby; TopBar mute button has `aria-label="Mute sound"`, `aria-pressed="true"`; clicking toggles to `"false"`; reload preserves `"false"` | `LOBBY_PIXI_HOWLER_REQUESTS=[]`; initial `aria-label="Mute sound"`, `aria-pressed="true"`; after click `aria-pressed="false"` and `localStorage['lejuhas-audio']="{\"state\":{\"muted\":false},\"version\":1}"`; after reload `aria-pressed="false"`. Lobby renders the 9 public games without `_pixi-demo`. | pass |
| 04 `/games/_pixi-demo` lazy WebGL mount | `playwright-cli -s=pixijs-foundation` on `/games/_pixi-demo` | Lazy chunk loads on demand; real `<canvas>` mounts with non-zero width/height; zero WebGL/console errors | Loaded `PixiDemo-D_nK_Xnd.js`, `PixiDemo-CrncNqa_.css`, `demo-chip-Hyo6G8pW.svg`, `WebGLRenderer-B8448fyo.js`, `CanvasPool-D5nJm0jX.js`, `canvasUtils-MI0Rpr1p.js`. `<canvas>` mounted at `766x350` (`cssW: 766, cssH: 350`) with centered gold chip. Text: `Reduced motion: off`, `Audio: unmuted`. Zero console errors. | pass |
| 05 `/games/_pixi-demo` viewport resize | `playwright-cli -s=pixijs-foundation` resize from `1280x720` to `480x600` (narrower than `max-width: 48rem`) | `<canvas>` dimensions update to match resized container | Canvas resized from `766x350` (`1280x720` viewport) to `446x350` (`480x600` viewport). Zero console errors. | pass |
| 06 `/games/_pixi-demo` reduced motion | `playwright-cli -s=pixijs-foundation` with `page.emulateMedia({ reducedMotion: 'reduce' })` | Demo reports reduced motion active | `matchMedia('(prefers-reduced-motion: reduce)').matches === true`; demo status updated to `Reduced motion: active`. | pass |
| 07 Back to Lobby & console check | `playwright-cli -s=pixijs-foundation` navigate to `/` + `console` | Clean unmount on Lobby with zero console errors | `canvas` count on Lobby after navigating back: `0`. Console: `Total messages: 0 (Errors: 0, Warnings: 0)`. | pass |
| 08 ADR 0002 & `ASSETS.md` review | Manual review of `docs/adr/0002-pixijs-and-howler-foundation.md` and `ASSETS.md` | Clear license rules, tracking table with `demo-chip.svg`, accurate rejected alternatives | ADR 0002 documents PixiJS v8 + `@pixi/react` v9 + Howler.js, lazy-loading split, React/DOM boundary, and rejected alternatives (Phaser, Rive, Lottie, GSAP, CSS, raw Web Audio API). `ASSETS.md` defines allowed licenses (AI-generated, CC0, CC-BY), `src/games/<slug>/assets/` structure, and tracking table populated with `src/pixi/assets/demo-chip.svg`. | pass |
| Mobile App Flow Verification (`maestro`) | Not selected | n/a | n/a | n/a (not selected) |
| Hyper-V Lab Verification (`hyperv-lab`) | Not selected | n/a | n/a | n/a (not selected) |

## Evidence

- Bundle isolation check: [01-bundle-isolation.txt](validation/logs/01-bundle-isolation.txt)
- Local preview health check: [02-local-preview-health.txt](validation/logs/02-local-preview-health.txt)
- Browser console & network summary: [07-browser-console-and-network.txt](validation/logs/07-browser-console-and-network.txt)

### Screenshots

![Lobby after mute toggle and reload showing unmuted speaker button](validation/screenshots/03-lobby-mute-toggle.png)

![PixiJS Foundation Demo WebGL canvas at 1280x720](validation/screenshots/04-pixi-demo-webgl.png)

![PixiJS Foundation Demo resized to 480x600 with canvas updated to 446x350](validation/screenshots/05-pixi-demo-resize.png)

![PixiJS Foundation Demo with prefers-reduced-motion active](validation/screenshots/06-pixi-demo-reduced-motion.png)

## Issues found

None blocking. One minor test-only note:

- `src/pixi/PixiDemo.test.tsx` emits React jsdom stderr warnings about lowercase `<pixiSprite>` and `<pixiContainer>` intrinsic elements during the mocked test render (all 48 test files / 474 tests pass).
- During resize check `05`, resizing from `1280x720` to `800x600` stayed at `766x350` because `.pixi-demo` has `max-width: 48rem` (`768px`). Re-checking at `480x600` confirmed live canvas resize to `446x350`.

## Not verified

None.
