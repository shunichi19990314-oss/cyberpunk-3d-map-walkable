# NEO TOKYO — Walkable 3D City Map

**Live demo: https://cyberpunk-3d-map-walkable.onrender.com**

The first-person edition of [NEO TOKYO](https://github.com/shunichi19990314-oss/cyberpunk-3d-map-creation):
drop from the map view down to street level and walk the neon city in your
browser. React + Three.js + custom shaders, fully static, no backend.

![NEO TOKYO](src/assets/city.webp)

## Features

- **First-person walking** — WASD movement with mouse look, minimap and
  compass HUD, street-level storefronts and interiors you can step into
- **Living city** — pedestrian actors, traffic and transport systems,
  six districts with named landmarks
- **Map view** — orbit/zoom overview with guided viewpoints, then descend
  into walk mode anywhere
- **Ambient audio** — procedural soundscape via the Web Audio API
- **Static & fast** — assets served byte-identical with immutable caching

## Tech stack

React 19 · TypeScript · Three.js · Vite · Tailwind CSS · Motion

## Run locally

```sh
npm ci
npm run dev        # development server
npm run build      # production build (dist/)
npm run preview    # serve the production build
npm run typecheck
```

Requires Node `>=22.12 <25` (see `.node-version`). A single-file build is
available via `npm run build:singlefile`.

## Deploy

Ships a `render.yaml` Blueprint for a Render Static Site (CDN-served, no
sleep/cold start). Any static host works: build with
`npm ci && npm run build`, publish `dist/`, SPA rewrite `/*` → `/index.html`.

## License

[MIT](LICENSE) © 2026 Yuichiro Okano. Third-party dependency and font
licenses are collected in [`public/licenses/`](public/licenses/).
