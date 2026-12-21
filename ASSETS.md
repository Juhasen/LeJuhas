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

| File                                                           | Game            | Type         | Source                                          | License | Attribution |
| -------------------------------------------------------------- | --------------- | ------------ | ----------------------------------------------- | ------- | ----------- |
| `src/pixi/assets/demo-chip.svg`                                | `_pixi-demo`    | Sprite (SVG) | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/sprites/sapphire.svg`          | `crown-cascade` | Sprite (SVG) | AI-generated for LeJuhas (SVG authored in repo) | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/sprites/emerald.svg`           | `crown-cascade` | Sprite (SVG) | AI-generated for LeJuhas (SVG authored in repo) | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/sprites/ruby.svg`              | `crown-cascade` | Sprite (SVG) | AI-generated for LeJuhas (SVG authored in repo) | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/sprites/amethyst.svg`          | `crown-cascade` | Sprite (SVG) | AI-generated for LeJuhas (SVG authored in repo) | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/sprites/goblet.svg`            | `crown-cascade` | Sprite (SVG) | AI-generated for LeJuhas (SVG authored in repo) | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/sprites/ring.svg`              | `crown-cascade` | Sprite (SVG) | AI-generated for LeJuhas (SVG authored in repo) | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/sprites/scepter.svg`           | `crown-cascade` | Sprite (SVG) | AI-generated for LeJuhas (SVG authored in repo) | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/sprites/crown.svg`             | `crown-cascade` | Sprite (SVG) | AI-generated for LeJuhas (SVG authored in repo) | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/sprites/palace-background.svg` | `crown-cascade` | Sprite (SVG) | AI-generated for LeJuhas (SVG authored in repo) | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/sprites/sparkle.svg`           | `crown-cascade` | Sprite (SVG) | AI-generated for LeJuhas (SVG authored in repo) | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/audio/spin.webm`               | `crown-cascade` | Audio        | Synthesised for LeJuhas with ffmpeg             | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/audio/spin.mp3`                | `crown-cascade` | Audio        | Synthesised for LeJuhas with ffmpeg             | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/audio/land.webm`               | `crown-cascade` | Audio        | Synthesised for LeJuhas with ffmpeg             | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/audio/land.mp3`                | `crown-cascade` | Audio        | Synthesised for LeJuhas with ffmpeg             | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/audio/chime.webm`              | `crown-cascade` | Audio sprite | Synthesised for LeJuhas with ffmpeg             | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/audio/chime.mp3`               | `crown-cascade` | Audio sprite | Synthesised for LeJuhas with ffmpeg             | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/audio/spot.webm`               | `crown-cascade` | Audio        | Synthesised for LeJuhas with ffmpeg             | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/audio/spot.mp3`                | `crown-cascade` | Audio        | Synthesised for LeJuhas with ffmpeg             | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/audio/win.webm`                | `crown-cascade` | Audio        | Synthesised for LeJuhas with ffmpeg             | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/audio/win.mp3`                 | `crown-cascade` | Audio        | Synthesised for LeJuhas with ffmpeg             | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/audio/fanfare.webm`            | `crown-cascade` | Audio        | Synthesised for LeJuhas with ffmpeg             | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/audio/fanfare.mp3`             | `crown-cascade` | Audio        | Synthesised for LeJuhas with ffmpeg             | CC0     | LeJuhas     |
