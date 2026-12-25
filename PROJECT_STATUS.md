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
- The race ends at three minutes or 100% damage. Game Over / Level Complete show
  the final score and restart button. No campaign, VR, or mobile-specific
  controls were added.
- Difficulty update: sharper drifting bends, short traversable junctions,
  denser enemy traffic, off-road grip loss and in-place recovery with halved
  power, and three bridge jumps with speed thresholds and crash effects.
- Sustained acceleration raises the distance-score rate; braking reduces it.
  Speed pickups are scheduled by distance, with at least four before each jump.
- Junctions now select real or sci-fi by the lane driven, with signed straight
  and branch routes. Wide sections offer 150-point outer-lane bonuses before
  narrow sections; jumps are longer and require held acceleration as well as
  speed. The canvas uses a responsive 9:16 portrait layout.

## Verification

- Run `npm install`, `npm run typecheck`, `npm run lint`, `npm run test`,
  `npm run format:check`, and `npm run build` from this directory.
- The tests cover movement, acceleration, braking, enemy spawning, shooting and
  cooldown, enemy destruction, pickup caps and scoring, shield expiry, collision
  damage, frame-rate independence, world switching, finish and restart, plus
  sustained scoring, off-road recovery, jump thresholds, pickup spacing and
  physical junction/jump rendering, lane-selected worlds, premium pickups and
  held acceleration for jumps. All 20 tests pass.
- The dev game was opened in integrated Chromium; Play, QAOP, held firing,
  world switching, HUD score updates and WebGL rendering were exercised. A
  full race previously reached LEVEL COMPLETE at 60 seconds and Restart reset
  the HUD; the extended race and hazards are covered by automated tests. The
  three-minute timer and off-road crash/recovery warning were also checked in
  the browser. A 390×844 portrait viewport rendered at 9:16 without horizontal
  overflow.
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
