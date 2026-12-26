# TURBO VERSE LITE

An original top-down 3D arcade combat racer. This is a first playable
prototype: ten 90-second levels, with no VR, mobile-specific
controls, external services, or paid assets.

## Play locally

```bash
npm install
npm run dev
```

Open <http://127.0.0.1:5173/> and press **RACE**. Vite binds to localhost; if
the port is occupied, use `npm run dev -- --port 5174`. Keep the terminal open
while playing and press Ctrl+C to stop the server.

| Action             | Arrows       | QAOP  |
| ------------------ | ------------ | ----- |
| Steer left / right | Left / Right | O / P |
| Accelerate         | Up           | Q     |
| Brake              | Down         | A     |
| Fire (hold)        | Space        | Space |

Use **CONTROLS** in the HUD to switch layouts. Marked junctions switch between real and sci-fi according to
whether you drive straight or take the signed branch. Each fixed level takes
180 seconds (three minutes) at normal speed; acceleration and speed pickups cover it faster.
The game ends at 100% damage; press **RETRY LEVEL** to retry, or **NEXT LEVEL** after completing a
level. The canvas fills the screen on desktop
and portrait mobile-sized screens. Mobile has a joystick and fire button;
the steering-wheel Controls icon opens handedness and keyboard settings.
The trophy icon at the top right opens the leaderboard.
Click **RACE** to open a level selector and try any of the ten levels.
Damage, speed and fire boosts
carry between completed campaign levels.
Press **Escape** during a race to pause and choose Resume or Exit Race.
The selector shows circular track previews with short track/weather notes.
Gameplay projects each preview's route into the visible road, including bends,
split branches and roadside objects.
Tracks split from level 3, narrow progressively, and wrap over/under from
level 5; level 10 keeps two lanes per wrapped route. Barriers prevent leaving
the branch and add damage on contact.

- Destroy enemy cars: 10 points. Collect a pickup: 50 points. Distance also
  earns points; sustained acceleration increases the scoring rate and braking
  reduces it.
- The blue bullet fan doubles firepower to 2×, 4× and 8×. The green lightning
  bolt increases speed by 0.5× each pickup, up to 5× in eight upgrades. **+** (cyan) grants a 10-second collision shield.
  **B** (gold) appears on the outer lane at wide points and awards 150 points.
  Fire boosts last 10 seconds each and drop one tier as they expire. Collect at
  least 80% of encountered fire pickups to lock ×8 while you maintain that rate.
  Fire pickups are 30% less frequent across the campaign; ammo drops are also
  reduced by about 30%.
  The top HUD meters start empty at ×1: speed fills over eight upgrades, and
  fire fills over its three doubling upgrades. Pickup freshness fades slowly
  in the speed meter; held speed is unchanged. Fire drains as boosts expire
  and stays full when locked.
- Road bends pull the car sideways. Going off-road reduces grip; a full crash
  adds 20% damage, briefly recovers at the same road position, halves speed and firepower
  (minimum ×1), and keeps the score and race time.
- Junctions open onto short side roads labeled REAL or SCI-FI. Bridge jumps
  now require 3×/4× speed thresholds and held acceleration through takeoff and
  landing; 4× also clears a 3× jump. Insufficient speed or released acceleration
  lands the car in the surface instead of ending the run.
  Speed pickups are placed generously before each jump. Roadside and HUD
  warnings appear early, and the approach briefly slows down to give you time
  to react. Water, sand and gravel fill the gaps and short landing zones;
  insufficient speed lands in the surface instead of causing a fatal hole.
  Water slows and slides most, sand drags and drifts, and gravel gives firmer grip.
- World transitions use overhead signs that label only the lane changing
  between REAL and SCI-FI. Sci-fi keeps the neon road and hard shoulder but
  replaces the landscape with an original procedural nebula, floating buildings,
  and floating tree islands lit by vertical neon strips.
- Wide road sections reward risky outer-lane driving with bonus points; steer
  back toward the center before the road narrows. Width changes are visual only;
  there are no widening or narrowing warning signs. The only scheduled powerups
  are speed (a single lightning bolt) and fire (a semicircle of bullets).
- The default road has four lanes. Enemies can fire from ahead or behind;
  their red rounds have amber glows and can be dodged or blocked by a shield.
  Shots travel straight from their launch point instead of bending with the road.
  Shots and dropped ammo show larger glowing red warning icons.
- Levels progress from plain road (1), small ×1 jumps (2), ×2 jumps (3),
  ×4 jumps and gravel (4), longer jumps and sharper bends (5), snow and
  possible 360-degree spins (6), then increasingly difficult combinations
  through level 10. Scores carry across levels.
- Cars use rounded procedural bodies, glass cabins and detailed wheels. The
  road and scenery use original procedural textures, softer lighting and
  immediate contact shadows. Procedural reflections, underglow, headlight halos
  and glowing road edges add detail; mobile uses adaptive resolution and shadows.
  A lower rear-view camera shows a longer road and a horizon about 15% down,
  with a fixed sun; shadows disable automatically on slow hardware.
- Hold accelerate for a rear afterburner that grows with speed and destroys
  cars in its flame for 10 points.
- Overall road, enemy and projectile pacing is slowed by 35%, while steering
  remains responsive and pickup spacing preserves progression.
- The optional TOP 10 leaderboard stores only three initials, scores, level reached, and date/time in a
  browser cookie. Codes may use letters and numbers. It asks for consent first; no name, email, tracking, or
  other personal details are stored. Removing cookies or denying consent
  removes access to the leaderboard.
- Destroyed enemies drop bright AMMO crates with a beacon and full-word
  labels; collecting one grants a temporary fire boost and points.
- Each level has a fixed scenery and weather theme, from frost to tropical
  heat, with extra trees, hills, rivers and left-side beaches. Rear opponents
  appear at the far edge to give more reaction time.
- Roadside hay bales, traffic lights and overhead sign posts can be hit for
  extra damage. Off-road crashes and 100% damage use the same large explosion;
  at 100% damage Game Over appears afterward.
- Opponent bullets deal 3% damage, missiles 5%, and mines 8%. Mines travel
  slowly in their lane; missiles are faster and visually distinct.
- The game uses original procedural geometry and synthesized Web Audio
  effects; no external artwork, soundtrack, AI, cloud, or paid API is used.

## Development

Node.js 22.14+ (or a newer supported Node LTS) and npm 10+ are required.
VS Code's built-in TypeScript/JavaScript support and workspace ESLint/Prettier
recommendations are available.

```bash
npm run typecheck
npm run lint
npm run test
npm run format:check
npm run build
npm run preview
```

The build is written to `dist/`; preview opens at <http://127.0.0.1:4173/>.
Use `npm run format` to apply formatting. Vite produces production source
maps. No environment variables are required; `.env.example` documents Vite's
public `VITE_` convention.

- `src/config/game.ts`: gameplay parameters and scoring.
- `src/game/model.ts`: frame-rate-independent gameplay and pooled state.
- `src/player/`, `src/environment/`, `src/effects/`, `src/audio/`: original
  vehicles, worlds, visual effects and sound.
- `src/core/`, `src/input/`: renderer and keyboard controls.
- `tests/`: Node's built-in test runner, without additional test dependencies.

On touch screens, drag the joystick to steer or accelerate/brake; diagonal
movement combines steering with gas or brake. Hold the fire button to shoot.
The fire button can be placed on either side; the choice is saved in a
functional cookie, separate from the optional leaderboard cookie. The Controls
panel lets you choose keyboard or on-screen mode and lists each action.

## GitHub Pages

This is a static game and can be hosted on GitHub Pages without a backend.
The Vite base is relative, so assets work under a repository URL such as
`https://<username>.github.io/<repository>/`.

The existing repository is `wiibloke/turboverselite`. The workflow runs
formatting, TypeScript, ESLint and tests for pull requests and `main`, builds
`dist/`, then deploys `main` to GitHub Pages. It can also be started manually
from the **Actions** tab. After deployment it verifies the live HTML and its
built assets.

GitHub Pages is enabled for the public repository with **GitHub Actions** as
the source. The game is published at
<https://wiibloke.github.io/turboverselite/>. GitHub Pages is public; private
repositories require a plan that supports Pages.

To rerun the live check manually:

```bash
PAGE_URL=https://wiibloke.github.io/turboverselite/ npm run verify:pages
```

Chrome, Edge, Firefox and Safari with WebGL 2 are the browser targets. The
canvas resizes responsively; hardware acceleration is recommended. A
WebGL-unavailable message is shown if rendering cannot start.

See [PROJECT_STATUS.md](PROJECT_STATUS.md) for milestones and verification.
