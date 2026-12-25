# TURBOVERSE Lite

An original browser-based arcade racing game prototype. This repository is a
development foundation only: it displays a procedural Three.js marker and does
not implement gameplay, VR, mobile-specific functionality, or external services.

## Prerequisites

- macOS with Homebrew (optional; no global npm dependencies are required).
- Node.js 22 LTS (22.14 or newer) or a newer supported Node LTS; npm 10 or newer.
- Git and VS Code are recommended. VS Code's built-in JavaScript/TypeScript
  support is used. Recommended extensions are in `.vscode/extensions.json`.

## Getting started

From the project directory:

```bash
npm install
npm run dev
```

Open <http://127.0.0.1:5173/>. Vite binds to localhost and fails explicitly if
the port is in use. Use `npm run dev -- --port 5174` to choose another port.

```bash
npm run typecheck
npm run lint
npm run test
npm run format:check
npm run build
npm run preview
```

The build is written to `dist/`; the preview URL is
<http://127.0.0.1:4173/>. Use `npm run format` to apply formatting. Vite
generates production source maps; `src/` is mapped for browser debugging.
Copy `.env.example` to `.env` only if configuration is later needed; no
variables are required, and Vite's `VITE_` variables are public.

## Structure and assets

- `src/core/`: shared rendering foundation; the empty directories under `src/`
  are reserved for `game`, `player`, `enemies`, `weapons`, `pickups`,
  `environment`, `effects`, `audio`, `ui`, `input`, `config`, and `assets`.
- `public/assets/`: reserved for static files served from the site root.
- `tests/`: Node's built-in test runner tests TypeScript directly; no test
  framework or global dependencies are required.

Only procedural Three.js geometry is used for this prototype. Do not add paid,
unlicensed, or copyrighted game artwork, assets, or existing music/sound
recordings. Keep future artwork and effects original or appropriately licensed.
The project does not call paid APIs, external AI services, or cloud
infrastructure.

Current Chrome, Edge, and Firefox, and Safari where WebGL 2 is supported, are
the browser targets. The canvas responds to viewport resizing. Browser GPU
acceleration is required for Three.js rendering; if it is unavailable, the page
reports an explicit error. The app is not a mobile-specific or VR experience.

See [PROJECT_STATUS.md](PROJECT_STATUS.md) for the setup and verification record.
