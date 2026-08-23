# Nebula Strike — 2D Space Shooter

A fast-paced, polished HTML5 Canvas space shooter built with vanilla JavaScript, CSS, and the Web Audio API. No frameworks, no external assets, no backend — runs entirely in the browser.

![Gameplay](https://img.shields.io/badge/status-playable-brightgreen) ![Tech](https://img.shields.io/badge/tech-canvas%2Bjs-blue) ![License](https://img.shields.io/badge/license-MIT-lightgrey)

## Features

- **Fast-paced shooting** with player bullets, enemy bullets, and homing dives
- **5 enemy types** with distinct movement patterns and health:
  - `Scout` — straight descent, fragile
  - `Fighter` — sine-wave weaving
  - `Zigzag` — erratic side-to-side
  - `Tank` — heavy armor, slow, big explosion
  - `Diver` — kamikaze dive toward the player
- **4 power-ups** (drop from destroyed enemies):
  - **Rapid Fire** — faster shooting
  - **Multi-Shot** — 5-way spread
  - **Shield** — temporary invulnerability
  - **Health** — restores 40 HP
- **Full game loop**: start screen, pause, restart, game-over screen
- **Score, high score (saved in localStorage), level indicator, kill counter**
- **Increasing difficulty**: enemy count, speed, health, and fire rate scale with level
- **Juice**: particles, explosions, screen shake, damage flash, engine glow, animated starfield with nebula, synthesized sound effects
- **Smooth on low-end phones**: capped devicePixelRatio, object pooling for particles, fixed-timestep delta clamping

## Controls

### Desktop
| Action | Keys |
|--------|------|
| Move | `W A S D` or `↑ ↓ ← →` |
| Fire | `Space` or click/hold **mouse** |
| Pause | `P` or `Esc` |
| Restart | `R` |
| Mute | `M` |

### Mobile / Touch
- **Drag anywhere** on the game area to move your ship (auto-fires while touching)
- Tap the on-screen **FIRE** button to shoot continuously

## How to Run

There are no dependencies and no build step. Just open the game in any modern browser.

### Option 1 — Open directly
Double-click `index.html` and it runs immediately in your browser.

### Option 2 — Local server (recommended)
```bash
# from the project root
python3 -m http.server 8080
```
Then open <http://localhost:8080> in your browser.

Or with Node:
```bash
npx serve .
```

### Option 3 — Just run it
Open the live hosted version (if you've deployed the repo to GitHub Pages, the URL is listed under the repo's Settings → Pages).

## Project Structure

```
.
├── index.html        # Game markup, screens, and HUD
├── css/
│   └── style.css     # Responsive, modern UI styling
├── js/
│   ├── audio.js      # Synthesized sound effects (Web Audio API)
│   ├── particles.js  # Pooled particle system
│   └── game.js       # Main game engine (loop, entities, physics, input)
└── README.md
```

## Technical Notes

- The game uses a **fixed logical resolution** (480×720) that scales to fit the viewport, with `devicePixelRatio` capped at 2 for performance.
- **Object pooling** keeps particle counts bounded for smooth performance on low-end devices.
- Sound effects are **synthesized in real time** with the Web Audio API — no audio files to load.
- High score is persisted with `localStorage` (no backend).

## Compatibility

Works in Chrome, Firefox, Safari, and Edge on desktop and mobile. Requires a browser with Canvas 2D, Web Audio API, and `localStorage`.

## License

MIT — free to use, modify, and distribute.
