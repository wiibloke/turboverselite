# TURBO VERSE LITE

An original top-down 3D arcade combat racer. This is a first playable
prototype: twenty 180-second levels, with no VR, external services, or paid assets.

## Play locally

```bash
npm install
npm run dev
```

Open <http://127.0.0.1:5173/> and press **RACE**. Vite binds to localhost; if
the port is occupied, use `npm run dev -- --port 5174`. Keep the terminal open
while playing and press Ctrl+C to stop the server.

After 30 seconds without input on the main screen, a random level starts in
autopilot demo mode without waiting for the title music. The demo stops title
music and uses the racing soundtrack and effects. It drives, fires only at aligned enemies and enters available
space bonus zones without failing. Any key, mouse input, touch or controller input returns to the
main screen and ends the demo. Completing one level also returns to the main
screen; after another idle interval, a different random level
starts with a different available camera angle; the removed front-bumper view
is never used.

| Action             | Arrows       | QAOP  |
| ------------------ | ------------ | ----- |
| Steer left / right | Left / Right | O / P |
| Accelerate         | Up           | Q     |
| Brake              | Down         | A     |
| Fire (hold)        | Space        | Space |
| Cycle camera       | C            | C     |

Up accelerates through six gears (1×, 2×, 3×, 4×, 6× and 8×); down brakes.
The car moves slightly forward as speed builds and back when braking or losing
speed after an impact. Collisions and enemy fire drop gears according to severity.
Hold accelerate to move and shift gears; releasing it coasts to a stop.
There is no acceleration assist. Steering assist defaults to Off; Low, Medium
and High provide at most 5%, 10% and 15% assistance near the road edge.

Camera views cycle from almost top-down to close behind (default), and
steering wheel. Camera changes ease smoothly; the steering-wheel view includes
a live speedometer, damage and fire needle dials, and a wheel that follows your steering.
Gamepads are detected automatically: the left stick steers, LB/L1 accelerates, RB/R1
brakes, A/Cross fires, X/Square changes camera, and Start/Back pauses. Meta Quest
touch controllers use the thumbstick to steer, left trigger to accelerate, right trigger to brake,
A/X to fire and B/Y to change camera. The D-pad navigates menus, including level selection and results; A/Cross selects. Escape or Pause opens the menu; open
Settings to toggle Window/Full Screen directly.
In menus, the right stick moves an on-screen mouse pointer; press R3 or A/Cross
to click. The left stick also moves the pointer in menus. Open Settings and click
an action, then press a keyboard key, TV remote key, or controller button/stick
direction to rebind it. Bindings are saved in this browser; Reset Controls restores defaults.
Controls, keyboard layout, camera preference, graphics, audio volumes and
steering assistance are remembered in browser cookies.

The main screen attempts to play the supplied 30-second theme immediately. If
the browser blocks audible autoplay, it starts silently and shows **ENABLE
MUSIC**; the first tap, click or key press unmutes and restarts the theme from
the beginning. This applies on mobile and desktop.

Use **CONTROLS** in the HUD to switch layouts. Marked junctions switch between real and sci-fi according to
whether you drive straight or take the signed branch. Each fixed level has a
180-second (three-minute) target; acceleration and speed pickups cover it faster.
Track and race traffic move 15% slower overall without changing the speed gauges or mini-game pace.
At level completion, each second faster than the target awards 10 points; each
second slower deducts 10. The result counts remaining seconds down and points
up, and the race timer shows the actual time remaining against the target.
The game ends at 100% damage; press **RETRY LEVEL** to retry, or **NEXT LEVEL** after completing a
level. Completion docks the result on the left and previews the next course on
the right in equal halves; select it to continue. Game Over and final campaign
completion center the result alone. Scores show how many levels were played in that run, even when
starting from a later unlocked level. The canvas fills the screen on desktop
and portrait mobile-sized screens. Mobile has a joystick and fire button;
touch controls are the default, and double-tap zoom is disabled without
disabling pinch zoom. The steering-wheel Settings icon opens handedness and keyboard settings.
The trophy icon at the top right opens the leaderboard.
Click **RACE** to open a level selector and try any of the twenty levels.
Level cards summarize terrain and weather; open a card for detailed course features.
Damage, speed and fire boosts
carry between completed campaign levels.
Press **Escape** during a race or select the pause icon at the top left to choose Resume or Exit Race.
Open **CONTROLS** for separate In-game music, Intro music and Sound effects volume sliders; values
are saved in this browser when changed or when the panel is dismissed. The
panel scrolls to fit the screen; use **CLOSE** or click outside it to dismiss.
With a TV remote, use left/right to adjust a slider and up/down to move between
settings. Racing uses eight supplied tracks: First (levels 1–5), Middle
(6–10), Nearing End (11–15), and Final (16–20), alternating each pair.
They are stereo MP3s at 32 kHz with a 256 kbps maximum, variable bitrate
to save space. The underground mini-game adds echo; the space mini-game adds reverb.
Player shots, enemy bullets, guided missiles, landmines, collisions and enemy
destruction use layered, distinct sounds.
Level completion and Game Over play a short ascending jingle; winning the final
level adds a longer, livelier jingle and large staggered fireworks.
The selector shows circular track previews with short track/weather notes.
Previews map the actual gravel, snow, water and sand sections, split and wrap
branches, start markers and themed scenery to each course. The level list
scrolls independently so Close stays visible on mobile. Select a level to zoom
its whole track into a tightly framed full-screen overview with representative
surrounding scenery and bonus markers; choose **PLAY** to race or **PREVIEW**
to run that level’s demo. The orange-and-green funnel and car marker
identifies the Tunnel Breaker pickup in every preview, including the level
selector and next-level card.
Gameplay projects each preview's route into the visible road, including bends,
split branches and roadside objects. Every level begins with a short straight
opening before its first corner. The physical finish gantry and road label read
**FINISH!**, or **CONGRATULATIONS** on the final level; the overhead sign uses
the same canvas-rendered style as world transitions and includes confetti.
Tracks split from level 3, narrow progressively, and wrap over/under from
level 5; level 7 onward keeps two lanes per ordinary wrapped route. Barriers prevent leaving
the branch and add damage on contact. Single feature roads keep the full road
width through their approach and exit before narrowing to their own lane count.
Wrapped upper roads stay solid when the camera is below them; higher views fade
the overlapping surface only when it would otherwise hide the car.
From level 8, selected split roads become a single four-lane REAL tunnel or
two-lane SCI-FI flyover; from level 15, all three split sections can feature them.
Levels 3, 7, 11, 15 and 19 also have a REAL tunnel at the first split for the
optional Tunnel Breaker bonus; all these tunnels are four lanes wide.
Tunnels have textured stone walls, raised concrete panels and ribs, and a high
stone ceiling, occasional ceiling lights, and spaced ventilation fans; the sun
and sky clouds are hidden inside.
Split and tunnel lane dashes continue across the visible road, and tunnel
lights are spaced through the approach, core and exit.
Repeated wall hits cost 8 damage points. Flyovers
are much higher, have no railings, and falling off immediately costs 35 damage
points; the car falls outward toward the side it leaves. The camera smoothly pans down behind the car before either feature and
returns afterward, including in demo mode; tunnel cameras stay low until they
clear the portals, and the top-down camera keeps its distance on narrow screens
while zooming back out. The steering-wheel view keeps its normal framing
in tunnels. Flyover and tunnel world changes happen under their portal
signs; signed junctions outside the feature still honor the selected route.
The destination landscape and road are visible immediately behind each
overhead world sign while the current world remains in front of it.
Adjacent feature windows share a boundary
instead of overlapping, so world changes stay stable across all levels.

- **Tunnel Breaker**: collect the large, orange/green TURBO pickup in the signed
  left or right lane inside the tunnel to
  enter a hyperspeed transition into a straight, six-lane underground road.
  Roadside BONUS! / TUNNEL BREAKER signs point toward the pickup lane without
  obstructing the low tunnel ceiling.
  The car stays above the road surface through entry, play and return.
  The tunnel roof, lights and stone walls continue through the entry and return
  zoom; the camera stays low until it reaches the arena, then rises smoothly.
  Hyperspeed uses a clear chase framing above the road, even from the steering
  wheel, and hides the cockpit until it returns to normal racing.
  A glowing portal sweeps past the car as the tunnel and arena visibly morph
  into one another, in both directions.
  On exit it stays above the arena before lowering back into the clear tunnel
  while the road continues forward. Glowing crystals and rock formations
  surround the underground track; wall details and stone textures scroll with the road.
  Steer to collect eight sequences of ten cars in the glowing funnel in
  front of your car; no firing is needed. Converging circles and moving lights
  draw nearby cars toward its center. Early levels use a wider funnel and slower,
  gentler approaches; later levels narrow the funnel and bring faster, wider,
  more erratic weaving patterns. Earned bonuses are shown at the top; sequence
  names and hit counts are not shown. Cars arrive quickly with short gaps between
  sequences. The entry hyperspeed lasts about twice as long.
  Each collected car awards 10 points, each complete sequence
  awards 100, and collecting all eight sequences without a miss awards 1,000
  extra. The road and surrounding scenery travel at half the previous boost speed.
  The cavern surrounds the arena with a stone ceiling, hanging stalactites, rocks, stalagmites, water pools,
  crystals and old underground relics. The road and cavern share one continuous base ground.
  Approaching cars fire back; three hits end the bonus and return through the
  forward hyperspeed tunnel with a spin. Later levels fire sooner and faster.
  Completing the bonus clears damage; if damage is already zero it grants a
  fire boost. Missing the pickup simply continues the race.
  The level selector marks the bonus pickup in orange and green.

Enemy bullets and missiles use small 3D projectiles with trails; their size and
glow are reduced further in the steering-wheel camera. Landmines retain their
distinct ground-level artwork.

- Every fourth level (4, 8, 12, 16 and 20) has a SCI-FI flyover launch ramp.
  The road drops quickly and bends upward into a TURBO pickup. Hit it to launch
  into a top-down space battle; miss it to jump back onto the road normally.
  The pickup sits left or right of center and can change each run. A hit sends
  the car off the road and then straight up into hyperspace through a continuous
  camera and star-field transition; the track drops below as the stars build up.
  Hold Fire and steer left or right to clear eight ten-car sequences. Collect
  the two fire pickups on ascent to reach ×8; one is larger and grants two
  tiers. The final three sequences are
  armored and require ×8. Each car is worth 10 points, clearing a sequence
  awards 100, and clearing all eight awards 1,000 extra. The race timer and road
  progress pause during the battle; the car drops back onto the road after the
  ramp when it ends. Finishing all eight sequences resets damage to zero,
  even if some cars escaped. Bonuses appear in the icon area and in the space HUD.
  Level 4 enemies cannot fire. From level 8 they fire, with faster and more
  accurate tracking each later space level; three enemy shots end the bonus
  zone. The level selector and next-level preview mark the launch point with a small
  spaceship icon just above the track. The ascent uses fast hyperspace star
  streaks and enlarged fire pickups; the battle HUD stays
  near the top so it does not cover the cars. An overhead **BONUS!** banner
  marks the launch on the road and never appears in hyperspace; missing it
  shows a crossed-out spaceship icon. Some
  formations loop and leave extra space between cars. An enemy collision ends
  the bonus zone and drops the car back to the road; an amber spaceship icon
  marks an incomplete bonus. The accelerator flame stays off until it lands.

- Destroy enemy cars: 10 points. Collect a pickup: 50 points. Distance also
  earns points; sustained acceleration increases the scoring rate and braking
  reduces it.
- Enemy cars take one, two or three shots depending on type. Health bars above
  them are not shown; a brief car flash confirms nonfatal hits, and shots use
  their visible path even around corners.
- The supplied bullet-fan artwork doubles firepower to 2×, 4× and 8×. The
  lightning bolt advances one gear per pickup, up to 8×. The cyan shield icon grants five seconds of protection from collisions and enemy fire and flashes during its final two seconds. Shields appear ahead of enemy-pressure waves, where cars spawn and fire more often.
  **B** (gold) appears on the outer lane at wide points and awards 150 points.
  Fire boosts last 10 seconds each and drop one tier as they expire. Collect at
  least 80% of encountered fire pickups to lock ×8 while you maintain that rate.
  Fire pickups are 30% less frequent across the campaign; ammo drops are also
  reduced by about 30%.
  The top HUD keeps damage, score, and speed/fire multiplier progress; other
  pickup indicators appear in the icon notification list. On touch screens, the Shoot button mirrors the
  current bullet spread and shows ×1, ×2, ×4 or ×8; a lock appears at ×8
  when firepower is held permanently.
  Hazard icons stay visible only while their warning applies; ordinary split
  warnings do not appear for tunnel or flyover features.
- The TURBO pickup appears once per track on safe map corridors. It ramps
  into a 16× peak over 3 seconds, then eases back to your normal speed
  upgrades with a large rear afterburner. The pickup and its notification share
  the supplied REAL/SCI-FI artwork.
  Speed, fire, turbo and shield artwork floats above the road ahead of the car and
  faces the camera; the turbo road icon is only slightly larger than speed and
  fire. Beneficial pickups, including dropped bullet and missile ammo, have a bright cyan-white halo and
  a ground ring so they stand apart from enemy bullets and missiles.
  Landmines are hazards, not beneficial pickups; enemy fire uses the designated
  icon-folder artwork with a transparent background and a fixed red circular
  glow, without trails or extra animation. Rear shots still approach at high speed, and front shots are capped so
  they remain visible.
  Shield and repair icons are preloaded and have immediate fallback artwork so
  their pickup glows never appear without an icon.
  Speed and fire timing, pickup lanes and turbo positions vary each run; enemy
  lanes, car types and approach patterns also vary without removing required
  speed upgrades before jumps.
  Enemy fire has distinct REAL/SCI-FI hazard artwork without circular glow;
  supplied road pickup graphics also switch to the matching world.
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
  sends a short glow outward from the car and a very light cyan or amber screen
  tint; reduced-motion settings use a smaller, static glow and fainter tint.
  Sci-fi keeps the neon road and hard shoulder but
  replaces the landscape with an original procedural nebula, floating buildings,
  and floating tree islands lit by vertical neon strips. Stepped alien mesas sit
  level with or slightly above the track on both sides, with cyan-lit cliff
  edges and sparse glowing crystals; buildings and tree islands are anchored to
  the shelves and move with them. The shelves keep a clear gap around bends
  and split branches, while gaps between them keep the nebula visible.
- Wide road sections reward risky outer-lane driving with bonus points; steer
  back toward the center before the road narrows. Width changes are visual only;
  there are no widening or narrowing warning signs. The only scheduled powerups
  are speed (a single lightning bolt), fire (a semicircle of bullets), shield
  ahead of enemy waves, repair (a magic spanner), and turbo on safe straights and gentle corners.
  Repair pickups remove 50 damage points, down to zero: one per level in levels 1–5,
  two in levels 6–12, and three in levels 13–20.
- The default road has four lanes. Enemies can fire from ahead or behind;
  their supplied bullet/missile artwork has amber glows and can be dodged or blocked by a shield.
  Shots travel straight from their launch point instead of bending with the road.
  Enemy bullets, guided missiles and landmines use their supplied REAL/SCI-FI artwork.
- Levels progress from plain road (1), small ×1 jumps (2), ×2 jumps (3),
  ×4 jumps and gravel (4), longer jumps and sharper bends (5), snow and
  possible 360-degree spins (6), then increasingly difficult combinations
  through level 20. The campaign starts with gentle bends and light traffic;
  later levels add denser enemy waves and sharper, more intricate routes. Scores carry across levels. Home on the result screen
  returns to the start screen.
- Cars use rounded procedural bodies, glass cabins and detailed wheels. The
  road and scenery use original procedural textures, softer lighting and
  immediate contact shadows. Procedural reflections, underglow, headlight halos
  and glowing road edges add detail; mobile uses adaptive resolution and shadows.
  Graphics settings include **Low** to disable shadows, antialiasing, flag
  animation and decorative effects, reduce scenery and resolution, and limit
  cameras to close behind and steering wheel. **Ultra** is for high-end desktops; Auto keeps native
  desktop resolution and caps modern mobile rendering at 1.5×, with softer
  desktop shadows and 30 Hz shadow updates outside Ultra. Ultra adds
  denser trees and shrubs without changing the road or gameplay.
  The player’s paint has a sharper clearcoat, and the road has more visible
  tire wear and brighter markings. SCI-FI adds illuminated road circuits,
  localized cyan edge bloom and hover pods; its darker ambient lighting makes
  neon stand out without a full-screen blur.
  SCI-FI keeps the same car body but hides the wheels; sharp left/right
  reversals have a small, quickly recoverable steering inertia.
  The close-behind camera shows a longer road and a horizon about 15% down,
  with a fixed sun; shadows disable automatically on slow hardware.
- Steering now eases into and out of turns; the car turns toward the road
  while retaining driver-controlled yaw. In **CONTROLS → STEER ASSIST**, choose
  **Off** (no correction and stronger corner drift), **Low** (light edge
  recovery), **Medium** (moderate recovery), or
  **High** (the previous Medium balance). **Low** is the default; Off has no automatic correction. The setting is saved
  in this browser. Assistance yields to intentional steering and does not
  choose junction branches. Opponents follow their own branch and stay
  inside road and bridge edges.
- Turbo ramps up and eases back down around its 16× peak instead of switching
  instantly; its 3-second boost and normal speed upgrades are preserved.
- Hold accelerate for a rear afterburner that grows with speed and destroys
  cars in its flame for 10 points.
- Overall road, enemy and projectile pacing is slowed by 35%, while steering
  remains responsive and pickup spacing preserves progression.
- The optional TOP 10 leaderboard stores only three initials, scores, level reached, levels played, and date/time in a
  browser cookie. Codes may use letters and numbers. It asks for consent first; no name, email, tracking, or
  other personal details are stored. Removing cookies or denying consent
  removes access to the leaderboard.
- Destroyed bullet and missile enemies can drop beneficial ammo; collecting one
  grants a temporary fire boost and points. Landmines remain damaging hazards.
  Guided missiles appear early enough to see and dodge.
- Each level has a fixed scenery and weather theme, from frost to tropical
  heat, with extra trees, hills, rivers and left-side beaches. Three levels
  feature snow; rain and wind recur across the campaign. Snow falls, rain
  streaks diagonally, mist drifts in soft layers, and windy levels show
  directional gust lines without changing car handling. Weather is available
  only in High and Ultra graphics and follows the road through bends, ramps
  and over/under passes. Sand levels have
  sandstorms with moving cyclones: dodge their funnels or the car spins.
  Rear opponents
  appear at the far edge to give more reaction time.
- Lighting follows each level: mist and rain reduce visibility, golden and
  sunset levels use warm light, and NIGHT RUN is dark with stars, a moon and
  visible player/enemy headlights that illuminate the road. Player and opponent
  headlight sprays and halos stay straight ahead and do not bend around corners;
  the player has two wide, separate sprays
  or overlap into a bright center stripe; the player has no thin projected
  headlight strips. Elevated bridges also activate them
  when the level lighting is otherwise dim.
- REAL mode has intermittent left-side lakes and beaches rather than constant
  water, plus bushes, waterside fences and grazing animals. Roadside scenery
  stays clear of the track and split branches.
- REAL terrain uses grass, sand, gravel or snow textures to match each level.
  The sun stays fixed in world space and moves into or out of view as the road
  turns. The ground surface follows the track and scrolls only with race
  distance, so the scenery edges do not drift independently.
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
  the road, and explode when hit. Their artwork stands above the surface and
  faces the camera so it stays readable in low camera mode. Player fire can
  destroy any of these hazards without awarding points.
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
