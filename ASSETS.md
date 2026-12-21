# Game Assets & Licensing

Every art and audio file committed to LeJuhas must follow the licensing, directory, and tracking conventions below.

## Allowed Sources & License Rules

Only assets from the following sources are allowed:

- **AI-generated art** created for this project.
- **CC0 (Public Domain)** packs (for example, Kenney, OpenGameArt CC0, CC0 sound libraries).
- **CC-BY** packs with explicit author and license attribution recorded in the table below.

No paid, watermarked, or unlicensed third-party assets may be committed.

## Directory & Naming Convention

Per-Game assets live beside each Game under `src/games/<slug>/assets/` (matching `AGENTS.md`), keeping each Game self-contained:

- `src/games/<slug>/assets/sprites/` — texture atlases (`<name>.json` + `<name>.webp` or `<name>.png`) and standalone sprites.
- `src/games/<slug>/assets/audio/` — compressed `.webm` / `.ogg` (Opus) with `.mp3` fallback, or audio sprites.
- Use lowercase `kebab-case` filenames (for example, `gold-chip.webp`, `reel-spin.webm`).
- Import assets via Vite static/URL imports (using `?no-inline` when passing URLs to PixiJS `Assets.load` so small assets are not inlined as data URIs) so Vite bundles them exclusively into that Game's lazy route chunk.

## Asset Tracking Table

| File                                                   | Game           | Type         | Source                                | License | Attribution |
| ------------------------------------------------------ | -------------- | ------------ | ------------------------------------- | ------- | ----------- |
| `src/pixi/assets/demo-chip.svg`                        | `_pixi-demo`   | Sprite (SVG) | Original (authored in repo)           | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/sprites/bar.svg`        | `slot-machine` | Sprite (SVG) | AI-generated for this project         | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/sprites/bell.svg`       | `slot-machine` | Sprite (SVG) | AI-generated for this project         | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/sprites/cabinet.svg`    | `slot-machine` | Sprite (SVG) | AI-generated for this project         | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/sprites/cherry.svg`     | `slot-machine` | Sprite (SVG) | AI-generated for this project         | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/sprites/coin.svg`       | `slot-machine` | Sprite (SVG) | AI-generated for this project         | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/sprites/diamond.svg`    | `slot-machine` | Sprite (SVG) | AI-generated for this project         | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/sprites/grape.svg`      | `slot-machine` | Sprite (SVG) | AI-generated for this project         | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/sprites/lemon.svg`      | `slot-machine` | Sprite (SVG) | AI-generated for this project         | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/sprites/seven.svg`      | `slot-machine` | Sprite (SVG) | AI-generated for this project         | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/sprites/spark.svg`      | `slot-machine` | Sprite (SVG) | AI-generated for this project         | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/audio/coin-payout.webm` | `slot-machine` | Audio (webm) | Synthesized in repo (ffmpeg aevalsrc) | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/audio/coin-payout.mp3`  | `slot-machine` | Audio (mp3)  | Synthesized in repo (ffmpeg aevalsrc) | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/audio/reel-spin.webm`   | `slot-machine` | Audio (webm) | Synthesized in repo (ffmpeg aevalsrc) | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/audio/reel-spin.mp3`    | `slot-machine` | Audio (mp3)  | Synthesized in repo (ffmpeg aevalsrc) | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/audio/reel-stop.webm`   | `slot-machine` | Audio (webm) | Synthesized in repo (ffmpeg aevalsrc) | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/audio/reel-stop.mp3`    | `slot-machine` | Audio (mp3)  | Synthesized in repo (ffmpeg aevalsrc) | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/audio/win-bell.webm`    | `slot-machine` | Audio (webm) | Synthesized in repo (ffmpeg aevalsrc) | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/audio/win-bell.mp3`     | `slot-machine` | Audio (mp3)  | Synthesized in repo (ffmpeg aevalsrc) | CC0     | LeJuhas     |
