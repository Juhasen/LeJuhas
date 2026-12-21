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

| File                                                           | Game            | Type              | Source                                          | License | Attribution |
| -------------------------------------------------------------- | --------------- | ----------------- | ----------------------------------------------- | ------- | ----------- |
| `src/pixi/assets/demo-chip.svg`                                | `_pixi-demo`    | Sprite (SVG)      | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/sprites/sapphire.svg`          | `crown-cascade` | Sprite (SVG)      | AI-generated for LeJuhas (SVG authored in repo) | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/sprites/emerald.svg`           | `crown-cascade` | Sprite (SVG)      | AI-generated for LeJuhas (SVG authored in repo) | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/sprites/ruby.svg`              | `crown-cascade` | Sprite (SVG)      | AI-generated for LeJuhas (SVG authored in repo) | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/sprites/amethyst.svg`          | `crown-cascade` | Sprite (SVG)      | AI-generated for LeJuhas (SVG authored in repo) | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/sprites/goblet.svg`            | `crown-cascade` | Sprite (SVG)      | AI-generated for LeJuhas (SVG authored in repo) | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/sprites/ring.svg`              | `crown-cascade` | Sprite (SVG)      | AI-generated for LeJuhas (SVG authored in repo) | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/sprites/scepter.svg`           | `crown-cascade` | Sprite (SVG)      | AI-generated for LeJuhas (SVG authored in repo) | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/sprites/crown.svg`             | `crown-cascade` | Sprite (SVG)      | AI-generated for LeJuhas (SVG authored in repo) | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/sprites/palace-background.svg` | `crown-cascade` | Sprite (SVG)      | AI-generated for LeJuhas (SVG authored in repo) | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/sprites/sparkle.svg`           | `crown-cascade` | Sprite (SVG)      | AI-generated for LeJuhas (SVG authored in repo) | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/audio/spin.webm`               | `crown-cascade` | Audio             | Synthesised for LeJuhas with ffmpeg             | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/audio/spin.mp3`                | `crown-cascade` | Audio             | Synthesised for LeJuhas with ffmpeg             | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/audio/land.webm`               | `crown-cascade` | Audio             | Synthesised for LeJuhas with ffmpeg             | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/audio/land.mp3`                | `crown-cascade` | Audio             | Synthesised for LeJuhas with ffmpeg             | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/audio/chime.webm`              | `crown-cascade` | Audio sprite      | Synthesised for LeJuhas with ffmpeg             | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/audio/chime.mp3`               | `crown-cascade` | Audio sprite      | Synthesised for LeJuhas with ffmpeg             | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/audio/spot.webm`               | `crown-cascade` | Audio             | Synthesised for LeJuhas with ffmpeg             | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/audio/spot.mp3`                | `crown-cascade` | Audio             | Synthesised for LeJuhas with ffmpeg             | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/audio/win.webm`                | `crown-cascade` | Audio             | Synthesised for LeJuhas with ffmpeg             | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/audio/win.mp3`                 | `crown-cascade` | Audio             | Synthesised for LeJuhas with ffmpeg             | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/audio/fanfare.webm`            | `crown-cascade` | Audio             | Synthesised for LeJuhas with ffmpeg             | CC0     | LeJuhas     |
| `src/games/crown-cascade/assets/audio/fanfare.mp3`             | `crown-cascade` | Audio             | Synthesised for LeJuhas with ffmpeg             | CC0     | LeJuhas     |
| `src/games/gold-vault/assets/sprites/vault-bg.webp`            | `gold-vault`    | Sprite (WebP)     | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/gold-vault/assets/sprites/vault-bonus-bg.webp`      | `gold-vault`    | Sprite (WebP)     | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/gold-vault/assets/sprites/vault-lock-frame.webp`    | `gold-vault`    | Sprite (WebP)     | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/gold-vault/assets/sprites/gold-spark.webp`          | `gold-vault`    | Sprite (WebP)     | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/gold-vault/assets/sprites/sym-j.webp`               | `gold-vault`    | Sprite (WebP)     | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/gold-vault/assets/sprites/sym-q.webp`               | `gold-vault`    | Sprite (WebP)     | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/gold-vault/assets/sprites/sym-k.webp`               | `gold-vault`    | Sprite (WebP)     | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/gold-vault/assets/sprites/sym-a.webp`               | `gold-vault`    | Sprite (WebP)     | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/gold-vault/assets/sprites/sym-cash.webp`            | `gold-vault`    | Sprite (WebP)     | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/gold-vault/assets/sprites/sym-key.webp`             | `gold-vault`    | Sprite (WebP)     | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/gold-vault/assets/sprites/sym-bag.webp`             | `gold-vault`    | Sprite (WebP)     | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/gold-vault/assets/sprites/sym-diamond.webp`         | `gold-vault`    | Sprite (WebP)     | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/gold-vault/assets/sprites/coin-cash.webp`           | `gold-vault`    | Sprite (WebP)     | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/gold-vault/assets/sprites/coin-mini.webp`           | `gold-vault`    | Sprite (WebP)     | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/gold-vault/assets/sprites/coin-minor.webp`          | `gold-vault`    | Sprite (WebP)     | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/gold-vault/assets/sprites/coin-major.webp`          | `gold-vault`    | Sprite (WebP)     | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/gold-vault/assets/audio/spin-start.ogg`             | `gold-vault`    | Audio (Opus/OGG)  | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/gold-vault/assets/audio/spin-start.mp3`             | `gold-vault`    | Audio (MP3)       | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/gold-vault/assets/audio/reel-stop.ogg`              | `gold-vault`    | Audio (Opus/OGG)  | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/gold-vault/assets/audio/reel-stop.mp3`              | `gold-vault`    | Audio (MP3)       | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/gold-vault/assets/audio/payline-win.ogg`            | `gold-vault`    | Audio (Opus/OGG)  | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/gold-vault/assets/audio/payline-win.mp3`            | `gold-vault`    | Audio (MP3)       | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/gold-vault/assets/audio/bonus-trigger.ogg`          | `gold-vault`    | Audio (Opus/OGG)  | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/gold-vault/assets/audio/bonus-trigger.mp3`          | `gold-vault`    | Audio (MP3)       | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/gold-vault/assets/audio/respin-start.ogg`           | `gold-vault`    | Audio (Opus/OGG)  | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/gold-vault/assets/audio/respin-start.mp3`           | `gold-vault`    | Audio (MP3)       | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/gold-vault/assets/audio/coin-lock.ogg`              | `gold-vault`    | Audio (Opus/OGG)  | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/gold-vault/assets/audio/coin-lock.mp3`              | `gold-vault`    | Audio (MP3)       | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/gold-vault/assets/audio/jackpot-reveal.ogg`         | `gold-vault`    | Audio (Opus/OGG)  | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/gold-vault/assets/audio/jackpot-reveal.mp3`         | `gold-vault`    | Audio (MP3)       | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/sprites/forest-day.svg`          | `timber-rush`   | Sprite (SVG)      | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/sprites/forest-dusk.svg`         | `timber-rush`   | Sprite (SVG)      | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/sprites/leaf.svg`                | `timber-rush`   | Sprite (SVG)      | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/sprites/reel-frame.svg`          | `timber-rush`   | Sprite (SVG)      | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/sprites/symbol-a.svg`            | `timber-rush`   | Sprite (SVG)      | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/sprites/symbol-axe.svg`          | `timber-rush`   | Sprite (SVG)      | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/sprites/symbol-bear.svg`         | `timber-rush`   | Sprite (SVG)      | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/sprites/symbol-j.svg`            | `timber-rush`   | Sprite (SVG)      | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/sprites/symbol-k.svg`            | `timber-rush`   | Sprite (SVG)      | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/sprites/symbol-pine.svg`         | `timber-rush`   | Sprite (SVG)      | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/sprites/symbol-q.svg`            | `timber-rush`   | Sprite (SVG)      | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/sprites/symbol-saw.svg`          | `timber-rush`   | Sprite (SVG)      | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/sprites/symbol-scatter.svg`      | `timber-rush`   | Sprite (SVG)      | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/sprites/symbol-wild.svg`         | `timber-rush`   | Sprite (SVG)      | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/sprites/wood-chip.svg`           | `timber-rush`   | Sprite (SVG)      | Original (authored in repo)                     | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/audio/ambience.mp3`              | `timber-rush`   | Audio (MP3)       | Original (synthesized with ffmpeg)              | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/audio/ambience.webm`             | `timber-rush`   | Audio (Opus WebM) | Original (synthesized with ffmpeg)              | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/audio/free-spins-end.mp3`        | `timber-rush`   | Audio (MP3)       | Original (synthesized with ffmpeg)              | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/audio/free-spins-end.webm`       | `timber-rush`   | Audio (Opus WebM) | Original (synthesized with ffmpeg)              | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/audio/free-spins-start.mp3`      | `timber-rush`   | Audio (MP3)       | Original (synthesized with ffmpeg)              | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/audio/free-spins-start.webm`     | `timber-rush`   | Audio (Opus WebM) | Original (synthesized with ffmpeg)              | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/audio/reel-stop.mp3`             | `timber-rush`   | Audio (MP3)       | Original (synthesized with ffmpeg)              | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/audio/reel-stop.webm`            | `timber-rush`   | Audio (Opus WebM) | Original (synthesized with ffmpeg)              | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/audio/spin-start.mp3`            | `timber-rush`   | Audio (MP3)       | Original (synthesized with ffmpeg)              | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/audio/spin-start.webm`           | `timber-rush`   | Audio (Opus WebM) | Original (synthesized with ffmpeg)              | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/audio/wild-chop.mp3`             | `timber-rush`   | Audio (MP3)       | Original (synthesized with ffmpeg)              | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/audio/wild-chop.webm`            | `timber-rush`   | Audio (Opus WebM) | Original (synthesized with ffmpeg)              | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/audio/win.mp3`                   | `timber-rush`   | Audio (MP3)       | Original (synthesized with ffmpeg)              | CC0     | LeJuhas     |
| `src/games/timber-rush/assets/audio/win.webm`                  | `timber-rush`   | Audio (Opus WebM) | Original (synthesized with ffmpeg)              | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/sprites/bar.svg`                | `slot-machine`  | Sprite (SVG)      | AI-generated for this project                   | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/sprites/bell.svg`               | `slot-machine`  | Sprite (SVG)      | AI-generated for this project                   | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/sprites/cabinet.svg`            | `slot-machine`  | Sprite (SVG)      | AI-generated for this project                   | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/sprites/cherry.svg`             | `slot-machine`  | Sprite (SVG)      | AI-generated for this project                   | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/sprites/coin.svg`               | `slot-machine`  | Sprite (SVG)      | AI-generated for this project                   | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/sprites/diamond.svg`            | `slot-machine`  | Sprite (SVG)      | AI-generated for this project                   | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/sprites/grape.svg`              | `slot-machine`  | Sprite (SVG)      | AI-generated for this project                   | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/sprites/lemon.svg`              | `slot-machine`  | Sprite (SVG)      | AI-generated for this project                   | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/sprites/seven.svg`              | `slot-machine`  | Sprite (SVG)      | AI-generated for this project                   | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/sprites/spark.svg`              | `slot-machine`  | Sprite (SVG)      | AI-generated for this project                   | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/audio/coin-payout.webm`         | `slot-machine`  | Audio (webm)      | Synthesized in repo (ffmpeg aevalsrc)           | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/audio/coin-payout.mp3`          | `slot-machine`  | Audio (mp3)       | Synthesized in repo (ffmpeg aevalsrc)           | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/audio/reel-spin.webm`           | `slot-machine`  | Audio (webm)      | Synthesized in repo (ffmpeg aevalsrc)           | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/audio/reel-spin.mp3`            | `slot-machine`  | Audio (mp3)       | Synthesized in repo (ffmpeg aevalsrc)           | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/audio/reel-stop.webm`           | `slot-machine`  | Audio (webm)      | Synthesized in repo (ffmpeg aevalsrc)           | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/audio/reel-stop.mp3`            | `slot-machine`  | Audio (mp3)       | Synthesized in repo (ffmpeg aevalsrc)           | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/audio/win-bell.webm`            | `slot-machine`  | Audio (webm)      | Synthesized in repo (ffmpeg aevalsrc)           | CC0     | LeJuhas     |
| `src/games/slot-machine/assets/audio/win-bell.mp3`             | `slot-machine`  | Audio (mp3)       | Synthesized in repo (ffmpeg aevalsrc)           | CC0     | LeJuhas     |
