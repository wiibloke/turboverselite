import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CONFIG,
  JUMPS,
  JUNCTIONS,
  LEVELS,
  LEVEL_THEMES,
  RACE_DISTANCE,
  RACE_PACE,
  splitSchedule,
  splitProfile,
  splitHeading,
  splitRibbonGeometry,
  splitClearance,
  groundHeight,
  mainRoadBlend,
  roadsideClear,
  shoreProfile,
  sceneryOffset,
  junctionSchedule,
  junctionTransition,
  obstacleSchedule,
  WIDE_ZONES,
  pickupSchedule,
  turboSchedule,
  levelRoadPatches,
  junctionAt,
  playerBoundary,
  roadWidth,
  roadHeading,
  roadCenter,
  roadPoint,
} from '../src/config/game.ts';
import {
  GameModel,
  emptyControls,
  projectileHitsEnemy,
  projectilePosition,
} from '../src/game/model.ts';
import {
  Road,
  hillVisibility,
  roadSegment,
  roadSurfaceSegment,
} from '../src/environment/road.ts';
import {
  createCar,
  setCarEnvironment,
  setCarLighting,
} from '../src/player/car.ts';
import {
  headlightTexture,
  surfaceTexture,
} from '../src/environment/textures.ts';
import {
  BoxGeometry,
  Group,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Vector3,
} from 'three';
import { getHazard, WARNING_ICON } from '../src/ui/hazard.ts';
import {
  fireProgress,
  speedProgress,
  turboProgress,
} from '../src/ui/meters.ts';
import { iconUrl } from '../src/ui/icons.ts';
import {
  mergeControls,
  readControlMode,
  readHandedness,
} from '../src/input/touch.ts';
import { isLowPower, readQuality, renderQuality } from '../src/core/quality.ts';
import { levelLighting } from '../src/core/lighting.ts';
import {
  cameraFraming,
  cameraTracking,
  sunPosition,
} from '../src/core/camera.ts';
import { isEscapeKey, keyboardKeys } from '../src/input/keyboard.ts';
import { detectDevice, preferredControlMode } from '../src/input/device.ts';
import {
  readRemoteOrientation,
  remoteAction,
  remoteDirection,
  remoteKey,
  remoteKeys,
  remoteRangeStep,
} from '../src/input/remote.ts';
import { remoteDiagram } from '../src/ui/remotes.ts';
import {
  pickupArtwork,
  pickupFloatHeight,
  pickupIconScale,
  celebrationDuration,
  fireworkBurst,
} from '../src/effects/visuals.ts';
import {
  WorldRipple,
  WORLD_RIPPLE_DURATION,
} from '../src/effects/world-ripple.ts';
import {
  jingleNotes,
  musicNote,
  musicChannels,
  MUSIC_CHANNELS,
} from '../src/audio/arcade.ts';
import {
  DEFAULT_AUDIO_VOLUMES,
  readAudioVolumes,
  serializeAudioVolumes,
  volumeLevel,
} from '../src/audio/settings.ts';
import { flagArtwork } from '../src/ui/flag.ts';
import { SciFiLandscape } from '../src/environment/scifi.ts';
import {
  trackNote,
  trackPath,
  trackScene,
  trackSurface,
} from '../src/ui/tracks.ts';
import { trackCenter, trackFrame } from '../src/config/tracks.ts';
import { readUnlocked, unlockLevel } from '../src/ui/progress.ts';
import {
  Leaderboard,
  qualifies,
  type CookieStore,
} from '../src/ui/leaderboard.ts';

function advance(
  model: GameModel,
  seconds: number,
  controls = emptyControls(),
): void {
  for (let i = 0; i < seconds * 60; i++) model.step(1 / 60, controls);
}

function setRaceTime(model: GameModel, time: number): void {
  model.elapsed = time;
  model.distance = time * RACE_PACE + CONFIG.playerZ;
}

function beforeJump(model: GameModel, time: number): void {
  model.elapsed = time - 0.01;
  model.distance = time * RACE_PACE + CONFIG.playerZ - 0.1;
}

test('starts, scrolls and steers across the road', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  advance(game, 0.6, { ...emptyControls(), right: true });
  assert.ok(game.distance > 8);
  assert.ok(game.playerX > 3);
  advance(game, 1, { ...emptyControls(), left: true });
  assert.ok(game.playerX < -2);
});

test('straights stay stable and steering counters gentle outward corner drift', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  setRaceTime(game, 18);
  advance(game, 8);
  assert.equal(game.playerX, 0);
  assert.equal(game.crashes, 0);
  const coasting = new GameModel(() => 0.5);
  const steering = new GameModel(() => 0.5);
  for (const model of [coasting, steering]) {
    model.start();
    model.enemyTimer = Infinity;
    model.pickupNext = Infinity;
    setRaceTime(model, 42);
  }
  advance(coasting, 6);
  advance(steering, 0.3, { ...emptyControls(), right: true });
  advance(steering, 5.7);
  assert.ok(coasting.playerX < -0.5);
  assert.ok(coasting.playerX > -4);
  assert.ok(steering.playerX - coasting.playerX > 2);
  assert.equal(coasting.crashes, 0);
});

test('sci-fi hides only the wheels and keeps the same car body', () => {
  const car = createCar();
  const body = car.group.getObjectByName('car-body');
  assert.equal(car.wheels.children.length, 4);
  assert.equal(car.wheels.visible, true);
  setCarEnvironment(car, 'sci-fi');
  assert.equal(car.wheels.visible, false);
  assert.equal(car.group.getObjectByName('car-body'), body);
  assert.equal(body?.visible, true);
  setCarEnvironment(car, 'real');
  assert.equal(car.wheels.visible, true);
});

test('sci-fi adds only a small steering reversal inertia', () => {
  const real = new GameModel(() => 0.5);
  const sciFi = new GameModel(() => 0.5);
  for (const game of [real, sciFi]) {
    game.start();
    game.enemyTimer = Infinity;
    game.pickupNext = Infinity;
    game.turboNext = Infinity;
    game.steering = -1;
  }
  sciFi.environment = 'sci-fi';
  real.step(0.05, { ...emptyControls(), right: true });
  sciFi.step(0.05, { ...emptyControls(), right: true });
  assert.ok(sciFi.steering < real.steering);
  assert.ok(real.steering - sciFi.steering < 0.3);
  for (let i = 0; i < 24; i++) {
    real.step(1 / 60, { ...emptyControls(), right: true });
    sciFi.step(1 / 60, { ...emptyControls(), right: true });
  }
  assert.equal(real.steering, 1);
  assert.equal(sciFi.steering, 1);
  const neutral = new GameModel(() => 0.5);
  neutral.start();
  neutral.environment = 'sci-fi';
  neutral.enemyTimer = Infinity;
  neutral.pickupNext = Infinity;
  neutral.turboNext = Infinity;
  neutral.step(0.05, { ...emptyControls(), right: true });
  assert.equal(neutral.steering, 0.5);
});

test('opponents and pickups keep their road-relative lanes through bends', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  setRaceTime(game, 42);
  const enemy = game.enemies[0]!;
  enemy.active = true;
  enemy.x = 2;
  enemy.target = 2;
  enemy.z = -20;
  enemy.speed = 0;
  enemy.timer = Infinity;
  enemy.fireTimer = Infinity;
  const pickup = game.pickups[0]!;
  pickup.active = true;
  pickup.x = -2;
  pickup.z = -30;
  const enemyWorld = game.distance - enemy.z;
  const pickupWorld = game.distance - pickup.z;
  advance(game, 1);
  assert.equal(enemy.x, 2);
  assert.equal(pickup.x, -2);
  assert.ok(Math.abs(game.distance - enemy.z - enemyWorld) < 0.001);
  assert.ok(Math.abs(game.distance - pickup.z - pickupWorld) < 0.001);
});

test('speed and fire pickups show only their distinct road icons', () => {
  assert.deepEqual(pickupArtwork('speed'), {
    speed: true,
    fire: false,
    ring: false,
    gem: false,
    halo: false,
    label: false,
    ammo: false,
  });

  assert.deepEqual(pickupArtwork('fire'), {
    speed: false,
    fire: true,
    ring: false,
    gem: false,
    halo: false,
    label: false,
    ammo: false,
  });
  assert.equal(pickupArtwork('ammo').label, false);
  assert.equal(pickupArtwork('ammo').ammo, false);
  assert.equal(pickupArtwork('shield').ring, true);
});

test('supplied pickup and enemy fire icons have real and sci-fi variants', () => {
  assert.match(iconUrl('speed', 'real') ?? '', /Speed_Real\.png$/);
  assert.match(iconUrl('speed', 'sci-fi') ?? '', /Speed_SciFi\.png$/);
  assert.match(iconUrl('fire', 'real') ?? '', /Fire_Real\.png$/);
  assert.match(iconUrl('fire', 'sci-fi') ?? '', /Fire_SciFi\.png$/);
  assert.match(iconUrl('turbo', 'real') ?? '', /Turbo_Real\.png$/);
  assert.match(iconUrl('turbo', 'sci-fi') ?? '', /Turbo_SciFi\.png$/);
  assert.match(iconUrl('bullet', 'real') ?? '', /Bullet_Real\.png$/);
  assert.match(iconUrl('bullet', 'sci-fi') ?? '', /Bullet_SciFi\.png$/);
  assert.match(iconUrl('ammo', 'real', 'bullet') ?? '', /Bullet_Real\.png$/);
  assert.match(iconUrl('ammo', 'sci-fi', 'bullet') ?? '', /Bullet_SciFi\.png$/);
  assert.match(iconUrl('ammo', 'real', 'missile') ?? '', /Missile_Real\.png$/);
  assert.match(
    iconUrl('ammo', 'sci-fi', 'missile') ?? '',
    /Missile_SciFi\.png$/,
  );
  assert.match(iconUrl('ammo', 'real') ?? '', /Bullet_Real\.png$/);
  assert.match(iconUrl('ammo', 'real', 'mine') ?? '', /Landmine_Real\.png$/);
  assert.match(iconUrl('ammo', 'sci-fi', 'mine') ?? '', /Landmine_SciFi\.png$/);
  assert.match(iconUrl('missile', 'real') ?? '', /Missile_Real\.png$/);
  assert.match(iconUrl('missile', 'sci-fi') ?? '', /Missile_SciFi\.png$/);
  assert.match(iconUrl('mine', 'real') ?? '', /Landmine_Real\.png$/);
  assert.match(iconUrl('mine', 'sci-fi') ?? '', /Landmine_SciFi\.png$/);
  for (const kind of [
    'speed',
    'fire',
    'turbo',
    'bullet',
    'missile',
    'mine',
  ] as const)
    assert.notEqual(iconUrl(kind, 'real'), iconUrl(kind, 'sci-fi'));
  for (const kind of ['speed', 'fire', 'turbo'] as const)
    assert.ok(pickupFloatHeight(kind, 0, 0) >= 1.1);
  assert.ok(pickupFloatHeight('ammo', 0, 0) >= 1.1);
  assert.ok(pickupFloatHeight('ammo', 0, 0, 'real', 'mine') >= 1.1);
  assert.equal(pickupIconScale('turbo'), pickupIconScale('speed') * 2);
});

test('audio settings are independent, bounded and persist safely', () => {
  assert.deepEqual(readAudioVolumes(undefined), DEFAULT_AUDIO_VOLUMES);
  assert.deepEqual(readAudioVolumes('0,100'), { music: 0, effects: 100 });
  assert.deepEqual(readAudioVolumes('101,50'), DEFAULT_AUDIO_VOLUMES);
  assert.deepEqual(readAudioVolumes('bad'), DEFAULT_AUDIO_VOLUMES);
  assert.equal(serializeAudioVolumes({ music: 42, effects: 73 }), '42,73');
  assert.equal(volumeLevel(-5), 0);
  assert.equal(volumeLevel(120), 100);
  assert.equal(volumeLevel(Number.NaN), 0);
});

test('racing music loops and the campaign jingle is twice as long and lively', () => {
  assert.equal(musicNote(0), musicNote(32));
  assert.equal(musicNote(1), undefined);
  assert.deepEqual(MUSIC_CHANNELS, ['lead', 'bass', 'arp', 'drums']);
  assert.ok(musicChannels(0).lead);
  assert.ok(musicChannels(0).bass);
  assert.ok(musicChannels(0).arp);
  assert.ok(musicChannels(0).drums.includes('kick'));
  assert.ok(musicChannels(4).drums.includes('snare'));
  const level = jingleNotes(false);
  const campaign = jingleNotes(true);
  assert.ok(
    level.every(
      (note, index) => index === 0 || note.note > level[index - 1]!.note,
    ),
  );
  assert.ok(
    campaign.every(
      (note, index) => index === 0 || note.note > campaign[index - 1]!.note,
    ),
  );
  assert.equal(campaign.length, level.length * 2);
  const duration = (notes: typeof level) =>
    notes.at(-1)!.at + notes.at(-1)!.length;
  assert.ok(duration(campaign) >= duration(level) * 1.9);
});

test('campaign wins use staggered large fireworks instead of only confetti', () => {
  assert.equal(celebrationDuration(false), 2);
  assert.equal(celebrationDuration(true), 5);
  assert.ok(fireworkBurst(0, 0));
  assert.equal(fireworkBurst(1, 0), undefined);
  assert.ok(fireworkBurst(1, 0.5));
  assert.ok(fireworkBurst(7, 3.2));
  assert.equal(fireworkBurst(0, 2), undefined);
});

test('each track has two turbo pickups on long straights and each expires before the corner', () => {
  const travel =
    CONFIG.baseSpeed *
    CONFIG.turboMultiplier *
    CONFIG.worldPace *
    CONFIG.turboDuration;
  for (const level of LEVELS) {
    const turbos = turboSchedule(level.id);
    assert.equal(turbos.length, 2, `level ${level.id}`);
    assert.ok(turbos[1]!.at - turbos[0]!.at >= 300);
    for (const turbo of turbos) {
      assert.ok(turbo.at - CONFIG.pickupSpawnLead >= 0);
      assert.ok(turbo.at + travel + CONFIG.turboMargin <= turbo.end);
      assert.ok(
        level.jumps.every(
          (jump) =>
            turbo.at + travel < jump.time * RACE_PACE - 10 ||
            turbo.at > jump.time * RACE_PACE + jump.length + 10,
        ),
      );
    }
  }
});

test('turbo scheduling spawns exactly twice and stops after the second pickup', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  const schedule = turboSchedule(game.level);
  for (const [index, turbo] of schedule.entries()) {
    setRaceTime(game, turbo.time);
    game.step(0.01, emptyControls());
    assert.equal(
      game.pickups.filter((pickup) => pickup.active && pickup.kind === 'turbo')
        .length,
      1,
    );
    game.pickups.forEach((pickup) => {
      if (pickup.kind === 'turbo') pickup.active = false;
    });
    assert.equal(game.turboNext, schedule[index + 1]?.time ?? Infinity);
  }
  setRaceTime(game, CONFIG.duration - 1);
  game.step(0.01, emptyControls());
  assert.equal(
    game.pickups.filter((pickup) => pickup.active && pickup.kind === 'turbo')
      .length,
    0,
  );
});

test('turbo gives a fixed 16x burst and large afterburner without replacing speed upgrades', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.speedMultiplier = 3;
  const pickup = game.pickups[0]!;
  pickup.active = true;
  pickup.kind = 'turbo';
  pickup.x = 0;
  pickup.z = CONFIG.playerZ;
  game.step(0.01, emptyControls());
  assert.equal(game.turboActive, true);
  assert.equal(game.turboRemaining, CONFIG.turboDuration);
  assert.equal(game.effectiveSpeedMultiplier, 16);
  assert.equal(game.raceSpeed, CONFIG.baseSpeed * 16 * CONFIG.worldPace);
  assert.equal(game.afterburnerLength, CONFIG.turboAfterburnerLength);
  assert.equal(game.afterburnerWidth, CONFIG.turboAfterburnerWidth);
  assert.equal(game.lastPickup?.kind, 'turbo');
  assert.equal(game.speedMultiplier, 3);
  assert.equal(turboProgress(game.turboRemaining), 100);
  const start = game.distance;
  for (let i = 0; i < 41; i++) game.step(1 / 60, emptyControls());
  assert.equal(game.turboActive, true);
  assert.ok(turboProgress(game.turboRemaining) > 0);
  assert.ok(game.distance - start > 150);
  game.step(1 / 60, emptyControls());
  assert.equal(game.turboActive, false);
  assert.equal(game.turboRemaining, 0);
  assert.equal(game.effectiveSpeedMultiplier, 3);
  assert.equal(turboProgress(game.turboRemaining), 0);
  assert.ok(game.afterburnerLength < CONFIG.turboAfterburnerLength);
});

test('turbo is reset between levels and does not consume normal pickup scheduling', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.turboRemaining = 0.5;
  game.status = 'complete';
  game.nextLevel();
  assert.equal(game.turboRemaining, 0);
  assert.equal(game.lastPickup, undefined);
  assert.equal(game.pickupIndex, 0);
  assert.equal(game.pickupNext, pickupSchedule(game.levelConfig)[0]?.time);
});

test('the race flag ripples in local folds while its pole attachment stays fixed', () => {
  const first = flagArtwork(0);
  const second = flagArtwork(0.4);
  assert.equal(first.cells.length, 60);
  assert.notEqual(first.cells[10]!.d, second.cells[10]!.d);
  assert.notEqual(first.outline, second.outline);
  assert.equal(
    first.cells[0]!.d.split(' ')[0],
    second.cells[0]!.d.split(' ')[0],
  );
  assert.equal(first.cells[0]!.fill, 'rgb(255,255,255)');
});

test('projectiles keep straight launch-relative paths instead of following road curvature', () => {
  const bullet = {
    x: 2,
    z: 6,
    launch: { x: 2, z: 6, lane: 2, distance: 6, height: 3 },
  };
  assert.deepEqual(projectilePosition(bullet, 10), { x: 12, z: 6, height: 3 });
  bullet.x = 4;
  bullet.z = -10;
  assert.deepEqual(projectilePosition(bullet, 10), {
    x: 14,
    z: -10,
    height: 3,
  });
  const game = new GameModel(() => 0.5);
  game.start();
  game.step(0.05, { ...emptyControls(), shoot: true });
  assert.ok(game.bullets[0]?.launch);
});

test('split branch orientation follows its own tangent', () => {
  const zone = splitSchedule(6)[0]!;
  const world = zone.at + zone.length * 0.25;
  assert.equal(splitHeading(world, 1, 1), 0);
  assert.ok(splitHeading(world, 6, 1) > 0);
  assert.ok(splitHeading(world, 6, -1) < 0);
});

test('junction signs and obstacles do not appear on overlapping split roads', () => {
  assert.equal(junctionSchedule(1).length, 4);
  assert.ok(!junctionSchedule(3).some((junction) => junction.at === 1700));
  assert.ok(
    obstacleSchedule(3).every(
      (obstacle) => !splitProfile(obstacle.at, 3, 1).active,
    ),
  );
  const road = new Road();
  road.update(1700 + CONFIG.playerZ, [], 1, [], 0, [], 3);
  assert.equal(
    road.group.getObjectByName('road-junction-1700')?.visible,
    false,
  );
  road.update(
    splitSchedule(3)[0]!.at - 120 + CONFIG.playerZ,
    [],
    1,
    [],
    0,
    [],
    3,
  );
  assert.equal(road.group.getObjectByName('split-sign-1')?.visible, true);
  road.update(100, [], 1, [], 0, [], 1);
  assert.equal(road.group.getObjectByName('split-sign-1')?.visible, false);
});

test('every level has reachable SCI-FI and REAL junctions without split supports', () => {
  for (const level of LEVELS) {
    const junctions = junctionSchedule(level.id);
    assert.ok(
      junctions.some((junction) => junction.branch === 'sci-fi'),
      `level ${level.id}`,
    );
    assert.ok(
      junctions.some((junction) => junction.branch === 'real'),
      `level ${level.id}`,
    );
    for (const [index, junction] of junctions.entries()) {
      assert.equal(splitProfile(junction.at, level.id, 1).active, false);
      assert.ok(
        level.jumps.every(
          (jump) =>
            junction.at < jump.time * RACE_PACE - 45 ||
            junction.at > jump.time * RACE_PACE + jump.length + 45,
        ),
      );
      if (index > 0) assert.ok(junction.at - junctions[index - 1]!.at >= 120);
    }
    const entry = junctions.find((junction) => junction.branch === 'sci-fi')!;
    const road = new Road();
    road.update(
      entry.at - 50 + CONFIG.playerZ,
      [],
      1,
      [],
      0,
      [],
      level.id,
      entry.side * 8,
    );
    const group = road.group.getObjectByName(`road-junction-${entry.id}`);
    assert.ok(group?.visible);
    assert.equal(group.getObjectByName('junction-gantry')?.visible, true);
    assert.ok(
      !road.group.children.some(
        (child) =>
          child instanceof InstancedMesh &&
          child.geometry instanceof BoxGeometry,
      ),
    );
  }
});

test('world transition signs are overhead and only label the changing route', () => {
  const road = new Road();
  const junction = JUNCTIONS[0]!;
  road.update(junction.at - 50 + CONFIG.playerZ, [], 1, [], 0, [], 1, -8);
  const group = road.group.getObjectByName(`road-junction-${junction.at}`);
  assert.ok(group);
  const gantry = group.getObjectByName('junction-gantry');
  assert.ok(gantry);
  assert.equal(gantry.visible, true);
  const sciFi = group.getObjectByName('transition-sci-fi');
  const real = group.getObjectByName('transition-real');
  const beam = group.getObjectByName('gantry-beam');
  const leftPost = group.getObjectByName('gantry-left-post');
  const rightPost = group.getObjectByName('gantry-right-post');
  assert.ok(sciFi && real && beam && leftPost && rightPost);
  for (const label of [sciFi, real]) {
    assert.ok(label.position.y > beam.position.y);
    assert.ok(label.position.z > beam.position.z + beam.scale.z / 2);
    assert.ok(label.position.z > leftPost.position.z + leftPost.scale.z / 2);
    assert.ok(label.position.z > rightPost.position.z + rightPost.scale.z / 2);
  }
  assert.equal(sciFi.visible, true);
  assert.equal(real.visible, false);
  road.update(junction.at - 50 + CONFIG.playerZ);
  assert.equal(gantry.visible, false);
  assert.equal(sciFi.visible, false);
  road.setEnvironment('sci-fi');
  road.update(junction.at - 50 + CONFIG.playerZ, [], 1, [], 0, [], 1, -8);
  assert.equal(gantry.visible, false);
  road.update(junction.at - 50 + CONFIG.playerZ);
  assert.equal(gantry.visible, true);
  assert.equal(sciFi.visible, false);
  assert.equal(real.visible, true);
  road.update(junction.at + CONFIG.playerZ + 1);
  assert.equal(gantry.visible, false);
  assert.equal(
    junctionTransition({ side: -1, branch: 'real', main: 'real' }, 'real'),
    undefined,
  );
  const game = new GameModel(() => 0.5);
  game.start();
  game.distance = junction.at + CONFIG.playerZ - 50;
  assert.equal(Boolean(game.upcomingJunction), false);
  assert.equal(game.junctionAhead?.id, junction.id);
  assert.equal(getHazard(game)?.title, 'SCI-FI AHEAD');
  game.playerX = -8;
  assert.equal(game.upcomingJunction?.at, junction.at);
  game.distance = junction.at + CONFIG.playerZ + 1;
  assert.equal(game.upcomingJunction, undefined);
});

test('screen ripples run once per transition and restart without stale progress', () => {
  const ripple = new WorldRipple();
  assert.equal(ripple.active, false);
  assert.equal(ripple.progress, 1);
  ripple.start('sci-fi');
  assert.equal(ripple.active, true);
  assert.equal(ripple.progress, 0);
  ripple.update(-1);
  assert.equal(ripple.progress, 0);
  ripple.update(WORLD_RIPPLE_DURATION / 2);
  assert.equal(ripple.progress, 0.5);
  ripple.start('real');
  assert.equal(ripple.progress, 0);
  ripple.update(WORLD_RIPPLE_DURATION);
  assert.equal(ripple.active, false);
  assert.equal(ripple.progress, 1);
  ripple.update(1);
  assert.equal(ripple.progress, 1);
  ripple.start('sci-fi', true);
  assert.equal(ripple.active, true);
  ripple.update(WORLD_RIPPLE_DURATION / 2);
  assert.equal(ripple.active, false);
  ripple.start('real');
  ripple.update(WORLD_RIPPLE_DURATION / 2);
  assert.equal(ripple.active, true);
  ripple.dispose();
});

test('sci-fi scenery uses original floating islands, neon strips and futuristic buildings', () => {
  const landscape = new SciFiLandscape();
  assert.equal(landscape.nebula.image.width, 512);
  assert.equal(landscape.nebula.image.height, 256);
  const pixels = landscape.nebula.image.data;
  assert.ok(pixels);
  assert.ok(pixels.some((value, index) => index % 4 === 2 && value > 70));
  assert.ok(landscape.group.getObjectByName('sci-fi-island-1'));
  assert.ok(landscape.group.getObjectByName('sci-fi-building-1'));
  const island = landscape.group.getObjectByName('sci-fi-island-1');
  assert.equal(
    island?.children.filter((child) => child.name === 'island-neon-strip')
      .length,
    4,
  );
  landscape.group.visible = true;
  landscape.update(100, 1, 1, 1);
  assert.ok(Number.isFinite(island?.position.x));
});

test('split ribbons meet without overlapping and scenery clears roadside objects', () => {
  const zone = splitSchedule(3)[0]!;
  const start = zone.at - 110;
  const left = splitRibbonGeometry(start, 3, -1, 16);
  const right = splitRibbonGeometry(start, 3, 1, 16);
  assert.ok(
    Math.abs(left.offset + left.width / 2 - (right.offset - right.width / 2)) <
      0.001,
  );
  assert.ok(splitClearance(zone.at, 3) > 0);
  assert.equal(
    roadsideClear(100, 1, 1, [{ id: 1, at: 100, side: 1, kind: 'sign' }], []),
    false,
  );
  assert.equal(
    roadsideClear(100, -1, 1, [{ id: 1, at: 100, side: 1, kind: 'sign' }], []),
    true,
  );
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.distance = WIDE_ZONES[0]!.at + CONFIG.playerZ;
  assert.equal(getHazard(game), undefined);
});

test('split transitions stay continuous and terrain is anchored to each world position', () => {
  const zone = splitSchedule(6)[0]!;
  for (const world of [
    zone.at - 110,
    zone.at - 80,
    zone.at - 20,
    zone.at + zone.length + 20,
    zone.at + zone.length + 80,
    zone.at + zone.length + 110,
  ]) {
    const left = splitRibbonGeometry(world, 6, -1, 12);
    const right = splitRibbonGeometry(world, 6, 1, 12);
    assert.ok(
      Math.abs(left.offset - right.offset) >=
        (left.width + right.width) / 2 - 0.001,
    );
  }
  assert.equal(groundHeight(zone.at - 111, 6), -0.12);
  assert.ok(groundHeight(zone.at, 6) < -6);
  assert.equal(groundHeight(zone.at + zone.length + 111, 6), -0.12);
  const road = new Road();
  road.update(zone.at + zone.length + 70, [], 1, [], 0, [], 6);
  assert.equal(road.group.getObjectByName('split-road-1')?.visible, true);
  assert.ok(road.group.getObjectByName('roadside-grass'));
  assert.equal(mainRoadBlend(0), 1);
  assert.equal(mainRoadBlend(0.05), 0);
  assert.ok(mainRoadBlend(0.025) > 0 && mainRoadBlend(0.025) < 1);
});

test('main road strips are clipped at split boundaries instead of overlaying branches', () => {
  const zone = splitSchedule(6)[0]!;
  const entry = zone.at - 110;
  const exit = zone.at + zone.length + 110;
  const before = roadSurfaceSegment(entry - 2, 8, [], 6);
  assert.ok(before);
  assert.equal(before.center + before.depth / 2, entry);
  assert.equal(roadSurfaceSegment(entry + 10, 8, [], 6), undefined);
  const after = roadSurfaceSegment(exit + 2, 8, [], 6);
  assert.ok(after);
  assert.equal(after.center - after.depth / 2, exit);
  const road = new Road();
  road.update(zone.at + CONFIG.playerZ, [], 1, [], 0, [], 6);
  assert.ok(
    road.group.children
      .filter((child) => child.name === 'road-strip')
      .every((child) => !child.visible),
  );
});

test('jump landings continue flat into their surface without a second ramp', () => {
  const game = new GameModel(() => 0.5);
  game.startLevel(4);
  const jump = game.levelJumps[0]!;
  const patch = game.levelPatches.find((item) => item.id === 100 + jump.id);
  assert.ok(patch);
  assert.equal(patch.at, jump.at + jump.length);
  assert.equal(patch.fadeStart, false);
  assert.ok(patch.length >= 22);
  const road = new Road();
  road.update(
    jump.at + CONFIG.playerZ,
    game.levelJumps,
    1,
    game.levelPatches,
    0,
    [],
    4,
  );
  const group = road.group.getObjectByName(`bridge-jump-${jump.id}`);
  const gap = group?.getObjectByName('jump-gap');
  const landing = group?.getObjectByName('jump-landing');
  assert.ok(gap instanceof Mesh);
  assert.equal(landing, undefined);
  assert.equal(gap.geometry.getAttribute('position').getY(0), 0);
});

test('split barriers are continuous curved rails instead of segmented boxes', () => {
  const road = new Road();
  const zone = splitSchedule(6)[1]!;
  const world = zone.at + zone.length * 0.25;
  road.update(world + CONFIG.playerZ, [], 1, [], 0, [], 6);
  const rail = road.group.getObjectByName('split-barrier-4-right');
  assert.ok(rail instanceof Mesh);
  const positions = rail.geometry.getAttribute('position');
  const segments = positions.count / 2 - 1;
  const start = zone.at - 110;
  const length = zone.length + 220;
  const index = Math.round(((world - start) / length) * segments);
  const sample = start + (index / segments) * length;
  const branch = splitRibbonGeometry(sample, 6, 1, zone.lanes * 4);
  const expected = roadPoint(
    sample,
    world,
    1,
    6,
    branch.offset + branch.width / 2 - 0.1,
  );
  const origin = roadPoint(start, world, 1, 6);
  assert.ok(
    Math.abs(positions.getX(index * 2) - (expected.x - origin.x)) < 0.001,
  );
  assert.ok(Math.abs(positions.getZ(index * 2) - expected.z) < 0.001);
  assert.ok(
    Math.abs(positions.getY(index * 2 + 1) - positions.getY(index * 2) - 0.7) <
      0.001,
  );
  const a = (index - 8) * 2;
  const b = index * 2;
  const c = (index + 8) * 2;
  const cross =
    (positions.getX(b) - positions.getX(a)) *
      (positions.getZ(c) - positions.getZ(a)) -
    (positions.getZ(b) - positions.getZ(a)) *
      (positions.getX(c) - positions.getX(a));
  assert.ok(Math.abs(cross) > 1);
});

test('flyover road markings draw farther ahead and fade in earlier', () => {
  const road = new Road();
  const zone = splitSchedule(3)[0]!;
  road.update(zone.at - 300, [], 1, [], 0, [], 3);
  assert.equal(road.group.getObjectByName('split-road-1')?.visible, true);
  road.update(zone.at - 340, [], 1, [], 0, [], 3);
  assert.equal(road.group.getObjectByName('split-road-1')?.visible, false);
  assert.equal(CONFIG.splitDrawDistance, 320);
  assert.ok(CONFIG.splitMarkingFade < 0.4);
  assert.ok(CONFIG.bridgeDrawDistance > 220);
  assert.ok(CONFIG.roadMarkingDrawDistance >= 250);
});

test('real scenery has intermittent shores and safe clearance on level ten', () => {
  assert.equal(shoreProfile(0, 10).water, 0);
  assert.ok(
    Array.from({ length: 100 }, (_, i) => shoreProfile(i * 30, 10).water).some(
      (water) => water > 0.5,
    ),
  );
  assert.ok(sceneryOffset(0, 10, -1, 0) - roadWidth(0) / 2 >= 7);
  const road = new Road();
  assert.ok(road.group.getObjectByName('roadside-bush-1'));
  assert.ok(road.group.getObjectByName('roadside-fence-1'));
  assert.ok(road.group.getObjectByName('roadside-animal-1'));
  const water = road.group.getObjectByName('real-water');
  assert.ok(water instanceof Mesh);
  const width = () => {
    const positions = water.geometry.getAttribute('position');
    let max = 0;
    for (let i = 0; i < positions.count; i += 2)
      max = Math.max(
        max,
        Math.hypot(
          positions.getX(i + 1) - positions.getX(i),
          positions.getZ(i + 1) - positions.getZ(i),
        ),
      );
    return max;
  };
  road.update(CONFIG.playerZ, [], 1, [], 0, [], 10);
  assert.equal(width(), 0);
  road.update(300 + CONFIG.playerZ, [], 1, [], 0, [], 10);
  assert.ok(width() > 5);
});

test('road surfaces blend inside the asphalt without an overlay or a halfway fade', () => {
  const road = new Road();
  const patch = {
    id: 1,
    kind: 'sand' as const,
    at: 100,
    time: 0,
    duration: CONFIG.roadPatchDuration,
    length: RACE_PACE * CONFIG.roadPatchDuration,
  };
  road.update(110, [], 1, [patch], 0, [], 1);
  assert.equal(road.group.getObjectByName('road-patch-1'), undefined);
  const mesh = road.group.children.find(
    (child) =>
      child.name === 'road-strip' &&
      child.visible &&
      child instanceof Mesh &&
      child.material instanceof MeshStandardMaterial &&
      child.material.customProgramCacheKey() === 'road-surfaces',
  );
  assert.ok(mesh instanceof Mesh);
  assert.ok(mesh.material instanceof MeshStandardMaterial);
  assert.equal(mesh.material.transparent, false);
  assert.equal(mesh.material.depthWrite, true);
  assert.equal(mesh.material.customProgramCacheKey(), 'road-surfaces');
  assert.ok(
    road.group.children.some(
      (child) =>
        child.name === 'road-strip' &&
        child.visible &&
        child instanceof Mesh &&
        child.material instanceof MeshStandardMaterial &&
        child.material.customProgramCacheKey() !== 'road-surfaces',
    ),
  );
  const shader = {
    uniforms: {} as Record<string, { value: unknown }>,
    vertexShader: '#include <common>\n#include <begin_vertex>',
    fragmentShader: '#include <common>\n#include <map_fragment>',
  };
  Reflect.apply(mesh.material.onBeforeCompile, mesh.material, [shader]);
  assert.match(shader.vertexShader, /vRoadWorld = roadWorld/);
  assert.match(
    shader.fragmentShader,
    /smoothstep\(vRoadPatch\.x, vRoadPatch\.x \+ vRoadPatch\.z/,
  );
  assert.match(
    shader.fragmentShader,
    /smoothstep\(vRoadPatch\.y - vRoadPatch\.w, vRoadPatch\.y/,
  );
  assert.match(shader.fragmentShader, /diffuseColor\.rgb = mix/);
  assert.ok(shader.uniforms.roadGravel);
  assert.ok(shader.uniforms.roadSnow);
  const range = mesh.geometry.getAttribute('roadPatch');
  assert.deepEqual(
    [range.getX(0), range.getY(0), range.getZ(0), range.getW(0)],
    [patch.at, patch.at + patch.length, 8, 8],
  );
  assert.equal(mesh.geometry.getAttribute('roadKind').getX(0), 3);
  const uv = mesh.geometry.getAttribute('uv');
  const world = mesh.geometry.getAttribute('roadWorld');
  assert.ok(world);
  assert.ok(uv.getY(0) > 0);
  assert.equal(world.getX(0), world.getX(1));
  assert.ok(world.getX(world.count - 1) > world.getX(0));
  assert.equal(mesh.geometry.getAttribute('position').getY(0), 0);
  road.update(110, [], 1, [], 0, [], 1);
  assert.ok(
    road.group.children
      .filter((child) => child.name === 'road-strip' && child instanceof Mesh)
      .every(
        (child) =>
          child instanceof Mesh &&
          child.material instanceof MeshStandardMaterial &&
          child.material.customProgramCacheKey() !== 'road-surfaces',
      ),
  );
});

test('gravel and snow patches never overlap jump gaps or their landing surfaces', () => {
  assert.ok(CONFIG.roadPatchDuration > 4);
  for (const level of LEVELS) {
    const times = [...level.gravel, ...level.snow].sort((a, b) => a - b);
    for (const [index, time] of times.entries()) {
      const start = time * RACE_PACE;
      const end = start + RACE_PACE * CONFIG.roadPatchDuration;
      if (index > 0)
        assert.ok(
          start - times[index - 1]! * RACE_PACE >=
            RACE_PACE * CONFIG.roadPatchDuration + 8,
        );
      for (const jump of level.jumps) {
        const jumpStart = jump.time * RACE_PACE;
        const jumpEnd = jumpStart + jump.length + CONFIG.landingMinLength;
        assert.ok(
          end <= jumpStart - 8 || start >= jumpEnd + 8,
          `level ${level.id} patch ${start} overlaps jump ${jumpStart}`,
        );
      }
    }
  }
  assert.equal(LEVELS[5]!.snow.length, 3);
  assert.equal(LEVELS[9]!.gravel.length, 4);
  assert.equal(LEVELS[9]!.snow.length, 4);
});

test('alternative surfaces stay active through their extended length', () => {
  const game = new GameModel(() => 0.5);
  game.startLevel(4);
  const gravel = game.levelConfig.gravel[0]!;
  game.distance = (gravel + 4.1) * RACE_PACE + CONFIG.playerZ;
  assert.equal(game.gravelActive, true);
  game.distance =
    (gravel + CONFIG.roadPatchDuration + 0.1) * RACE_PACE + CONFIG.playerZ;
  assert.equal(game.gravelActive, false);
  game.startLevel(6);
  const snow = game.levelConfig.snow[0]!;
  game.distance = (snow + 4.1) * RACE_PACE + CONFIG.playerZ;
  assert.equal(game.snowActive, true);
  game.distance =
    (snow + CONFIG.roadPatchDuration + 0.1) * RACE_PACE + CONFIG.playerZ;
  assert.equal(game.snowActive, false);
});

test('Escape is recognized across desktop key variants', () => {
  assert.equal(
    isEscapeKey({ key: 'Escape', code: 'Escape', keyCode: 27 }),
    true,
  );
  assert.equal(isEscapeKey({ key: 'Esc', code: '', keyCode: 0 }), true);
  assert.equal(isEscapeKey({ key: '', code: '', keyCode: 27 }), true);
  assert.equal(
    isEscapeKey({ key: 'Enter', code: 'Enter', keyCode: 13 }),
    false,
  );
});

test('real terrain textures follow the level environment and the sun stays fixed in world space', () => {
  const road = new Road();
  const ground = road.group.getObjectByName('real-ground');
  assert.ok(ground instanceof Mesh);
  assert.ok(ground.material instanceof MeshStandardMaterial);
  const snow = ground.material.map;
  road.setTheme(7);
  const sand = ground.material.map;
  road.setTheme(9);
  const gravel = ground.material.map;
  assert.notEqual(snow, sand);
  assert.notEqual(sand, gravel);
  assert.equal(LEVEL_THEMES[0].terrain, 'snow');
  assert.equal(LEVEL_THEMES[6].terrain, 'sand');
  assert.equal(LEVEL_THEMES[8].terrain, 'gravel');
  const samples = [0, 0.15, 0.3, 0.45, 0.6, 0.75].map((fraction) =>
    sunPosition(RACE_DISTANCE * fraction, 1, 0, 16, 28),
  );
  assert.ok(samples.some((sample) => sample.visible));
  assert.ok(samples.some((sample) => !sample.visible));
  assert.ok(new Set(samples.map((sample) => Math.round(sample.x))).size > 2);
});

test('levels use matching lighting and the night level has stars and headlights', () => {
  const day = levelLighting(LEVEL_THEMES[3]);
  const night = levelLighting(LEVEL_THEMES[7]);
  const dusk = levelLighting(LEVEL_THEMES[8]);
  assert.equal(LEVEL_THEMES[7].lighting, 'night');
  assert.equal(LEVEL_THEMES[7].terrain, 'sand');
  assert.ok(night.ambient < day.ambient / 4);
  assert.ok(night.sun < day.sun / 4);
  assert.equal(night.sunVisible, false);
  assert.equal(night.clouds, 0);
  assert.ok(night.stars > 50);
  assert.equal(night.headlights, 1);
  assert.ok(dusk.headlights > 0 && dusk.headlights < night.headlights);
  assert.ok(levelLighting(LEVEL_THEMES[1]).fogFar < day.fogFar);
  assert.ok(levelLighting(LEVEL_THEMES[6]).sunHeight < day.sunHeight);
  assert.match(trackNote(8), /night/);
  assert.match(trackScene(8), /night-star/);
  const car = createCar();
  assert.equal(car.headlights.visible, false);
  setCarLighting(car, night.headlights);
  assert.equal(car.headlights.visible, true);
  assert.equal(car.headlights.children.length, 2);
  assert.ok(car.headlightMaterial.opacity > 0.5);
  assert.ok(car.headlights.children[0]!.scale.y > 15);
  setCarLighting(car, 0);
  assert.equal(car.headlights.visible, false);
  assert.equal(car.headlightMaterial.opacity, 0);
  const texture = headlightTexture();
  const data = texture.image.data;
  assert.ok(data);
  assert.ok(data[3] === 0);
  assert.ok(data.some((value, index) => index % 4 === 3 && value > 100));
});

test('terrain hills are radial mounds without flat square surfaces over the road', () => {
  const road = new Road();
  const hills = road.group.getObjectByName('real-hills');
  assert.ok(hills instanceof Mesh);
  const positions = hills.geometry.getAttribute('position');
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const z = positions.getZ(i);
    assert.ok(x * x + z * z <= 1.0001);
    assert.ok(!(Math.abs(x) > 0.99 && Math.abs(z) > 0.99));
  }
  assert.ok(positions.getY(0) > 0.8);
  assert.ok(positions.getY(positions.count - 1) < 0.001);
  assert.ok(hills.geometry.getAttribute('uv'));
  assert.equal(hillVisibility(-20), 0);
  assert.equal(hillVisibility(-45), 1);
});

test('roadside obstacles stay at their fixed road-relative position', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.level = 1;
  const obstacle = game.levelObstacles[0]!;
  const road = new Road();
  road.update(obstacle.at + CONFIG.playerZ, [], 1, [], 0, [obstacle], 1);
  const visual = road.group.getObjectByName('road-obstacle-1');
  assert.ok(visual);
  const offset =
    obstacle.side *
    (roadWidth(obstacle.at) / 2 + (obstacle.kind === 'hay' ? 0.4 : 1));
  const point = roadPoint(obstacle.at, obstacle.at, 1, 1, offset);
  assert.equal(visual.position.x, point.x);
  assert.equal(visual.position.z, point.z);
  assert.equal(visual.rotation.y, point.heading);
});

test('acceleration and braking respond independently', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  advance(game, 1, { ...emptyControls(), accelerate: true });
  assert.ok(game.speed > CONFIG.baseSpeed + 15);
  advance(game, 1, { ...emptyControls(), brake: true });
  assert.ok(game.speed < CONFIG.baseSpeed);
});

test('spawns three different enemies and moves them toward the player', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  advance(game, 5);
  assert.deepEqual(
    new Set(
      game.enemies
        .filter((enemy) => enemy.active)
        .map((enemy) => enemy.variant),
    ),
    new Set([0, 1, 2]),
  );
  const enemy = game.enemies.find((item) => item.active);
  assert.ok(enemy);
  const z = enemy.z;
  advance(game, 0.5);
  assert.ok(enemy.z > z);
});

test('held fire uses a cooldown and destroys an enemy for 10 bonus points', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = 1000;
  game.pickupNext = Infinity;
  game.turboNext = Infinity;
  game.step(1 / 60, { ...emptyControls(), shoot: true });
  assert.equal(game.bullets.filter((bullet) => bullet.active).length, 1);
  game.step(1 / 60, { ...emptyControls(), shoot: true });
  assert.equal(game.bullets.filter((bullet) => bullet.active).length, 1);
  const enemy = game.enemies[0];
  assert.ok(enemy);
  enemy.active = true;
  enemy.x = 0;
  enemy.z = 6;
  enemy.timer = 1000;
  enemy.target = 0;
  enemy.speed = 20;
  game.step(1 / 60, emptyControls());
  assert.equal(enemy.active, false);
  assert.equal(game.bonusScore, CONFIG.enemyScore);
  assert.ok(game.events.includes('enemy'));
});

test('player shots use their visible path and stronger enemies take multiple hits', () => {
  assert.equal(
    projectileHitsEnemy(
      { x: 10, z: 4 },
      { x: 10, z: 0 },
      { x: 10, z: 2 },
      { x: 10, z: 2, heading: 0 },
    ),
    true,
  );
  assert.equal(
    projectileHitsEnemy(
      { x: 13, z: 4 },
      { x: 13, z: 0 },
      { x: 10, z: 2 },
      { x: 10, z: 2, heading: 0 },
    ),
    false,
  );
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.turboNext = Infinity;
  const enemy = game.enemies[0]!;
  enemy.active = true;
  enemy.x = 0;
  enemy.target = 0;
  enemy.speed = 0;
  enemy.timer = Infinity;
  enemy.fireTimer = Infinity;
  enemy.variant = 2;
  enemy.health = 3;
  enemy.maxHealth = 3;
  for (const health of [2, 1, 0]) {
    enemy.z = -10;
    const bullet = game.bullets[0]!;
    bullet.active = true;
    bullet.x = 0;
    bullet.z = -8;
    bullet.vx = 0;
    delete bullet.launch;
    game.step(0.05, emptyControls());
    assert.equal(enemy.health, health);
    assert.equal(enemy.active, health > 0);
    assert.equal(bullet.active, false);
    assert.equal(enemy.hitFlash > 0, health > 0);
  }
  assert.equal(game.enemyKills, 1);
  assert.equal(game.bonusScore, CONFIG.enemyScore);
});

test('pickup multipliers double, cap, and award points for every pickup', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = 1000;
  game.pickupNext = Infinity;
  for (const [index, kind] of (
    [
      'fire',
      'fire',
      'fire',
      'fire',
      'speed',
      'speed',
      'speed',
      'speed',
      'speed',
      'speed',
      'speed',
      'speed',
      'speed',
    ] as const
  ).entries()) {
    const pickup = game.pickups[0];
    assert.ok(pickup);
    pickup.active = true;
    pickup.kind = kind;
    pickup.x = 0;
    pickup.z = CONFIG.playerZ;
    game.step(1 / 60, emptyControls());
    assert.equal(game.bonusScore, (index + 1) * CONFIG.pickupScore);
  }
  assert.equal(game.fireMultiplier, 8);
  assert.equal(game.speedMultiplier, 5);
  game.step(1 / 60, { ...emptyControls(), shoot: true });
  assert.equal(game.bullets.filter((bullet) => bullet.active).length, 8);
});

test('shield blocks collision damage for exactly ten seconds', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = 1000;
  game.pickupNext = Infinity;
  const pickup = game.pickups[0];
  const enemy = game.enemies[0];
  assert.ok(pickup);
  assert.ok(enemy);
  pickup.active = true;
  pickup.kind = 'shield';
  pickup.x = 0;
  pickup.z = CONFIG.playerZ;
  game.step(1 / 60, emptyControls());
  assert.equal(game.shield, CONFIG.shieldDuration);
  enemy.active = true;
  enemy.x = 0;
  enemy.z = CONFIG.playerZ;
  enemy.target = 0;
  enemy.timer = 1000;
  enemy.speed = CONFIG.baseSpeed;
  game.step(1 / 60, emptyControls());
  assert.equal(game.damage, 0);
  for (let i = 0; i < 600; i++) {
    game.playerX = 0;
    game.step(1 / 60, emptyControls());
  }
  assert.equal(game.shield, 0);
  enemy.active = true;
  enemy.x = 0;
  enemy.z = CONFIG.playerZ;
  game.playerX = 0;
  game.collisionCooldown = 0;
  game.step(1 / 60, emptyControls());
  assert.ok(game.damage >= 1 && game.damage <= 10);
});

test('damage reaches 100, ends gameplay, and restart resets all state', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = 1000;
  game.pickupNext = Infinity;
  game.damage = 98;
  const enemy = game.enemies[0];
  assert.ok(enemy);
  enemy.active = true;
  enemy.x = 0;
  enemy.z = CONFIG.playerZ;
  enemy.target = 0;
  enemy.timer = 1000;
  enemy.speed = CONFIG.baseSpeed;
  game.step(1 / 60, emptyControls());
  assert.equal(game.damage, 100);
  assert.equal(game.status, 'over');
  assert.ok(game.events.includes('over'));
  const distance = game.distance;
  advance(game, 1);
  assert.equal(game.distance, distance);
  game.start();
  assert.equal(game.status, 'playing');
  assert.equal(game.damage, 0);
  assert.equal(game.score, 0);
  assert.equal(game.fireMultiplier, 1);
  assert.equal(game.speedMultiplier, 1);
  assert.equal(game.bullets.filter((bullet) => bullet.active).length, 0);
});

test('finishes at 180 seconds, shows a physical line and awards distance points', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = 1000;
  game.pickupNext = Infinity;
  game.turboNext = Infinity;
  for (let i = 0; i < (CONFIG.duration - 2) * 60; i++) {
    game.playerX = 0;
    game.step(1 / 60, emptyControls());
  }
  assert.equal(game.status, 'playing');
  assert.ok(game.finishZ < -20);
  game.playerX = 0;
  advance(game, 2.1);
  assert.equal(game.status, 'complete');
  assert.ok(Math.abs(game.finishZ - CONFIG.playerZ) < 0.01);
  assert.ok(game.score >= 2900);
  assert.ok(game.events.includes('complete'));
  const distance = game.distance;
  advance(game, 2);
  assert.equal(game.distance, distance);
});

test('fixed level maps take 180 seconds at normal speed and finish faster with acceleration', () => {
  const normal = new GameModel(() => 0.5);
  const accelerated = new GameModel(() => 0.5);
  for (const game of [normal, accelerated]) {
    game.start();
    game.enemyTimer = Infinity;
    game.pickupNext = Infinity;
    game.turboNext = Infinity;
  }
  for (let i = 0; i < 110 * 60; i++) {
    normal.playerX = 0;
    accelerated.playerX = 0;
    normal.step(1 / 60, emptyControls());
    accelerated.step(1 / 60, { ...emptyControls(), accelerate: true });
  }
  assert.equal(normal.status, 'playing');
  assert.equal(accelerated.status, 'complete');
  assert.ok(accelerated.realElapsed < CONFIG.duration);
  assert.ok(accelerated.distance >= RACE_DISTANCE);
  assert.equal(accelerated.elapsed, CONFIG.duration);
  normal.level = 4;
  const jump = normal.levelJumps[0]!.at;
  normal.speedMultiplier = 4;
  normal.speed = CONFIG.maxSpeed;
  assert.equal(normal.levelJumps[0]!.at, jump);
  assert.ok(
    normal.levelPatches.every((patch) => patch.at < RACE_DISTANCE + 100),
  );
});

test('movement is frame-rate independent and fast pickups cannot tunnel through the car', () => {
  const first = new GameModel(() => 0.5);
  const second = new GameModel(() => 0.5);
  first.start();
  second.start();
  for (const game of [first, second]) {
    game.enemyTimer = 1000;
    game.pickupNext = Infinity;
  }
  for (let i = 0; i < 120; i++) first.step(1 / 60, emptyControls());
  for (let i = 0; i < 60; i++) second.step(1 / 30, emptyControls());
  assert.ok(Math.abs(first.distance - second.distance) < 0.001);
  const pickup = first.pickups[0];
  assert.ok(pickup);
  first.playerX = 0;
  first.speedMultiplier = 4;
  pickup.active = true;
  pickup.kind = 'fire';
  pickup.x = 0;
  pickup.z = CONFIG.playerZ - 4;
  first.step(0.05, emptyControls());
  assert.equal(pickup.active, false);
  assert.equal(first.fireMultiplier, 2);
});

test('environment changes scenery without altering gameplay state', () => {
  const road = new Road();
  const natural = road.group.getObjectByName('natural-scenery');
  const neon = road.group.getObjectByName('neon-scenery');
  assert.ok(natural);
  assert.ok(neon);
  assert.equal(natural.visible, true);
  assert.equal(neon.visible, false);
  road.setEnvironment('sci-fi');
  assert.equal(natural.visible, false);
  assert.equal(neon.visible, true);
  road.setEnvironment('real');
  assert.equal(natural.visible, true);
  assert.equal(neon.visible, false);
});

test('sustained acceleration earns points faster and braking earns them slower', () => {
  const accelerated = new GameModel(() => 0.5);
  const braking = new GameModel(() => 0.5);
  const coasting = new GameModel(() => 0.5);
  for (const game of [accelerated, braking, coasting]) {
    game.start();
    game.enemyTimer = Infinity;
    game.pickupNext = Infinity;
    game.speed = CONFIG.baseSpeed;
  }
  advance(accelerated, 1, { ...emptyControls(), accelerate: true });
  advance(braking, 1, { ...emptyControls(), brake: true });
  advance(coasting, 1);
  assert.ok(accelerated.score > braking.score * 3);
  assert.ok(coasting.score > braking.score);
  const boosted = new GameModel(() => 0.5);
  boosted.start();
  boosted.enemyTimer = Infinity;
  boosted.pickupNext = Infinity;
  boosted.speed = CONFIG.maxSpeed;
  boosted.accelerationTime = 5;
  boosted.step(0.05, { ...emptyControls(), accelerate: true });
  assert.ok(
    boosted.distancePoints >
      CONFIG.maxSpeed * 0.05 * CONFIG.distanceScore * CONFIG.worldPace * 1.8,
  );
});

test('off-road steering loses grip and a full crash respawns at the same distance with half power', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.speedMultiplier = 4;
  game.fireMultiplier = 8;
  game.playerX = roadWidth(0) / 2 - 0.4;
  game.step(1 / 60, emptyControls());
  assert.equal(game.offRoad, true);
  assert.equal(game.status, 'playing');
  game.playerX =
    playerBoundary(game.distance - CONFIG.playerZ, 1) +
    CONFIG.crashMargin +
    0.1;
  game.step(1 / 60, emptyControls());
  const crashDistance = game.distance;
  assert.equal(game.crashes, 1);
  assert.equal(game.status, 'playing');
  assert.equal(game.playerX, 0);
  assert.equal(game.speedMultiplier, 2);
  assert.equal(game.fireMultiplier, 4);
  assert.ok(game.respawnTimer > 0);
  assert.ok(game.events.includes('crash'));
  assert.ok(game.bursts.some((burst) => burst.kind === 'explosion'));
  assert.equal(game.damage, 20);
  advance(game, 0.5);
  assert.equal(game.distance, crashDistance);
  advance(game, 0.5);
  assert.equal(game.respawnTimer, 0);
  assert.ok(game.distance > crashDistance);
});

test('bridge jumps require their speed threshold and failures land in a recoverable surface', () => {
  const jump = LEVELS[3]!.jumps[0];
  assert.ok(jump);
  const failing = new GameModel(() => 0.5);
  failing.start();
  failing.level = 4;
  failing.enemyTimer = Infinity;
  failing.pickupNext = Infinity;
  beforeJump(failing, jump.time);
  failing.step(0.05, emptyControls());
  assert.equal(failing.status, 'playing');
  assert.equal(failing.damage, 0);
  assert.ok(failing.landing);
  assert.ok(failing.levelJumps[0]!.length <= 70);
  assert.ok(failing.events.includes('landing'));
  const passing = new GameModel(() => 0.5);
  passing.start();
  passing.level = 4;
  passing.enemyTimer = Infinity;
  passing.pickupNext = Infinity;
  passing.speedMultiplier = 4;
  passing.speed = CONFIG.maxSpeed;
  beforeJump(passing, jump.time);
  passing.step(0.05, { ...emptyControls(), accelerate: true });
  assert.equal(passing.status, 'playing');
  assert.equal(passing.jump?.id, 1);
  passing.distance += jump.length + 1;
  passing.step(0.05, { ...emptyControls(), accelerate: true });
  assert.equal(passing.jump, undefined);
  const hard = LEVELS[2]!.jumps[0];
  assert.ok(hard);
  const tooSlow = new GameModel(() => 0.5);
  tooSlow.start();
  tooSlow.level = 3;
  tooSlow.speedMultiplier = 1;
  beforeJump(tooSlow, hard.time);
  tooSlow.step(0.05, emptyControls());
  assert.equal(tooSlow.status, 'playing');
  assert.ok(tooSlow.landing);
  const faster = new GameModel(() => 0.5);
  faster.start();
  faster.level = 3;
  faster.speedMultiplier = 4;
  faster.speed = CONFIG.maxSpeed;
  beforeJump(faster, hard.time);
  faster.step(0.05, { ...emptyControls(), accelerate: true });
  assert.equal(faster.jump?.id, 1);
});

test('pickup schedules are sparse but provide enough speed before each level jump', () => {
  const easy = pickupSchedule(LEVELS[0]!);
  const hard = pickupSchedule(LEVELS[3]!);
  assert.equal(easy.length, 4);
  assert.equal(hard.length, 10);
  assert.equal(hard.filter((item) => item.kind === 'speed').length, 8);
  assert.equal(
    LEVELS.flatMap((level) => pickupSchedule(level)).filter(
      (item) => item.kind === 'fire',
    ).length,
    14,
  );
  assert.ok(
    hard.filter((item) => item.kind === 'speed' && item.time < 55).length >= 6,
  );
  assert.equal(junctionAt(JUNCTIONS[0]!.at)?.side, -1);
  assert.ok(
    playerBoundary(JUNCTIONS[0]!.at, -1) > playerBoundary(JUNCTIONS[0]!.at, 1),
  );
});

test('boost timing and turbo positions vary without dropping required upgrades', () => {
  for (const level of LEVELS) {
    const early = pickupSchedule(level, () => 0);
    const late = pickupSchedule(level, () => 0.99);
    assert.equal(early.length, late.length);
    assert.deepEqual(
      early.map((item) => item.kind).sort(),
      late.map((item) => item.kind).sort(),
    );
    assert.ok(early.some((item, index) => item.time !== late[index]!.time));
    for (const schedule of [early, late]) {
      assert.ok(
        schedule.every(
          (item, index) => index === 0 || item.time > schedule[index - 1]!.time,
        ),
      );
      const speed = schedule.filter((item) => item.kind === 'speed');
      const jump = level.jumps[0];
      if (jump && jump.required > 1)
        assert.ok(
          speed.filter((item) => item.time < jump.time - 3).length >=
            Math.ceil((jump.required - 1) / CONFIG.speedStep),
        );
    }
    const first = turboSchedule(level.id, () => 0);
    const second = turboSchedule(level.id, () => 0.99);
    assert.equal(first.length, 2);
    assert.equal(second.length, 2);
    assert.ok(first[1]!.at - first[0]!.at >= 300);
    assert.ok(second[1]!.at - second[0]!.at >= 300);
    for (const turbo of [...first, ...second]) {
      assert.ok(turbo.at >= CONFIG.pickupSpawnLead);
      assert.ok(
        turbo.at +
          CONFIG.baseSpeed *
            CONFIG.turboMultiplier *
            CONFIG.worldPace *
            CONFIG.turboDuration +
          CONFIG.turboMargin <=
          turbo.end,
      );
    }
  }
});

test('each run keeps its randomized schedule and varies pickup and enemy lanes', () => {
  const low = new GameModel(() => 0);
  const high = new GameModel(() => 0.99);
  for (const game of [low, high]) {
    game.start();
    game.enemyTimer = Infinity;
    game.turboNext = Infinity;
    const next = game.pickupNext;
    game.step(0.01, emptyControls());
    assert.equal(game.pickupNext, next);
    setRaceTime(game, next);
    game.step(0.01, emptyControls());
    assert.ok(
      game.pickups.some((pickup) => pickup.active && pickup.kind === 'speed'),
    );
  }
  assert.notEqual(low.pickupNext, high.pickupNext);
  assert.equal(low.pickups.find((pickup) => pickup.active)?.x, -2);
  assert.equal(high.pickups.find((pickup) => pickup.active)?.x, 2);
  for (const game of [low, high]) {
    game.start();
    game.pickupNext = Infinity;
    game.turboNext = Infinity;
    for (let i = 0; i < 4; i++) {
      game.enemyTimer = 0;
      game.step(0.01, emptyControls());
    }
    assert.equal(
      new Set(
        game.enemies
          .filter((enemy) => enemy.active)
          .map((enemy) => enemy.variant),
      ).size,
      3,
    );
    assert.ok(game.enemies.some((enemy) => enemy.active && enemy.fromBehind));
  }
  assert.notEqual(low.enemies[0]!.x, high.enemies[0]!.x);
});

test('bridge gaps and junction branches are physically rendered at their road positions', () => {
  const road = new Road();
  road.update(0);
  const jump = road.group.getObjectByName('bridge-jump-1');
  const junction = road.group.getObjectByName(
    `road-junction-${JUNCTIONS[0]!.at}`,
  );
  assert.ok(jump);
  assert.ok(junction);
  assert.equal(jump.visible, false);
  assert.equal(junction.visible, false);
  road.update(JUNCTIONS[0]!.at + CONFIG.playerZ);
  assert.equal(junction.visible, true);
  road.update(JUMPS[0]!.at + CONFIG.playerZ);
  assert.equal(jump.visible, true);
  const strip = road.group.children.find(
    (child) => child.name === 'road-strip' && !child.visible,
  );
  assert.ok(strip);
  assert.equal(strip.visible, false);
});

test('junctions switch worlds based on the car lane and reset on restart', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.distance = JUNCTIONS[0]!.at + CONFIG.playerZ - 0.1;
  game.playerX = -8;
  game.step(0.05, emptyControls());
  assert.equal(game.environment, 'sci-fi');
  assert.ok(game.events.includes('world'));
  game.start();
  assert.equal(game.environment, 'real');
  game.distance = JUNCTIONS[0]!.at + CONFIG.playerZ - 0.1;
  game.playerX = 0;
  game.step(0.05, emptyControls());
  assert.equal(game.environment, 'real');
});

test('wide zones offer outer-lane premium pickups before a sharp narrowing', () => {
  const zone = WIDE_ZONES[0];
  assert.ok(zone);
  assert.ok(roadWidth(zone.at) >= 20);
  assert.ok(roadWidth(zone.at + 100) <= 12.5);
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.distance = zone.at + CONFIG.playerZ;
  game.playerX = zone.side * (roadWidth(zone.at) / 2 - 1.2);
  game.step(1 / 60, emptyControls());
  assert.equal(game.bonusScore, CONFIG.bonusPickupScore);
  assert.ok(game.bonusTimer > 0);
});

test('long jumps require acceleration at takeoff and throughout the gap or land in a surface', () => {
  const jump = LEVELS[4]!.jumps[0];
  assert.ok(jump);
  assert.ok(jump.length >= 36);
  const noGas = new GameModel(() => 0.5);
  noGas.start();
  noGas.level = 5;
  noGas.speedMultiplier = 4;
  noGas.speed = CONFIG.maxSpeed;
  beforeJump(noGas, jump.time);
  noGas.step(0.05, emptyControls());
  assert.equal(noGas.status, 'playing');
  assert.ok(noGas.landing);
  const released = new GameModel(() => 0.5);
  released.start();
  released.level = 5;
  released.speedMultiplier = 4;
  released.speed = CONFIG.maxSpeed;
  beforeJump(released, jump.time);
  released.step(0.05, { ...emptyControls(), accelerate: true });
  assert.equal(released.status, 'playing');
  released.step(0.05, emptyControls());
  assert.equal(released.status, 'playing');
  assert.ok(released.landing);
});

test('jump warnings arrive early and slow motion gives time to react', () => {
  const jump = LEVELS[1]!.jumps[0];
  assert.ok(jump);
  const game = new GameModel(() => 0.5);
  game.start();
  game.level = 2;
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.speedMultiplier = 4;
  game.speed = CONFIG.maxSpeed;
  setRaceTime(game, jump.time - 3);
  game.distance = jump.time * RACE_PACE + CONFIG.playerZ - 3 * game.raceSpeed;
  assert.equal(game.upcomingJump?.id, 1);
  assert.equal(game.slowMotion, false);
  setRaceTime(game, jump.time - 1);
  game.distance = jump.time * RACE_PACE + CONFIG.playerZ - game.raceSpeed;
  assert.equal(game.slowMotion, true);
  const before = game.distance;
  game.step(0.05, { ...emptyControls(), accelerate: true });
  assert.ok(game.distance - before < CONFIG.maxSpeed * 4 * 0.05 * 0.6);
  assert.equal(game.status, 'playing');
});

test('a failed jump enters a surface and recovers without Game Over', () => {
  const jump = LEVELS[1]!.jumps[0];
  assert.ok(jump);
  const game = new GameModel(() => 0.5);
  game.start();
  game.level = 2;
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  beforeJump(game, jump.time);
  game.step(0.05, emptyControls());
  assert.equal(game.status, 'playing');
  assert.equal(game.showGameOver, false);
  assert.equal(game.fallTimer, 0);
  assert.ok(game.landing);
  assert.equal(game.events.includes('over'), false);
  game.distance = game.landing.start + game.landing.length + CONFIG.playerZ + 1;
  game.step(0.05, emptyControls());
  assert.equal(game.landing, undefined);
  assert.equal(game.status, 'playing');
});

test('roadside jump warnings are visible before the gap', () => {
  const road = new Road();
  const warning = road.group.getObjectByName('jump-warning-1');
  assert.ok(warning);
  road.update(0);
  assert.equal(warning.visible, false);
  road.update(JUMPS[0]!.at - 150);
  assert.equal(warning.visible, true);
});

test('fire pickups expire after ten seconds and staggered boosts drop one tier at a time', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  const collect = () => {
    const pickup = game.pickups[0];
    assert.ok(pickup);
    pickup.active = true;
    pickup.kind = 'fire';
    pickup.x = 0;
    pickup.z = CONFIG.playerZ;
    game.playerX = 0;
    game.step(1 / 60, emptyControls());
  };
  collect();
  assert.equal(game.fireMultiplier, 2);
  advance(game, 3);
  collect();
  assert.equal(game.fireMultiplier, 4);
  advance(game, 7.1);
  assert.equal(game.fireMultiplier, 2);
  advance(game, 3);
  assert.equal(game.fireMultiplier, 1);
});

test('80 percent fire pickup collection locks x8 and missing pickups can unlock it', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  for (let i = 0; i < 3; i++) {
    const pickup = game.pickups[0];
    assert.ok(pickup);
    pickup.active = true;
    pickup.kind = 'fire';
    pickup.x = 0;
    pickup.z = CONFIG.playerZ;
    game.step(1 / 60, emptyControls());
  }
  assert.equal(game.fireMultiplier, 8);
  assert.equal(game.firePowerLocked, true);
  advance(game, 11);
  assert.equal(game.fireMultiplier, 8);
  const miss = game.pickups[0];
  assert.ok(miss);
  miss.active = true;
  miss.kind = 'fire';
  miss.x = 6;
  miss.z = CONFIG.playerZ + 2.4;
  game.step(1 / 60, emptyControls());
  assert.equal(game.fireEncountered, 4);
  assert.equal(game.firePickupRate, 0.75);
  assert.equal(game.firePowerLocked, false);
  assert.equal(game.fireMultiplier, 4);
});

test('the default road has four lanes and procedural surfaces are textured', () => {
  assert.ok(roadWidth(0) >= 15);
  const road = new Road();
  assert.equal(
    road.group.children.filter((child) => child.name === 'lane-divider').length,
    120,
  );
  const texture = surfaceTexture('asphalt');
  assert.equal(texture.image.width, 512);
  assert.equal(texture.image.height, 512);
  assert.ok(texture.image.data);
  assert.equal(texture.image.data.length, 512 * 512 * 4);
});

test('cars use curved body and cabin geometry rather than box-only silhouettes', () => {
  const car = createCar();
  const body = car.group.getObjectByName('car-body');
  const cabin = car.group.getObjectByName('car-cabin');
  assert.ok(body);
  assert.ok(cabin);
  assert.ok(body instanceof Mesh);
  assert.ok(cabin instanceof Mesh);
  assert.ok(body.geometry.getAttribute('position').count > 50);
  assert.ok(cabin.geometry.getAttribute('position').count > 20);
});

test('enemies can approach from behind and fire toward the player from either direction', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  for (let i = 0; i < 4; i++) {
    game.enemyTimer = 0;
    game.step(0.05, emptyControls());
  }
  const behind = game.enemies.find((enemy) => enemy.fromBehind);
  assert.ok(behind);
  assert.ok(behind.z > CONFIG.playerZ);
  assert.ok(behind.z >= 27);
  behind.x = 0;
  behind.z = 20;
  behind.fireTimer = 0;
  game.step(0.05, emptyControls());
  const rearShot = game.enemyBullets.find((bullet) => bullet.active);
  assert.ok(rearShot);
  assert.ok(rearShot.vz < 0);
  assert.ok(game.rearWarning > 0);
  assert.ok(game.events.includes('enemy-shoot'));
  assert.equal(getHazard(game)?.icon, WARNING_ICON);
  const front = game.enemies[0];
  assert.ok(front);
  front.active = true;
  front.fromBehind = false;
  front.x = 0;
  front.z = -15;
  front.speed = 25;
  front.fireTimer = 0;
  game.step(0.05, emptyControls());
  const frontShot = game.enemyBullets.find(
    (bullet) => bullet.active && bullet.vz > 0,
  );
  assert.ok(frontShot);
});

test('enemy bullets damage the player but can be dodged or blocked by shield', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  const bullet = game.enemyBullets[0];
  assert.ok(bullet);
  bullet.active = true;
  bullet.x = 0;
  bullet.z = CONFIG.playerZ - 1;
  bullet.vz = CONFIG.enemyProjectileSpeed;
  game.step(0.05, emptyControls());
  assert.equal(game.damage, CONFIG.enemyAmmoDamage.bullet);
  game.playerX = 3;
  bullet.active = true;
  bullet.x = 0;
  bullet.z = CONFIG.playerZ - 1;
  game.step(0.05, emptyControls());
  assert.equal(game.damage, CONFIG.enemyAmmoDamage.bullet);
  game.playerX = 0;
  game.shield = 10;
  game.shotCooldown = 0;
  bullet.active = true;
  bullet.x = 0;
  bullet.z = CONFIG.playerZ - 1;
  game.step(0.05, emptyControls());
  assert.equal(game.damage, CONFIG.enemyAmmoDamage.bullet);
});

test('enemy bullets keep a fixed launch heading and account for front and rear speed', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.turboNext = Infinity;
  const front = game.enemies[0]!;
  front.active = true;
  front.variant = 0;
  front.fromBehind = false;
  front.x = 2;
  front.z = -20;
  front.speed = 25;
  front.fireTimer = 0;
  game.step(0.01, emptyControls());
  const bullet = game.enemyBullets[0]!;
  assert.equal(bullet.kind, 'bullet');
  assert.ok(bullet.vz > 0);
  assert.ok(bullet.vx < 0);
  const heading = bullet.vx / bullet.vz;
  assert.ok(bullet.launch?.center !== undefined);
  game.playerX = 5;
  game.step(0.05, emptyControls());
  assert.equal(bullet.vx / bullet.vz, heading);
  const rear = game.enemies[1]!;
  rear.active = true;
  rear.variant = 0;
  rear.fromBehind = true;
  rear.x = 0;
  rear.z = 20;
  rear.speed = 35;
  rear.fireTimer = 0;
  game.step(0.01, emptyControls());
  const rearShot = game.enemyBullets.find(
    (shot) => shot.active && shot !== bullet,
  )!;
  assert.ok(rearShot.vz < 0);
  assert.ok(Math.abs(rearShot.vz) > Math.abs(bullet.vz));
});

test('guided missiles turn gradually toward the player and stay slower than bullets', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.turboNext = Infinity;
  const missile = game.enemyBullets[0]!;
  missile.active = true;
  missile.kind = 'missile';
  missile.x = 0;
  missile.z = -20;
  missile.vx = 0;
  missile.vz = CONFIG.enemyMissileSpeed * CONFIG.worldPace;
  game.playerX = 4;
  game.step(0.05, emptyControls());
  assert.ok(missile.vx > 0);
  assert.ok(missile.vx <= CONFIG.enemyMissileTurnRate * 0.05);
  assert.ok(missile.vz < CONFIG.enemyProjectileSpeed * CONFIG.worldPace);
  game.playerX = -4;
  game.step(0.05, emptyControls());
  assert.ok(missile.vx < CONFIG.enemyMissileTurnRate * 0.05);
});

test('missile enemies fire early enough to be seen and reach the player', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.turboNext = Infinity;
  const enemy = game.enemies[0]!;
  enemy.active = true;
  enemy.variant = 1;
  enemy.fromBehind = false;
  enemy.x = -2;
  enemy.z = -70;
  enemy.speed = 24;
  enemy.fireTimer = 0;
  game.step(0.01, emptyControls());
  const missile = game.enemyBullets.find((shot) => shot.active);
  assert.ok(missile);
  assert.equal(missile.kind, 'missile');
  assert.equal(game.lastEnemyFire, 'missile');
  assert.ok(
    CONFIG.enemyMissileLifetime * CONFIG.enemyMissileSpeed * CONFIG.worldPace >
      70,
  );
});

test('landmines stay fixed to the road and explode for eight damage when hit', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.turboNext = Infinity;
  const mine = game.enemyBullets[0]!;
  mine.active = true;
  mine.kind = 'mine';
  mine.x = 2;
  mine.z = -10;
  const world = game.distance - mine.z;
  game.step(0.05, emptyControls());
  assert.equal(mine.vx, 0);
  assert.equal(mine.vz, 0);
  assert.ok(Math.abs(game.distance - mine.z - world) < 0.001);
  mine.x = 0;
  mine.z = CONFIG.playerZ - 0.5;
  game.step(0.05, emptyControls());
  assert.equal(mine.active, false);
  assert.equal(game.damage, 8);
  assert.ok(game.bursts.some((burst) => burst.kind === 'explosion'));
});

test('opponent bullets, missiles and mines deal increasing damage up to eight percent', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  for (const kind of ['bullet', 'missile', 'mine'] as const) {
    const bullet = game.enemyBullets[0]!;
    bullet.active = true;
    bullet.kind = kind;
    bullet.x = 0;
    bullet.z = CONFIG.playerZ - 1;
    bullet.vz = CONFIG.enemyProjectileSpeed;
    game.shotCooldown = 0;
    const before = game.damage;
    game.step(0.05, emptyControls());
    assert.equal(game.damage - before, CONFIG.enemyAmmoDamage[kind]);
  }
  assert.equal(CONFIG.enemyAmmoDamage.bullet, 2);
  assert.equal(CONFIG.enemyAmmoDamage.missile, 4);
  assert.equal(CONFIG.enemyAmmoDamage.mine, 8);
});

test('speed pickups advance in eight half steps from 1 to 5', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  for (let i = 1; i <= 9; i++) {
    const pickup = game.pickups[0];
    assert.ok(pickup);
    pickup.active = true;
    pickup.kind = 'speed';
    pickup.x = 0;
    pickup.z = CONFIG.playerZ;
    game.playerX = 0;
    game.step(1 / 60, emptyControls());
    assert.equal(game.speedMultiplier, Math.min(5, 1 + i * 0.5));
  }
});

test('speed and fire meters start empty and fill at their upgrade steps', () => {
  assert.equal(speedProgress(1), 0);
  assert.equal(speedProgress(1.5), 12.5);
  assert.equal(speedProgress(3), 50);
  assert.equal(speedProgress(5), 100);
  assert.equal(fireProgress(1), 0);
  assert.equal(fireProgress(2), 100 / 3);
  assert.equal(fireProgress(4), 200 / 3);
  assert.equal(fireProgress(8), 100);
});

test('power meters show gradual pickup decay without changing multipliers', () => {
  assert.equal(speedProgress(1.5, 1), 25);
  assert.equal(speedProgress(1.5, 0.5), 18.75);
  assert.equal(speedProgress(1.5, 0), 12.5);
  assert.equal(speedProgress(5, 1), 100);
  assert.equal(fireProgress(2, [10]), 100 / 3);
  assert.equal(fireProgress(2, [5]), 100 / 6);
  assert.equal(fireProgress(2, [0]), 0);
  assert.equal(fireProgress(4, [5, 10]), 50);
  assert.equal(fireProgress(8, [0, 0, 0], true), 100);
  assert.equal(fireProgress(8, [10, 10, 10, 10]), 100);
});

test('touch controls merge with keyboard and handedness defaults safely', () => {
  assert.equal(readHandedness(undefined), 'right');
  assert.equal(readHandedness('invalid'), 'right');
  assert.equal(readHandedness('left'), 'left');
  assert.equal(readControlMode('keyboard', 'touch'), 'keyboard');
  assert.equal(readControlMode(undefined, 'touch'), 'touch');
  assert.deepEqual(
    mergeControls(
      { ...emptyControls(), left: true, shoot: true },
      { ...emptyControls(), accelerate: true, shoot: false },
    ),
    { ...emptyControls(), left: true, accelerate: true, shoot: true },
  );
});

test('mobile and TV devices choose appropriate controls and remote keys rotate correctly', () => {
  assert.equal(
    detectDevice({ userAgent: 'Mozilla/5.0 iPhone', maxTouchPoints: 5 }),
    'mobile',
  );
  assert.equal(
    detectDevice({
      userAgent: 'Macintosh',
      platform: 'MacIntel',
      maxTouchPoints: 5,
    }),
    'mobile',
  );
  assert.equal(
    detectDevice({ userAgent: 'Mozilla/5.0 AFTMM Build/123 Android TV' }),
    'fire-tv',
  );
  assert.equal(
    detectDevice({ userAgent: 'Mozilla/5.0 AppleTV/tvOS 18' }),
    'apple-tv',
  );
  assert.equal(
    detectDevice({ userAgent: 'Mozilla/5.0 Macintosh', maxTouchPoints: 0 }),
    'desktop',
  );
  assert.equal(preferredControlMode('mobile'), 'touch');
  assert.equal(preferredControlMode('fire-tv'), 'remote');
  assert.equal(preferredControlMode('apple-tv'), 'remote');
  assert.equal(readControlMode('remote', 'keyboard'), 'remote');
  assert.equal(readRemoteOrientation('right'), 'right');
  assert.equal(remoteDirection('ArrowUp', 'left'), 'left');
  assert.equal(remoteDirection('ArrowRight', 'left'), 'up');
  assert.equal(remoteDirection('ArrowUp', 'right'), 'right');
  assert.equal(remoteDirection('ArrowLeft', 'right'), 'up');
  assert.equal(remoteRangeStep('left'), -1);
  assert.equal(remoteRangeStep('right'), 1);
  assert.equal(remoteRangeStep('up'), undefined);
  assert.equal(remoteRangeStep('down'), undefined);
  assert.equal(remoteRangeStep('select'), undefined);
  assert.equal(remoteAction('ArrowUp', 'left'), 'left');
  assert.equal(remoteAction('ArrowRight', 'left'), 'accelerate');
  assert.equal(remoteAction('PlayPause', 'left'), 'shoot');
  assert.equal(
    remoteKey({ key: 'MediaPlayPause', code: '', keyCode: 0 }),
    'PlayPause',
  );
  assert.equal(remoteKey({ key: '', code: '', keyCode: 179 }), 'PlayPause');
  assert.equal(remoteKeys('left').accelerate, 'Right');
  assert.match(remoteDiagram('fire-tv', 'left'), /rotate\(-90\)/);
  assert.match(remoteDiagram('apple-tv', 'right'), /Apple TV/);
});

test('far road markings remain present beyond the near dash pool', () => {
  const road = new Road();
  road.update(100, [], 1, [], 0, [], 1);
  for (let i = 1; i <= 3; i++) {
    const dash = road.group.getObjectByName(`far-lane-divider-${i}`);
    assert.ok(dash instanceof Mesh);
    assert.ok(dash.material instanceof MeshStandardMaterial);
    assert.equal(dash.material.fog, false);
    assert.ok(dash.material.alphaMap);
  }
});

test('trees have immediate contact shadows as well as real shadow casting', () => {
  const road = new Road();
  let shadows = 0;
  road.group.traverse((object) => {
    if (object.name === 'scenery-shadow') shadows++;
  });
  assert.equal(shadows, 40);
});

test('campaign has ten 180-second levels with progressive hazards', () => {
  assert.equal(LEVELS.length, 10);
  assert.equal(CONFIG.duration, 180);
  assert.equal(LEVELS[0]!.jumps.length, 0);
  assert.equal(LEVELS[1]!.jumps[0]!.required, 1);
  assert.equal(LEVELS[2]!.jumps[0]!.required, 2);
  assert.equal(LEVELS[3]!.jumps[0]!.required, 4);
  assert.ok(LEVELS[3]!.gravel.length > 0);
  assert.ok(LEVELS[4]!.jumps[0]!.length > LEVELS[3]!.jumps[0]!.length);
  assert.ok(LEVELS[5]!.snow.length > 0);
  assert.ok(LEVELS[9]!.enemyFactor > LEVELS[5]!.enemyFactor);
});

test('level completion banks score and next level resets the run without resetting progress', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.bonusScore = 120;
  game.elapsed = CONFIG.duration - 0.01;
  game.step(0.05, emptyControls());
  assert.equal(game.status, 'complete');
  const total = game.score;
  game.nextLevel();
  assert.equal(game.level, 2);
  assert.equal(game.status, 'playing');
  assert.equal(game.elapsed, 0);
  assert.equal(game.score, total);
  game.bonusScore = 50;
  assert.equal(game.score, total + 50);
  game.status = 'over';
  game.retryLevel();
  assert.equal(game.level, 2);
  assert.equal(game.score, total);
});

test('damage, speed and fire carry across campaign levels', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  for (let i = 0; i < 2; i++) {
    const pickup = game.pickups[0]!;
    pickup.active = true;
    pickup.kind = 'fire';
    pickup.x = 0;
    pickup.z = CONFIG.playerZ;
    game.step(1 / 60, emptyControls());
  }
  game.damage = 35;
  game.speedMultiplier = 3;
  game.fireBoosts = [4, 7];
  game.shield = 3;
  game.status = 'complete';
  game.nextLevel();
  assert.equal(game.level, 2);
  assert.equal(game.damage, 35);
  assert.equal(game.speedMultiplier, 3);
  assert.equal(game.fireMultiplier, 4);
  assert.deepEqual(game.fireBoosts, [4, 7]);
  assert.equal(game.fireCollected, 2);
  assert.equal(game.fireEncountered, 2);
  assert.equal(game.shield, 3);
});

test('gravel and snow activate by level and snow can spin the car', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.level = 4;
  setRaceTime(game, LEVELS[3]!.gravel[0]!);
  assert.equal(game.gravelActive, true);
  assert.equal(game.snowActive, false);
  game.level = 6;
  setRaceTime(game, LEVELS[5]!.snow[0]! - 0.01);
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.step(0.05, emptyControls());
  assert.equal(game.snowActive, true);
  assert.ok(game.spinTimer > 0);
  assert.ok(game.spinAngle >= 0);
});

test('warnings have large icon semantics and jump warnings include reaction time', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.level = 2;
  setRaceTime(game, LEVELS[1]!.jumps[0]!.time - 3);
  const warning = getHazard(game);
  assert.ok(warning);
  assert.equal(warning.title, 'JUMP AHEAD');
  assert.ok(warning.detail.includes('3s'));
  assert.ok(warning.icon.length > 10);
  game.level = 6;
  setRaceTime(game, LEVELS[5]!.snow[0]! + 1);
  assert.equal(getHazard(game)?.kind, 'snow');
});

test('jump gaps and ramps follow the road curvature instead of floating straight', () => {
  const road = new Road();
  const jump = JUMPS[0]!;
  road.update(jump.at + CONFIG.playerZ);
  const group = road.group.getObjectByName('bridge-jump-1');
  assert.ok(group);
  const gap = group.getObjectByName('jump-gap');
  const ramp = group.getObjectByName('jump-ramp');
  assert.ok(gap instanceof Mesh);
  assert.ok(ramp instanceof Mesh);
  const positions = gap.geometry.getAttribute('position');
  assert.equal(positions.getY(0), 0);
  assert.ok(Math.abs(positions.getX(0) + roadWidth(jump.at) / 2) < 0.01);
  assert.ok(Math.abs(positions.getX(1) - roadWidth(jump.at) / 2) < 0.01);
  const rampPositions = ramp.geometry.getAttribute('position');
  assert.ok(
    rampPositions.getY(0) < rampPositions.getY(rampPositions.count - 2),
  );
  assert.ok(
    Math.abs(rampPositions.getY(rampPositions.count - 2) - 0.32) < 0.001,
  );
});

test('road segments are clipped at jump edges instead of overlapping the gap', () => {
  const jump = { id: 1, at: 100, length: 20, required: 1 };
  const unchanged = roadSegment(98, 2.2, [jump]);
  assert.ok(unchanged);
  assert.equal(unchanged.center, 98);
  assert.ok(Math.abs(unchanged.depth - 2.2) < 0.0001);
  const before = roadSegment(99.5, 2.2, [jump]);
  assert.ok(before);
  assert.ok(before.center + before.depth / 2 < jump.at);
  assert.equal(roadSegment(105, 2.2, [jump]), undefined);
  const after = roadSegment(120.5, 2.2, [jump]);
  assert.ok(after);
  assert.ok(after.center - after.depth / 2 > jump.at + jump.length);
});

test('road markings follow the local track heading', () => {
  const road = new Road();
  road.update(100, [], 1, [], 0, [], 3);
  const dashes = road.group.children.filter(
    (child) => child.name === 'lane-divider',
  );
  assert.ok(dashes.length > 0);
  assert.ok(dashes.some((dash) => Math.abs(dash.rotation.y) > 0.01));
  assert.ok(Math.abs(roadHeading(100, 1, 3)) < 1);
});

test('the visible road follows the preview turns in both directions', () => {
  const reference = RACE_DISTANCE * 0.24;
  const corner = RACE_DISTANCE * 0.295;
  const frame = trackFrame(corner, reference, 1, RACE_DISTANCE);
  assert.ok(Math.abs(frame.x) > 20);
  assert.ok(Math.abs(frame.heading) > 0.3);
  const point = roadPoint(corner, reference, 1, 1);
  assert.equal(point.heading, frame.heading);
  assert.equal(point.z, CONFIG.playerZ - frame.forward);
  assert.equal(roadPoint(reference, reference, 1, 1).z, CONFIG.playerZ);
  const road = new Road();
  road.update(reference + CONFIG.playerZ, [], 1, [], 0, [], 1);
  const strips = road.group.children.filter(
    (child) => child.name === 'road-strip',
  );
  assert.ok(
    strips.some(
      (strip) => Math.abs(strip.position.x - roadCenter(reference, 1, 1)) > 20,
    ),
  );
  assert.ok(
    strips.some((strip) => {
      if (!(strip instanceof Mesh)) return false;
      const positions = strip.geometry.getAttribute('position');
      const last = positions.count - 2;
      return (
        Math.abs(
          Math.atan2(
            positions.getX(last) - positions.getX(0),
            positions.getZ(0) - positions.getZ(last),
          ),
        ) > 0.3
      );
    }),
  );
});

test('road ribbons share exact corner boundaries and smooth tangents', () => {
  for (const level of [1, 3, 7, 10]) {
    for (const fraction of [0, 0.24, 0.51, 0.78]) {
      const world = RACE_DISTANCE * fraction;
      const before = trackFrame(world + 35, world - 0.01, level, RACE_DISTANCE);
      const after = trackFrame(world + 35, world + 0.01, level, RACE_DISTANCE);
      assert.ok(Math.abs(before.x - after.x) < 0.1);
      assert.ok(Math.abs(before.heading - after.heading) < 0.01);
    }
  }
  const road = new Road();
  road.update(RACE_DISTANCE * 0.24 + CONFIG.playerZ, [], 1, [], 0, [], 1);
  const strips = road.group.children.filter(
    (child) => child.name === 'road-strip' && child.visible,
  );
  for (let i = 1; i < strips.length; i++) {
    const previous = strips[i - 1];
    const current = strips[i];
    if (!(previous instanceof Mesh) || !(current instanceof Mesh)) continue;
    const a = previous.geometry.getAttribute('position');
    const b = current.geometry.getAttribute('position');
    const end = a.count - 2;
    assert.ok(
      Math.abs(
        previous.position.x + a.getX(0) - current.position.x - b.getX(end),
      ) < 0.001,
    );
    assert.ok(Math.abs(a.getZ(0) - b.getZ(end)) < 0.001);
  }
  for (const name of ['road-edge', 'road-verge']) {
    const items = road.group.children.filter(
      (child) => child.name === name && child.visible,
    );
    for (let i = 2; i < items.length; i++) {
      const previous = items[i - 2];
      const current = items[i];
      if (!(previous instanceof Mesh) || !(current instanceof Mesh)) continue;
      const a = previous.geometry.getAttribute('position');
      const b = current.geometry.getAttribute('position');
      const end = a.count - 2;
      assert.ok(
        Math.abs(
          previous.position.x + a.getX(0) - current.position.x - b.getX(end),
        ) < 0.001,
      );
      assert.ok(Math.abs(a.getZ(0) - b.getZ(end)) < 0.001);
    }
  }
});

test('afterburner grows with speed and destroys enemies behind the player', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.step(0.05, { ...emptyControls(), accelerate: true });
  assert.equal(game.afterburner, true);
  const small = game.afterburnerLength;
  game.speedMultiplier = 4;
  assert.ok(game.afterburnerLength > small);
  const enemy = game.enemies[0];
  assert.ok(enemy);
  enemy.active = true;
  enemy.x = 0;
  enemy.z = CONFIG.playerZ + 3;
  enemy.speed = 0;
  enemy.target = 0;
  enemy.timer = Infinity;
  game.step(0.05, { ...emptyControls(), accelerate: true });
  assert.equal(enemy.active, false);
  assert.equal(game.bonusScore, CONFIG.enemyScore);
  game.step(0.05, { ...emptyControls(), brake: true });
  assert.equal(game.afterburner, false);
});

test('leaderboard is cookie-only, opt-in, validated and limited to ten', () => {
  let value: string | undefined;
  let writes = 0;
  const cookies: CookieStore = {
    read: () => value,
    write: (next) => {
      value = next;
      writes++;
      return true;
    },
    clear: () => {
      value = undefined;
      return true;
    },
  };
  const board = new Leaderboard(cookies);
  board.load();
  assert.equal(board.consent, 'unknown');
  assert.equal(writes, 0);
  assert.equal(board.save('ABC', 100), false);
  assert.equal(writes, 0);
  assert.equal(board.allow(), true);
  assert.equal(writes, 1);
  assert.equal(board.save('ab', 100), false);
  assert.equal(board.save('abc', 100, 1700000000000, 3), true);
  assert.equal(board.entries[0]?.initials, 'ABC');
  assert.equal(board.entries[0]?.achievedAt, 1700000000000);
  assert.equal(board.entries[0]?.level, 3);
  const restored = new Leaderboard(cookies);
  restored.load();
  assert.equal(restored.entries[0]?.level, 3);
  assert.equal(board.save('A1B', 150), true);
  assert.equal(
    board.entries.some((entry) => entry.initials === 'A1B'),
    true,
  );
  for (let i = 0; i < 12; i++) board.save('XYZ', 200 + i);
  assert.equal(board.entries.length, 10);
  assert.equal(board.entries[0]?.score, 211);
  assert.equal(qualifies(board.entries, 100), false);
  board.deny();
  assert.equal(value, undefined);
  assert.equal(board.entries.length, 0);
});

test('water, sand and gravel slow and steer differently after a jump', () => {
  const travel = (surface: 'water' | 'sand' | 'gravel') => {
    const game = new GameModel(() => 0.5);
    game.start();
    game.enemyTimer = Infinity;
    game.pickupNext = Infinity;
    game.landing = { surface, start: -8, length: 100, age: 0 };
    const before = game.distance;
    game.step(0.05, emptyControls());
    return game.distance - before;
  };
  assert.ok(travel('water') < travel('sand'));
  assert.ok(travel('sand') < travel('gravel'));
  assert.ok(travel('gravel') < CONFIG.baseSpeed * 0.05);
});

test('successful jumps land on a short surface patch and show the matching icon', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.level = 2;
  beforeJump(game, LEVELS[1]!.jumps[0]!.time);
  game.speed = CONFIG.maxSpeed;
  game.step(0.05, { ...emptyControls(), accelerate: true });
  assert.ok(game.jump);
  game.distance = game.jump.at + game.jump.length + CONFIG.playerZ + 1;
  game.step(0.05, { ...emptyControls(), accelerate: true });
  assert.equal(game.jump, undefined);
  assert.equal(game.landing?.surface, 'water');
  assert.equal(getHazard(game)?.kind, 'water');
});

test('world pacing is slower while steering remains responsive', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  advance(game, 1);
  assert.ok(
    Math.abs(game.distance - CONFIG.baseSpeed * CONFIG.worldPace) < 0.01,
  );
  assert.equal(CONFIG.steerSpeed, 11);
});

test('destroyed enemies drop obvious ammo that grants a temporary fire boost', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  const enemy = game.enemies[0];
  assert.ok(enemy);
  enemy.active = true;
  enemy.x = 0;
  enemy.z = 6;
  enemy.speed = 20;
  enemy.target = 0;
  enemy.timer = Infinity;
  game.step(1 / 60, { ...emptyControls(), shoot: true });
  game.step(1 / 60, emptyControls());
  const ammo = game.pickups.find(
    (pickup) => pickup.active && pickup.kind === 'ammo',
  );
  assert.ok(ammo);
  assert.ok(game.events.includes('ammo-drop'));
  ammo.z = CONFIG.playerZ;
  ammo.x = 0;
  game.playerX = 0;
  game.step(1 / 60, emptyControls());
  assert.equal(game.fireMultiplier, 2);
  assert.ok(game.bonusScore >= CONFIG.enemyScore + CONFIG.pickupScore);
});

test('ammo drops are reduced by roughly thirty percent after the first kill', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  const drops: number[] = [];
  for (const kills of [1, 3, 6, 9, 12, 15, 18, 21, 24, 27, 30]) {
    game.enemyKills = kills - 1;
    game.events = [];
    for (const pickup of game.pickups) pickup.active = false;
    const enemy = game.enemies[0]!;
    enemy.active = true;
    enemy.x = 0;
    enemy.z = 6;
    enemy.speed = 0;
    enemy.target = 0;
    enemy.timer = Infinity;
    const bullet = game.bullets[0]!;
    bullet.active = true;
    bullet.x = 0;
    bullet.z = 7;
    game.step(1 / 60, emptyControls());
    if (game.events.includes('ammo-drop')) drops.push(kills);
  }
  assert.deepEqual(drops, [1, 6, 9, 15, 18, 24, 27, 30]);
});

test('graphics quality caps mobile resolution and shadows while retaining desktop detail', () => {
  assert.deepEqual(renderQuality(390, 3, true), {
    pixelRatio: 1.5,
    shadowSize: 1024,
    shadows: true,
    reflectionIntensity: 0.35,
  });
  assert.deepEqual(renderQuality(1280, 3, false), {
    pixelRatio: 2,
    shadowSize: 2048,
    shadows: true,
    reflectionIntensity: 0.5,
  });
  assert.equal(renderQuality(1280, 1, false).pixelRatio, 1.25);
  const low = renderQuality(1920, 2, false, 'auto', true);
  assert.equal(low.pixelRatio, 1);
  assert.equal(low.shadows, false);
  assert.equal(
    renderQuality(1920, 2, false, 'auto', true, 0.6).pixelRatio,
    0.6,
  );
  assert.equal(renderQuality(1920, 2, false, 'high', true).pixelRatio, 2);
  assert.equal(readQuality('bogus'), 'auto');
  assert.equal(isLowPower({ fireTv: true }), true);
  assert.equal(isLowPower({ fireTv: false, cores: 8, memory: 8 }), false);
});

test('roadside obstacles damage the player and 100 percent triggers a dramatic explosion', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  const obstacle = game.levelObstacles[0]!;
  game.distance = obstacle.at + CONFIG.playerZ - 0.1;
  game.playerX =
    obstacle.side *
    (roadWidth(obstacle.at) / 2 + (obstacle.kind === 'hay' ? 0.4 : 1));
  game.damage = 90;
  game.step(0.05, emptyControls());
  assert.equal(game.status, 'over');
  assert.equal(game.damage, 100);
  assert.ok(game.explosionTimer > 0);
  assert.equal(game.showGameOver, false);
  assert.ok(game.bursts.some((burst) => burst.kind === 'explosion'));
  advance(game, 1.3);
  assert.equal(game.showGameOver, true);
  assert.equal(LEVEL_THEMES.length, 10);
});

test('level selection starts any campaign level without carrying a prior score', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.bankedScore = 500;
  game.startLevel(7);
  assert.equal(game.level, 7);
  assert.equal(game.status, 'playing');
  assert.equal(game.score, 0);
  game.startLevel(99);
  assert.equal(game.level, 7);
});

test('exiting a race returns to the ready menu and clears the run', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.level = 4;
  game.bonusScore = 200;
  game.exit();
  assert.equal(game.status, 'ready');
  assert.equal(game.level, 1);
  assert.equal(game.score, 0);
  game.startLevel(4);
  game.status = 'over';
  game.exit();
  assert.equal(game.status, 'ready');
  assert.equal(game.level, 1);
});

test('tracks split progressively and wrap over and under with circular previews', () => {
  assert.equal(splitSchedule(2).length, 0);
  assert.equal(splitSchedule(3)[0]?.lanes, 4);
  assert.equal(splitSchedule(6)[0]?.lanes, 3);
  assert.equal(splitSchedule(8)[0]?.lanes, 2);
  assert.equal(splitSchedule(10)[0]?.lanes, 2);
  const zone = splitSchedule(10)[0]!;
  const middle = zone.at + zone.length / 2;
  assert.ok(splitProfile(middle, 10, 1).height > 0);
  assert.ok(splitProfile(middle, 10, -1).height < 0);
  assert.notEqual(trackPath(1), trackPath(10));
  assert.ok(trackNote(10).includes('2-lane wrap'));
  assert.equal(
    roadCenter(RACE_DISTANCE / 4, 1, 3),
    trackCenter(RACE_DISTANCE / 4, 3, RACE_DISTANCE),
  );
});

test('course previews map actual surface sections, splits and scenery', () => {
  const open = trackScene(1);
  assert.doesNotMatch(open, /course-split/);
  assert.match(open, /course-scenery/);
  assert.match(open, /start-marker/);
  assert.equal(trackSurface(1), 'asphalt');
  const gravel = levelRoadPatches(4).find((patch) => patch.kind === 'gravel')!;
  const preview = trackScene(4);
  assert.match(preview, /surface-gravel/);
  assert.ok(preview.includes(`data-start="${Math.round(gravel.at)}"`));
  assert.equal((preview.match(/class="split-marker"/g) ?? []).length, 3);
  assert.match(trackScene(6), /surface-snow/);
  assert.match(trackScene(8), /surface-sand/);
  assert.match(trackScene(8), /course-water/);
  assert.match(trackSurface(6), /asphalt.*gravel.*snow/);
});

test('rear opponents keep their speed when the player accelerates or brakes', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  const enemy = game.enemies[0]!;
  enemy.active = true;
  enemy.fromBehind = true;
  enemy.speed = 35;
  enemy.z = 20;
  enemy.timer = Infinity;
  enemy.fireTimer = Infinity;
  game.speed = 43;
  game.speedMultiplier = 4;
  game.step(0.05, { ...emptyControls(), accelerate: true });
  assert.equal(enemy.speed, 35);
  game.speed = 13;
  game.speedMultiplier = 1;
  game.step(0.05, { ...emptyControls(), brake: true });
  assert.equal(enemy.speed, 35);
});

test('split barriers keep the car on the branch and apply damage', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.level = 10;
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  const zone = splitSchedule(10)[0]!;
  game.distance = zone.at + CONFIG.playerZ + 10;
  game.playerX = 4;
  game.step(0.05, emptyControls());
  assert.equal(game.status, 'playing');
  assert.ok(Math.abs(game.playerX) <= zone.lanes * 2 - 1.1);
  assert.equal(game.damage, 8);
});

test('level progression is cookie-backed and unlocks the next level', () => {
  assert.equal(readUnlocked(undefined), 1);
  assert.equal(readUnlocked('4'), 4);
  assert.equal(readUnlocked('99'), 1);
  assert.equal(unlockLevel(1, 1), 2);
  assert.equal(unlockLevel(4, 2), 4);
});

test('split zones stay tarmac without gravel or snow patches', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.level = 4;
  const zone = splitSchedule(4)[0]!;
  game.distance = zone.at + CONFIG.playerZ;
  assert.equal(game.gravelActive, false);
  assert.equal(game.snowActive, false);
  assert.ok(
    game.levelPatches.every(
      (patch) =>
        !(
          patch.at < zone.at + zone.length + 110 &&
          patch.at + patch.length > zone.at - 110
        ),
    ),
  );
});

test('camera centers the selected road and only shifts sideways under an overlapping road', () => {
  const zone = splitSchedule(6)[0]!;
  const world = zone.at + zone.length / 2;
  const center = roadCenter(world, 1, 6);
  assert.equal(cameraTracking(world, 1, 1, 1).x, roadCenter(world, 1, 1));
  assert.equal(cameraTracking(world, 1, 6, 1).x, center);
  assert.ok(Math.abs(cameraTracking(world, 1, 6, -1).x - (center - 8)) < 0.001);
  assert.equal(cameraTracking(world, 1, 6, -1).lookX, center);
  assert.ok(cameraTracking(world + 35, 1, 6, -1).x > center - 8);
  assert.equal(
    cameraTracking(zone.at + zone.length + 111, 1, 6, -1).obscured,
    false,
  );
  const entry = zone.at - 50;
  const track = splitProfile(entry, 6, 1);
  assert.equal(
    cameraTracking(entry, 1, 6, 1).x,
    roadCenter(entry, 1, 6) + track.offset,
  );
  assert.equal(cameraTracking(entry, 1, 6, -1).obscured, false);
});

test('the upper split surface fades only while the selected car is underneath', () => {
  const road = new Road();
  const zone = splitSchedule(6)[0]!;
  const world = zone.at + zone.length / 2;
  road.update(world + CONFIG.playerZ, [], 1, [], 0, [], 6);
  road.setOcclusion(world, 6, -1);
  const lower = road.group.getObjectByName('split-road-1');
  const upper = road.group.getObjectByName('split-road-2');
  assert.ok(lower instanceof Group && upper instanceof Group);
  const lowerRoad = lower.getObjectByName('split-road-surface');
  const upperRoad = upper.getObjectByName('split-road-surface');
  assert.ok(lowerRoad instanceof Mesh && upperRoad instanceof Mesh);
  assert.ok(
    lowerRoad.material instanceof MeshStandardMaterial &&
      upperRoad.material instanceof MeshStandardMaterial,
  );
  assert.equal(lowerRoad.material.opacity, 1);
  assert.ok(upperRoad.material.opacity < 0.4);
  road.setOcclusion(zone.at + zone.length + 111, 6, -1);
  assert.equal(upperRoad.material.opacity, 1);
});

test('narrow cameras zoom out enough to retain both shoulders and the driver', () => {
  assert.equal(cameraFraming(1024, 768).zoom, 1);
  assert.ok(cameraFraming(390, 844).zoom > 1.5);
  for (const [width, height] of [
    [390, 844],
    [320, 900],
    [768, 1024],
  ]) {
    const framing = cameraFraming(width!, height!);
    const camera = new PerspectiveCamera(55, width! / height!, 0.1, 230);
    camera.position.set(0, framing.y, framing.z);
    camera.lookAt(0, 1, -8);
    camera.updateMatrixWorld();
    for (const x of [-9, 9, -6, 6]) {
      const projected = new Vector3(x, 0, CONFIG.playerZ).project(camera);
      assert.ok(Math.abs(projected.x) < 0.95);
    }
  }
});

test('QAOP maps Q to accelerate, A to brake, O to left and P to right', () => {
  assert.deepEqual(keyboardKeys('qaop'), ['KeyO', 'KeyP', 'KeyQ', 'KeyA']);
});
