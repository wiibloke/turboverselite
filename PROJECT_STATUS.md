# TURBO VERSE LITE project status

## Playable prototype

- First playable milestone: procedural sports car; scrolling asphalt, gravel
  and scenery; gentle bends and width changes; responsive steering, acceleration
  and braking; arrows/QAOP layouts; three distinct enemy cars and simple AI.
- Combat milestone: pooled forward projectiles, continuous firing with cooldown,
  1×/2×/4×/8× patterns, visible speed/fire pickups, speed cap 5×, 10-second shield,
  collision damage, enemy destruction, distance/bonus scoring, and restart.
- Polish milestone: real and sci-fi worlds with lighting, scenery, road and
  palette changes; world-switch ripple; pickup bubbles; explosions; physical
  finish line; confetti capped at two seconds; original synthesized audio.
- The campaign has ten fixed maps, each 180 seconds at normal speed. Acceleration
  and speed pickups cover the map faster; the timer reflects distance progress.
  Level completion shows progress and
  cumulative score with a Next Level button; Game Over retries the current
  level. No VR was added; mobile has a joystick and fire button with saved
  handedness, plus icon-only Controls and Leaderboard buttons below the top bar.
- Level 1 has no jumps; level 2 has small ×1 jumps; level 3 uses ×2; level 4
  adds ×4 jumps and gravel; level 5 adds longer jumps and sharper bends; level
  6 adds snow and possible 360-degree spins. Levels 7–10 escalate combinations.
- Jump gaps follow the road curvature with gravel-textured rims and physical
  ramps. Warnings are large icon-led panels at the top center.
- The TURBO VERSE LITE title stays centered in the gameplay area below the
  score line and above the start/level menu, with stacked TURBO/VERSE words,
  a bottom-right LITE stamp, and warm metallic/real plus neon sci-fi halves.
  The logo is enlarged again with a stronger sci-fi glow; the start/level
  menu sits at the bottom and the car stays hidden until gameplay starts.
- Difficulty update: sharper drifting bends, short traversable junctions,
  denser enemy traffic, off-road grip loss and in-place recovery with halved
  power, and three bridge jumps with speed thresholds and crash effects.
- Sustained acceleration raises the distance-score rate; braking reduces it.
  Speed pickups are scheduled by elapsed time, with enough before each jump.
- Junctions now select real or sci-fi by the lane driven, with signed straight
  and branch routes. Wide sections offer 150-point outer-lane bonuses before
  narrow sections; jumps are longer and require held acceleration as well as
  speed. The canvas fills the viewport; the HUD remains in-game and the
  surrounding header/footer text is removed.
- Jump warnings appear 320 road units ahead, roadside signs appear earlier than
  the gap, and a brief slow-motion approach gives reaction time. Gaps and
  short landing zones are water, sand or gravel; insufficient jump speed lands
  in the surface with speed/steering effects instead of a fatal hole.
- Fire pickups now expire after 10 seconds per pickup; stacked boosts decay one
  tier at a time. Collecting at least 80% of encountered fire pickups locks ×8
  while that rate is maintained. A top-left meter shows firepower, speed and
  collection rate.
- The default road is four lanes wide, with three lane dividers and wider
  jump gaps; wide and narrow sections retain variation without forcing the
  player into the previous slim default lanes.
- Graphics upgrade: curved sports-car bodies and cabins, detailed wheels and
  lights, procedural asphalt/ground/gravel textures, organic scenery, rounded
  sci-fi structures, improved lighting and shadows, and pooled effect trails.
- Next-gen rendering: procedural reflection lighting, car underglow and headlight
  halos, glowing road edges, anisotropic textures, and adaptive mobile pixel
  ratio/shadow resolution to preserve performance. The rear-view camera has a
  horizon about 15% down and longer road draw distance; a fixed sun follows it.
  The sun is larger against a bright blue sky with moving procedural clouds;
  terrain, trees, road and lighting use darker, more natural colors.
- The chase camera follows the car and selected branch; it shifts sideways only
  when the car is beneath an overlapping track.
- The supplied TURBO VERSE LITE logo artwork is used at the top; player and
  enemy cars share a more sculpted supercar body, lights, skirts and diffuser.
  The logo copy is lightly posterized and optimized for faster mobile loading.
- Each level has a fixed weather/theme palette, extra instanced trees and hills,
  left-side beaches and river crossings. Rear opponents spawn at the far edge
  for more reaction time; leaderboard codes accept letters and numbers.
- Roadside hay bales, traffic lights and overhead sign posts are collidable;
  reaching 100% damage plays a dramatic explosion before Game Over.
  Danger objects and enemy projectiles have red outer glows.
- Falling off the road adds 20% damage and uses the same explosion effect.
- Tracks split from level 3 into two four-lane routes, narrow progressively to
  two-lane tracks by level 10, and wrap over/under from level 5. The level selector
  shows original circuit layouts with straights, hairpins and chicanes, plus
  weather and surface backgrounds. The same layouts drive gameplay curvature,
  scaled across each level's full race distance.
- Splits have advance warnings, slower separation, motorway pillars and barriers;
  barriers keep the car on track and add damage on contact.
- Split roads stay tarmac; gravel, snow and landing patches are moved outside
  split zones so they cannot affect the selected branch.
- Level selection unlocks the next level after completion and stores progress
  in a separate cookie; Shift bypasses locks for testing.
- Controls choose keyboard or on-screen mode, then show a key/action list for
  accelerate, brake, steer left/right and fire.
- The camera centers the selected track rather than the car's lane and shifts
  sideways only when an overlapping upper road could obscure the car.
- Road geometry, lane markings, split branches and trackside objects are
  projected from the selected preview's two-dimensional route, so visible
  corners follow the preview instead of only shifting the car sideways.
- Road surfaces and edge lines use continuous ribbons with shared boundaries;
  track tangents are smoothed across corners to prevent visual jumps.
- Straights stay stable; corners apply gentle outward inertia that steering
  must counter. The car's yaw responds to steering and lateral motion rather
  than automatically turning with the road. Opponents and pickups keep
  road-relative lanes; opponents and split barriers align to branch tangents.
- Opponents keep their own speed; player acceleration/braking changes passing.
- Scheduled powerups are a single speed lightning bolt and a semicircle of
  fire bullets; enemy ammo remains separate loot.
- The RACE button is a larger responsive checkered flag with traveling cloth
  folds and shading; the pole stays steady and reduced motion is respected.
- Player and opponent projectiles travel straight from their launch point
  rather than bending with the road.
- Road-width HUD signs are removed. Junctions and obstacles are suppressed
  where split roads or jumps overlap them; scenery clears roadside objects and
  split branches, and background geometry uses smoother silhouettes.
- Duplicate HUD warnings are deduplicated while active so the same split or
  hazard never appears twice.
- World transitions use overhead gantries and show only the lane that changes
  between REAL and SCI-FI. Sci-fi has an original procedural nebula, floating
  futuristic buildings and tree islands with bottom-to-top neon strips.
- Opponent ammo has three distinct levels: bullets 3%, missiles 5%, mines 8%.
  Dropped ammo shows matching cartridges, missiles or mines and a type label.
- Enemies can approach from behind and fire from ahead or behind; enemy shots
  are distinct, dodgeable, and blocked by shield.
- Accelerating activates a speed-scaled afterburner that destroys trailing
  enemies for points. Progress notifications are icon-only, queue from center
  to right up to five, stay centered, auto-clear after five seconds, and puff
  away when replaced.
- The optional TOP 10 leaderboard stores only three initials and scores in a
  cookie after explicit consent; denial/removal clears access, and no other
  personal details are stored.
- The leaderboard includes date/time, asks for initials only for qualifying
  scores, and has a button below Race plus a deletion confirmation.
- Normal pickups follow sparse per-level schedules; enemy ammo drops are
  limited, and only the engine sound plays during gameplay. Fire pickups are
  reduced by 30% across the ten levels; ammo drops are reduced by about 30%.
- Damage, speed and fire are full-height colored HUD meters; the Race button
  is a rounded black-and-white checkerboard flag with transparent text backing.
  Speed starts empty and fills over eight half-step upgrades to ×5; fire starts
  empty and fills over its three doubling upgrades to ×8.
  Pickup freshness fades gradually in the speed meter without changing held
  speed; fire drains in real time as its boosts expire and stays full when locked.
- Enemy projectiles have amber glows; dropped ammo is highlighted in red on
  the road without notification icons.
- Leaderboard entries include date/time, and initials are requested only for
  qualifying top-10 scores. The menu has a Leaderboard button below Race,
  and cookie removal is a hyperlink below Close, with confirmation.
- Road ammo labels are larger and spelled out; destroyed enemies drop bright
  AMMO crates with beacons and temporary fire boosts.
- The logo is hidden during gameplay and shown on start/level screens.
- The TURBO word has subtle left-trailing flames; the start/level menu moves
  up responsively so it stays clear of the car.
- Speed pickups advance in 0.5× steps to a 5× maximum, with more
  pickups available before jumps. Tree contact shadows render immediately and
  the real shadow frustum is expanded; canvas and procedural surface resolution
  are doubled.
- Overall world, enemy and projectile pacing is reduced by 35%, with steering
  kept responsive and pickup spacing adjusted to preserve progression.

## Verification

- Run `npm install`, `npm run typecheck`, `npm run lint`, `npm run test`,
  `npm run format:check`, and `npm run build` from this directory.
- The tests cover movement, acceleration, braking, enemy spawning, shooting and
  cooldown, enemy destruction, pickup caps and scoring, shield expiry, collision
  damage, frame-rate independence, world switching, finish and restart, plus
  sustained scoring, off-road recovery, jump thresholds, pickup spacing and
  physical junction/jump rendering, lane-selected worlds, premium pickups and
  held acceleration for jumps, early warning/slow motion and recoverable landings,
  plus fire boost expiry and the 80% lock, campaign progression, road-aligned
  jump ramps, icon warnings, afterburner collisions, cookie leaderboard
  validation and recoverable landing surfaces. All 75 tests pass.
- The dev game was opened in integrated Chromium; Play, QAOP, held firing,
  world switching, HUD score updates and WebGL rendering were exercised. A
  full race previously reached LEVEL COMPLETE at 60 seconds and Restart reset
  the HUD; the extended race and hazards are covered by automated tests. The
  race timer and off-road crash/recovery warning were also checked in
  the browser. The game fills portrait and desktop viewports without overflow;
  the firepower popup, logo visibility, cookie consent and five-icon queue
  expiry were verified in-browser.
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
- The existing `origin` is `https://github.com/wiibloke/turboverselite.git`;
  `main` tracks `origin/main`. The repository is public and GitHub Pages is
  enabled with GitHub Actions as the source.
- The Pages workflow validates formatting, types, lint and tests for PRs and
  `main`, deploys only `main`, and verifies the live page and built assets at
  <https://wiibloke.github.io/turboverselite/>.

## Smallest next development task

Playtest the finished prototype and tune collision difficulty or steering feel
only if feedback calls for it. No additional features were started.
