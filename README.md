# Cyberpunk — Night City 3D

**Live demo:** https://cyberpunk-3d-map-walkable.onrender.com

A first-person open-world action prototype built on the existing NEO TOKYO / Night City-inspired React + Three.js city. It preserves the procedural city, six districts, named landmarks, interiors, pedestrian actors, traffic, and original walking system, then adds a gameplay layer with missions, combat encounters, a drivable vehicle, and a minimap HUD.

![NEO TOKYO](src/assets/city.webp)

## Gameplay

- **First-person exploration** — WASD movement, mouse look, sprint, and jump.
- **Vehicle driving** — approach the highlighted car and press E to enter; drive with WASD and press E to exit. Shift boosts.
- **Combat encounter** — enemies only appear after the initial exploration objective. They approach the player and reduce HP at close range. Aim with the mouse and left-click to shoot; three hits defeat an enemy.
- **Mission sequence** — reach the nearby beacon, defeat two enemies, secure the nearby vehicle and drive at least 55 metres, then reach the next waypoint.
- **HUD** — health, ammunition, reload prompt, district, objective distance, enemy count, minimap, and vehicle speed.

## Controls

| Input | Action |
| --- | --- |
| WASD | Walk / drive |
| Mouse | Look around |
| Shift | Sprint / vehicle boost |
| Space | Jump |
| Left click | Fire during the combat mission |
| E | Enter / exit the highlighted vehicle |
| G | Reload |
| Esc | Release mouse capture; press again to leave the game |
| M | Return to the city map |

## Tech stack

React 19 · TypeScript · Three.js · Vite · Tailwind CSS · Motion

## Run locally

Requires Node `>=22.12 <25`.

```sh
npm ci
npm run dev
npm run typecheck
npm run build
npm run preview
```

A single-file build is available via `npm run build:singlefile`. The project remains a fully static frontend with no game backend.

## Deploy

The existing `render.yaml` configures a Render Static Site. Build with `npm ci && npm run build`, publish `dist/`, and rewrite `/*` to `/index.html`.

## License

[MIT](LICENSE) © 2026 Yuichiro Okano. Third-party dependency and font licenses are collected in [`public/licenses/`](public/licenses/).
