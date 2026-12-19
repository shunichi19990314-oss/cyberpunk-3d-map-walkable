# Cyberpunk — Night City 3D

**Live demo:** https://cyberpunk-3d-map-walkable.onrender.com

A first-person open-world exploration prototype built on the existing NEO TOKYO / Night City-inspired React + Three.js city. It preserves the procedural city, six districts, named landmarks, interiors, pedestrian actors, traffic, and original walking system, then adds a title screen, missions, data-signal scanning, a drivable vehicle, and an in-game minimap HUD.

![NEO TOKYO](src/assets/city.webp)

## Gameplay

- **First-person exploration** — WASD movement, mouse look, sprint, and jump.
- **Signal scanning** — reach the beacon, locate two glowing data signals, aim at them and left-click or press F nearby to scan and collect them.
- **Vehicle driving** — approach the highlighted car and press E to enter; drive with WASD and press E to exit. Shift boosts.
- **Mission sequence** — explore the nearby street, collect two data signals, secure the vehicle and drive at least 55 metres, then reach the next waypoint.
- **HUD** — network sync, scan progress, district, objective distance, minimap, vehicle prompt, and speed.

## Controls

| Input | Action |
| --- | --- |
| WASD | Walk / drive |
| Mouse | Look around |
| Shift | Sprint / vehicle boost |
| Space | Jump |
| Left click / F | Scan a data signal |
| E | Enter / exit the highlighted vehicle |
| R | Restart the mission |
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
