# TURBO VERSE LITE

An original top-down 3D arcade combat racer. This is a first playable
prototype: ten 180-second levels, with no VR, external services, or paid assets.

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
Mobile has an exit icon immediately left of Damage that opens the same pause
menu.
Open **CONTROLS** for separate Music and Sound effects volume sliders; values
are saved in this browser when changed or when the panel is dismissed. The
panel scrolls to fit the screen; use **CLOSE** or click outside it to dismiss.
With a TV remote, use left/right to adjust a slider and up/down to move between
settings. Racing music is an original four-channel arcade
soundtrack: lead synth, syncopated bass, arpeggio and drums at 144 BPM.
Player shots, enemy bullets, guided missiles and landmines have distinct sounds.
Level completion and Game Over play a short ascending jingle; winning the final
level adds a longer, livelier jingle and large staggered fireworks.
The selector shows circular track previews with short track/weather notes.
Previews map the actual gravel, snow, water and sand sections, split and wrap
branches, start markers and themed scenery to each course.
Gameplay projects each preview's route into the visible road, including bends,
split branches and roadside objects.
Tracks split from level 3, narrow progressively, and wrap over/under from
level 5; level 10 keeps two lanes per wrapped route. Barriers prevent leaving
the branch and add damage on contact.

- Destroy enemy cars: 10 points. Collect a pickup: 50 points. Distance also
  earns points; sustained acceleration increases the scoring rate and braking
  reduces it.
- Enemy cars take one, two or three shots depending on type. Health bars above
  them are not shown; a brief car flash confirms nonfatal hits, and shots use
  their visible path even around corners.
- The supplied bullet-fan artwork doubles firepower to 2×, 4× and 8×. The
  lightning bolt increases speed by 0.5× each pickup, up to 5× in eight upgrades. **+** (cyan) grants a 10-second collision shield.
  **B** (gold) appears on the outer lane at wide points and awards 150 points.
  Fire boosts last 10 seconds each and drop one tier as they expire. Collect at
  least 80% of encountered fire pickups to lock ×8 while you maintain that rate.
  Fire pickups are 30% less frequent across the campaign; ammo drops are also
  reduced by about 30%.
  The top HUD meters start empty at ×1: speed fills over eight upgrades, and
  fire fills over its three doubling upgrades. Pickup freshness fades slowly
  in the speed meter; held speed is unchanged. Fire drains as boosts expire
  and stays full when locked.
- The TURBO pickup appears twice per track, only on long straights. It gives a fixed
  0.7-second, 16× burst with a large rear afterburner, then restores your
  normal speed upgrades. The pickup and top HUD share the supplied REAL/SCI-FI
  artwork, and the HUD meter drains until the burst ends before the next corner.
  Speed, fire and turbo artwork floats above the road ahead of the car and
  faces the camera; the turbo road icon is twice the size of speed and fire.
  Speed and fire timing, pickup lanes and turbo positions vary each run; enemy
  lanes, car types and approach patterns also vary without removing required
  speed upgrades before jumps.
  The bullet, missile and landmine artwork is reserved for enemy fire. Every
  supplied road pickup and enemy-fire graphic switches to its matching REAL or
  SCI-FI version when the active world changes.
- Road bends pull the car sideways. Going off-road reduces grip; a full crash
  adds 20% damage, briefly recovers at the same road position, halves speed and firepower
  (minimum ×1), and keeps the score and race time.
- Junctions open onto short side roads labeled REAL or SCI-FI. Bridge jumps
  now require 3×/4× speed thresholds and held acceleration through takeoff and
  landing; 4× also clears a 3× jump. Insufficient speed or released acceleration
  lands the car in the surface instead of ending the run.
  Speed pickups are placed generously before each jump. Roadside and HUD
  warnings appear early, and the approach briefly slows down to give you time
  to react. Water, sand and gravel fill the gaps and continue flat into landing zones;
  insufficient speed lands in the surface instead of causing a fatal hole.
  Water slows and slides most, sand drags and drifts, and gravel gives firmer grip.
- Every level includes SCI-FI access. Junctions move into safe road gaps when
  splits or jumps occupy their usual positions; HUD hints identify the changing
  lane without showing overhead posts on a route that does not change worlds.
- World transitions use overhead signs that show only REAL or SCI-FI in
  large earthy or neon lettering, positioned in front of the gantry over the
  lane that changes worlds. They appear only when the currently driven route
  changes worlds and disappear after the junction. Crossing between worlds
  sends a short screen-wide ripple through the scene; reduced-motion settings
  use a softer tint instead. Sci-fi keeps the neon road and hard shoulder but
  replaces the landscape with an original procedural nebula, floating buildings,
  and floating tree islands lit by vertical neon strips.
- Wide road sections reward risky outer-lane driving with bonus points; steer
  back toward the center before the road narrows. Width changes are visual only;
  there are no widening or narrowing warning signs. The only scheduled powerups
  are speed (a single lightning bolt), fire (a semicircle of bullets), and
  turbo on qualifying straights.
- The default road has four lanes. Enemies can fire from ahead or behind;
  their supplied bullet/missile artwork has amber glows and can be dodged or blocked by a shield.
  Shots travel straight from their launch point instead of bending with the road.
  Enemy bullets, guided missiles and landmines use their supplied REAL/SCI-FI artwork.
- Levels progress from plain road (1), small ×1 jumps (2), ×2 jumps (3),
  ×4 jumps and gravel (4), longer jumps and sharper bends (5), snow and
  possible 360-degree spins (6), then increasingly difficult combinations
  through level 10. Scores carry across levels. Home on the result screen
  returns to the start screen.
- Cars use rounded procedural bodies, glass cabins and detailed wheels. The
  road and scenery use original procedural textures, softer lighting and
  immediate contact shadows. Procedural reflections, underglow, headlight halos
  and glowing road edges add detail; mobile uses adaptive resolution and shadows.
  SCI-FI keeps the same car body but hides the wheels; sharp left/right
  reversals have a small, quickly recoverable steering inertia.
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
- Destroyed enemies drop supplied bullet, missile and landmine artwork;
  collecting one grants a temporary fire boost and points. The same
  REAL/SCI-FI artwork is used for enemy fire, with guided missiles appearing
  early enough to see and dodge.
- Each level has a fixed scenery and weather theme, from frost to tropical
  heat, with extra trees, hills, rivers and left-side beaches. Rear opponents
  appear at the far edge to give more reaction time.
- Lighting follows each level: mist and rain reduce visibility, golden and
  sunset levels use warm light, and NIGHT RUN is dark with stars, a moon and
  visible player/enemy headlights that illuminate the road.
- REAL mode has intermittent left-side lakes and beaches rather than constant
  water, plus bushes, waterside fences and grazing animals. Roadside scenery
  stays clear of the track and split branches.
- REAL terrain uses grass, sand, gravel or snow textures to match each level.
  The sun stays fixed in world space and moves into or out of view as the road
  turns.
- The road uses detailed aggregate and tire-wear textures with subtle bump
  detail. Real scenery has larger layered trees, rocks, bushes, grass tufts and
  world-anchored terrain; surface patches feather into asphalt and curved bridge
  ramps join the road without flat overlaps. Split roads remain visible through
  their full entry and exit transitions, with continuous curved barriers and
  farther-ahead flyover and bridge markings. The camera shifts farther sideways
  beneath overlapping roads and returns smoothly to center on normal road.
- Roadside hay bales, traffic lights and overhead sign posts can be hit for
  extra damage. Off-road crashes and 100% damage use the same large explosion;
  at 100% damage Game Over appears afterward.
- Opponent bullets deal 2% damage and fire straight from ahead or behind with
  direction-aware relative speed. Guided missiles deal 4% and turn gradually
  toward the player, slowly enough to dodge. Landmines deal 8%, stay fixed to
  the road, and explode when hit.
- The game uses original procedural geometry, supplied pickup/projectile icons
  and synthesized Web Audio effects; no external artwork service, soundtrack,
  AI, cloud, or paid API is used.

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
Mobile browsers prefer on-screen controls. Fire TV and Apple TV remotes are
detected automatically and use remote mode; turn the remote left or right in
Controls to rotate the D-pad mapping. Play/Pause fires, Back pauses, and the
Controls panel shows original diagrams for both remote styles.

## GitHub Pages

This is a static game and can be hosted on GitHub Pages without a backend.
The Vite base is relative, so assets work under a repository URL such as
`https://<username>.github.io/<repository>/`.

The existing repository is `wiibloke/turboverselite`. Every push to `main`
runs formatting, TypeScript, ESLint and tests, builds `dist/`, and publishes
to GitHub Pages. Pull requests targeting `main` run the same checks and build
without publishing. The workflow can also be started manually from **Actions**.
After deployment it verifies the live HTML and its built assets.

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
Narrow viewports zoom the camera out so both hard shoulders and outer lanes
remain visible.

See [PROJECT_STATUS.md](PROJECT_STATUS.md) for milestones and verification.
