# TURBOVERSE Lite project status

## Playable prototype

- First playable milestone: procedural sports car; scrolling asphalt, gravel
  and scenery; gentle bends and width changes; responsive steering, acceleration
  and braking; arrows/QAOP layouts; three distinct enemy cars and simple AI.
- Combat milestone: pooled forward projectiles, continuous firing with cooldown,
  1×/2×/4×/8× patterns, visible F/S/+ pickups, speed cap 4×, 10-second shield,
  collision damage, enemy destruction, distance/bonus scoring, and restart.
- Polish milestone: real and sci-fi worlds with lighting, scenery, road and
  palette changes; world-switch ripple; pickup bubbles; explosions; physical
  finish line; confetti capped at two seconds; original synthesized audio.
- The race ends at 60 seconds or 100% damage. Game Over / Level Complete show
  the final score and restart button. No campaign, VR, or mobile-specific
  controls were added.

## Verification

- Run `npm install`, `npm run typecheck`, `npm run lint`, `npm run test`,
  `npm run format:check`, and `npm run build` from this directory.
- The tests cover movement, acceleration, braking, enemy spawning, shooting and
  cooldown, enemy destruction, pickup caps and scoring, shield expiry, collision
  damage, frame-rate independence, world switching, finish and restart. All 12
  tests pass.
- The dev game was opened in integrated Chromium; Play, QAOP, held firing,
  world switching, HUD score updates and WebGL rendering were exercised. A
  full race reached LEVEL COMPLETE at 60 seconds and Restart reset the HUD.
- Vite emits an informational Three.js bundle-size warning; production source
  maps are enabled. npm audit reported zero vulnerabilities.
- Chrome and Safari are installed on this Mac. Edge and Firefox were not found;
  separate manual runs in those browsers and Safari are outstanding.

## Environment and Git

- macOS 27.3.1 (arm64); Homebrew 7.0.21; Git 2.54.0; VS Code 1.151.1.
- Existing Node 22.14.0 LTS and npm 10.9.2; no global npm dependencies added.
- TypeScript 5.9.3, Vite 7.3.8, Three.js 0.188.0, ESLint 10.9.1,
  TypeScript ESLint 8.77.0, and Prettier 3.10.3. The minimatch override is
  11.0.23 for security and Node 22.14 compatibility.
- GitHub Copilot 1.388.0, bundled Copilot Chat 0.79.0, ESLint and Prettier
  extensions are available; TypeScript language support is built in.
- No remote was configured and nothing was pushed. Confirm a target repository
  before adding a remote or pushing.

## Smallest next development task

Playtest the finished prototype and tune collision difficulty or steering feel
only if feedback calls for it. No additional features were started.
