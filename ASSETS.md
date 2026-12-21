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

| File                                                       | Game          | Type              | Source                             | License | Attribution |
| ---------------------------------------------------------- | ------------- | ----------------- | ---------------------------------- | ------- | ----------- |
| `src/pixi/assets/demo-chip.svg`                            | `_pixi-demo`  | Sprite (SVG)      | Original (authored in repo)        | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/sprites/forest-day.svg`      | `timber-rush` | Sprite (SVG)      | Original (authored in repo)        | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/sprites/forest-dusk.svg`     | `timber-rush` | Sprite (SVG)      | Original (authored in repo)        | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/sprites/leaf.svg`            | `timber-rush` | Sprite (SVG)      | Original (authored in repo)        | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/sprites/reel-frame.svg`      | `timber-rush` | Sprite (SVG)      | Original (authored in repo)        | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/sprites/symbol-a.svg`        | `timber-rush` | Sprite (SVG)      | Original (authored in repo)        | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/sprites/symbol-axe.svg`      | `timber-rush` | Sprite (SVG)      | Original (authored in repo)        | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/sprites/symbol-bear.svg`     | `timber-rush` | Sprite (SVG)      | Original (authored in repo)        | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/sprites/symbol-j.svg`        | `timber-rush` | Sprite (SVG)      | Original (authored in repo)        | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/sprites/symbol-k.svg`        | `timber-rush` | Sprite (SVG)      | Original (authored in repo)        | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/sprites/symbol-pine.svg`     | `timber-rush` | Sprite (SVG)      | Original (authored in repo)        | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/sprites/symbol-q.svg`        | `timber-rush` | Sprite (SVG)      | Original (authored in repo)        | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/sprites/symbol-saw.svg`      | `timber-rush` | Sprite (SVG)      | Original (authored in repo)        | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/sprites/symbol-scatter.svg`  | `timber-rush` | Sprite (SVG)      | Original (authored in repo)        | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/sprites/symbol-wild.svg`     | `timber-rush` | Sprite (SVG)      | Original (authored in repo)        | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/sprites/wood-chip.svg`       | `timber-rush` | Sprite (SVG)      | Original (authored in repo)        | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/audio/ambience.mp3`          | `timber-rush` | Audio (MP3)       | Original (synthesized with ffmpeg) | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/audio/ambience.webm`         | `timber-rush` | Audio (Opus WebM) | Original (synthesized with ffmpeg) | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/audio/free-spins-end.mp3`    | `timber-rush` | Audio (MP3)       | Original (synthesized with ffmpeg) | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/audio/free-spins-end.webm`   | `timber-rush` | Audio (Opus WebM) | Original (synthesized with ffmpeg) | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/audio/free-spins-start.mp3`  | `timber-rush` | Audio (MP3)       | Original (synthesized with ffmpeg) | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/audio/free-spins-start.webm` | `timber-rush` | Audio (Opus WebM) | Original (synthesized with ffmpeg) | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/audio/reel-stop.mp3`         | `timber-rush` | Audio (MP3)       | Original (synthesized with ffmpeg) | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/audio/reel-stop.webm`        | `timber-rush` | Audio (Opus WebM) | Original (synthesized with ffmpeg) | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/audio/spin-start.mp3`        | `timber-rush` | Audio (MP3)       | Original (synthesized with ffmpeg) | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/audio/spin-start.webm`       | `timber-rush` | Audio (Opus WebM) | Original (synthesized with ffmpeg) | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/audio/wild-chop.mp3`         | `timber-rush` | Audio (MP3)       | Original (synthesized with ffmpeg) | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/audio/wild-chop.webm`        | `timber-rush` | Audio (Opus WebM) | Original (synthesized with ffmpeg) | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/audio/win.mp3`               | `timber-rush` | Audio (MP3)       | Original (synthesized with ffmpeg) | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/audio/win.webm`              | `timber-rush` | Audio (Opus WebM) | Original (synthesized with ffmpeg) | CC0     | LeJuhas     |
