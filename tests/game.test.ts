import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CONFIG,
  SPEED_GEARS,
  impactGearLoss,
  JUMPS,
  JUNCTIONS,
  LEVELS,
  LEVEL_THEMES,
  RACE_DISTANCE,
  RACE_PACE,
  RACE_WORLD_PACE,
  SPLIT_TRANSITION,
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
  junctionRoute,
  scheduledFeature,
  obstacleSchedule,
  WIDE_ZONES,
  pickupSchedule,
  enemyPressureAt,
  enemyPressureSchedule,
  enemyLimit,
  healthPickupCount,
  featureKind,
  featureWorld,
  roadFeature,
  tunnelSkyOccluded,
  featureCameraBlend,
  featureWindow,
  turboSchedule,
  turboCorridors,
  roadCurvature,
  levelRoadPatches,
  levelJumpSchedule,
  junctionAt,
  playerBoundary,
  roadWidth,
  roadHeading,
  roadCenter,
  roadPoint,
  worldSwitchBoundary,
  cycloneSchedule,
  cycloneX,
} from '../src/config/game.ts';
import {
  GameModel,
  emptyControls,
  fireOffsets,
  projectileHitsEnemy,
  projectilePosition,
} from '../src/game/model.ts';
import { SPACE } from '../src/game/space.ts';
import {
  Road,
  hillVisibility,
  roadSegment,
  roadSurfaceSegment,
} from '../src/environment/road.ts';
import {
  alignCarHeadlights,
  createCar,
  setCarEnvironment,
  setCarLighting,
} from '../src/player/car.ts';
import {
  edgeBloomTexture,
  headlightTexture,
  pickupGlowTexture,
  sciFiRoadEmissionTexture,
  surfaceTexture,
  tunnelStoneTexture,
} from '../src/environment/textures.ts';
import {
  BoxGeometry,
  Group,
  InstancedMesh,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  Points,
  Vector3,
} from 'three';
import {
  WeatherVisual,
  weatherPosition,
  weatherTrackHeight,
} from '../src/environment/weather.ts';
import {
  clipWorld,
  worldBoundaryPlanes,
} from '../src/environment/world-preview.ts';
import { getHazard, WARNING_ICON } from '../src/ui/hazard.ts';
import {
  fireProgress,
  speedometer,
  dialAngle,
  speedProgress,
  turboProgress,
} from '../src/ui/meters.ts';
import { enemyFireArtworkUrl, iconUrl } from '../src/ui/icons.ts';
import { fireButtonState } from '../src/ui/fire-button.ts';
import {
  formatRaceClock,
  formatScore,
  timeBonusAnimation,
  timeBonusSeconds,
} from '../src/game/time-bonus.ts';
import {
  mergeControls,
  readControlMode,
  readHandedness,
} from '../src/input/touch.ts';
import {
  isLowPower,
  lowGraphics,
  readQuality,
  renderQuality,
  weatherGraphics,
} from '../src/core/quality.ts';
import {
  DEFAULT_STEER_ASSIST,
  readSteerAssist,
  steerAssistCorrection,
  steerAssistDrift,
} from '../src/game/assist.ts';
import { headlightStrength, levelLighting } from '../src/core/lighting.ts';
import { headlightPoint, RoadHeadlights } from '../src/effects/headlights.ts';
import {
  cameraFraming,
  cameraTracking,
  sunPosition,
} from '../src/core/camera.ts';
import {
  isEscapeKey,
  keyboardKeys,
  readKeyboardLayout,
} from '../src/input/keyboard.ts';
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
  pickupGlowScale,
  pickupIconScale,
  pickupHasGoodGlow,
  enemyFireArtworkScale,
  enemyFireGlowScale,
  enemyFireHeight,
  enemyFireGlowHeight,
  enemyProjectileHeading,
  VisualEffects,
  finishBannerText,
  finishBannerSvg,
  celebrationDuration,
  fireworkBurst,
} from '../src/effects/visuals.ts';
import {
  WorldTransition,
  WORLD_TRANSITION_DURATION,
} from '../src/effects/world-transition.ts';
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
import { SciFiLandscape, sciFiMesaOffset } from '../src/environment/scifi.ts';
import {
  trackNote,
  trackPath,
  trackScene,
  trackBonuses,
  trackSurface,
  trackSummary,
} from '../src/ui/tracks.ts';
import {
  trackCenter,
  trackFrame,
  trackPosition,
} from '../src/config/tracks.ts';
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

function cruise(model: GameModel, seconds: number, hz = 60): void {
  for (let i = 0; i < seconds * hz; i++) {
    model.speed = CONFIG.baseSpeed + CONFIG.deceleration / hz;
    model.step(1 / hz, emptyControls());
  }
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
  advance(game, 0.6, { ...emptyControls(), right: true, accelerate: true });
  assert.ok(game.distance > 8);
  assert.ok(game.playerX > 3);
  advance(game, 1, { ...emptyControls(), left: true, accelerate: true });
  assert.ok(game.playerX < -2);
});

test('straights stay stable and steering counters gentle outward corner drift', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  setRaceTime(game, 18);
  cruise(game, 8);
  assert.ok(Math.abs(game.playerX) < 0.001);
  assert.equal(game.crashes, 0);
  const coasting = new GameModel(() => 0.5);
  const steering = new GameModel(() => 0.5);
  for (const model of [coasting, steering]) {
    model.start();
    model.enemyTimer = Infinity;
    model.pickupNext = Infinity;
    setRaceTime(model, 54);
  }
  cruise(coasting, 6);
  for (let i = 0; i < 18; i++) {
    steering.speed = CONFIG.baseSpeed;
    steering.step(1 / 60, { ...emptyControls(), right: true });
  }
  cruise(steering, 5.7);
  assert.ok(coasting.playerX < -0.5);
  assert.ok(coasting.playerX > -4);
  assert.ok(steering.playerX - coasting.playerX > 2);
  assert.equal(coasting.crashes, 0);
});

test('steer assist defaults to off and caps assistance at 5, 10 and 15 percent', () => {
  assert.equal(DEFAULT_STEER_ASSIST, 'off');
  assert.equal(readSteerAssist(undefined), 'off');
  assert.equal(readSteerAssist('invalid'), 'off');
  for (const value of ['off', 'low', 'medium', 'high'] as const)
    assert.equal(readSteerAssist(value), value);
  assert.ok(steerAssistDrift('off') > steerAssistDrift('low'));
  assert.ok(steerAssistDrift('low') > steerAssistDrift('medium'));
  assert.ok(steerAssistDrift('medium') > steerAssistDrift('high'));
  assert.equal(steerAssistCorrection('off', 7, 8, 0), 0);
  assert.equal(steerAssistDrift('off'), 1);
  assert.equal(steerAssistDrift('low'), 0.95);
  assert.equal(steerAssistDrift('medium'), 0.9);
  assert.equal(steerAssistDrift('high'), 0.8);
  assert.ok(
    Math.abs(steerAssistCorrection('high', 8, 8, 0) + CONFIG.steerSpeed * 0.2) <
      0.0001,
  );
  assert.equal(
    steerAssistCorrection('low', 8, 8, 0),
    -CONFIG.steerSpeed * 0.05,
  );
  assert.equal(
    steerAssistCorrection('medium', 8, 8, 0),
    -CONFIG.steerSpeed * 0.1,
  );
  assert.ok(steerAssistCorrection('low', 7.8, 8, 0) < 0);
  assert.ok(
    steerAssistCorrection('medium', 7.8, 8, 0) <
      steerAssistCorrection('low', 7.8, 8, 0),
  );
  assert.ok(
    steerAssistCorrection('high', 7.8, 8, 0) <
      steerAssistCorrection('medium', 7.8, 8, 0),
  );
  assert.equal(steerAssistCorrection('high', 7, 8, 1), 0);
  assert.equal(steerAssistCorrection('high', 7, 8, 0, false), 0);
  assert.equal(steerAssistCorrection('high', 0, 8, 0), 0);
  assert.ok(steerAssistCorrection('high', -7.8, 8, 0) > 0);
});

test('steering builds lateral grip, releases smoothly and retains the chosen assist between runs', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.turboNext = Infinity;
  game.steerAssist = 'high';
  game.step(0.05, { ...emptyControls(), right: true });
  assert.ok(
    game.steeringVelocity > 0 && game.steeringVelocity < CONFIG.steerSpeed,
  );
  advance(game, 0.3, { ...emptyControls(), right: true });
  const velocity = game.steeringVelocity;
  game.step(0.05, emptyControls());
  assert.ok(game.steeringVelocity > 0 && game.steeringVelocity < velocity);
  game.retryLevel();
  assert.equal(game.steerAssist, 'high');
  assert.equal(game.steeringVelocity, 0);
  assert.equal(game.assistVelocity, 0);
});

test('off assist leaves corner correction to the player while high assistance reduces drift', () => {
  const off = new GameModel(() => 0.5);
  const medium = new GameModel(() => 0.5);
  const high = new GameModel(() => 0.5);
  for (const [game, assist] of [
    [off, 'off'],
    [medium, 'medium'],
    [high, 'high'],
  ] as const) {
    game.start();
    game.enemyTimer = Infinity;
    game.pickupNext = Infinity;
    game.turboNext = Infinity;
    game.steerAssist = assist;
    setRaceTime(game, 72);
    advance(game, 2);
  }
  assert.ok(Math.abs(off.playerX) > Math.abs(medium.playerX));
  assert.ok(Math.abs(high.playerX) < Math.abs(medium.playerX));
  assert.equal(off.crashes, 0);
});

test('sci-fi hides the wheels and keeps the same car body', () => {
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

test('car paint, hover pods and underglow change between worlds without changing the body', () => {
  const car = createCar(1);
  const body = car.group.getObjectByName('car-body');
  assert.equal(car.body.clearcoat, 1);
  assert.ok(car.body.clearcoatRoughness < 0.2);
  assert.equal(car.hover.visible, false);
  assert.equal(car.hover.children.length, 8);
  assert.equal(car.accent.emissive.getHex(), 0);
  const realGlow = car.underglow.color.getHex();
  const realOpacity = car.underglow.opacity;
  setCarEnvironment(car, 'sci-fi');
  assert.equal(car.group.getObjectByName('car-body'), body);
  assert.equal(car.hover.visible, true);
  assert.ok(car.accent.emissiveIntensity > 0);
  assert.equal(car.underglow.color.getHex(), realGlow);
  assert.ok(car.underglow.opacity > realOpacity);
  setCarEnvironment(car, 'real');
  assert.equal(car.hover.visible, false);
  assert.equal(car.underglow.color.getHex(), realGlow);
  assert.equal(car.underglow.opacity, realOpacity);
});

test('sci-fi road uses localized bloom and circuit lighting while real markings stay readable', () => {
  const road = new Road();
  const strips = road.group.children.filter(
    (child): child is Mesh =>
      child instanceof Mesh && child.name === 'road-strip',
  );
  const blooms = road.group.children.filter(
    (child): child is Mesh =>
      child instanceof Mesh && child.name === 'road-edge-bloom',
  );
  const split = road.group
    .getObjectByName('split-road-1')
    ?.getObjectByName('split-road-surface');
  assert.equal(blooms.length, 2);
  assert.ok(blooms.every((mesh) => !mesh.visible));
  const material = strips[0]!.material;
  assert.ok(material instanceof MeshStandardMaterial);
  assert.equal(material.emissiveMap, null);
  assert.equal(material.color.getHex(), 0x485563);
  const bloomMaterial = blooms[0]!.material;
  assert.ok(bloomMaterial instanceof MeshBasicMaterial);
  assert.ok(bloomMaterial.alphaMap);
  road.setEnvironment('sci-fi');
  assert.ok(blooms.every((mesh) => mesh.visible));
  assert.ok(material.emissiveMap);
  assert.ok(material.emissiveIntensity > 0);
  assert.ok(
    split instanceof Mesh && split.material instanceof MeshStandardMaterial,
  );
  assert.equal(split.material.emissiveMap, material.emissiveMap);
  road.update(100, [], 1, [], 0, [], 1);
  for (const bloom of blooms) {
    const positions = bloom.geometry.getAttribute('position');
    assert.ok(positions.getX(0) !== 0 || positions.getX(1) !== 0);
  }
  road.setEnvironment('real');
  assert.ok(blooms.every((mesh) => !mesh.visible));
  assert.equal(material.emissiveMap, null);
  assert.equal(split.material.emissiveMap, null);
});

test('road bloom and circuit textures have a soft falloff and distinct cyan and violet marks', () => {
  const bloom = edgeBloomTexture();
  const bloomPixels = bloom.image.data;
  assert.ok(bloomPixels);
  assert.equal(bloomPixels[1], 0);
  assert.ok(bloomPixels[61]! > 230);
  assert.ok(bloomPixels[125]! < 5);
  const emission = sciFiRoadEmissionTexture();
  const pixels = emission.image.data;
  assert.ok(pixels);
  const pixel = (x: number, y: number) => (y * emission.image.width + x) * 4;
  assert.equal(pixels[pixel(0, 0)], 0);
  assert.ok(pixels[pixel(1, 10) + 1]! > 200);
  assert.ok(pixels[pixel(10, 2)]! > 150);
  assert.equal(pixels[pixel(10, 2) + 1], 70);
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

test('opponents ease into lane changes and remain fully inside narrow bridge branches', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.level = 10;
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.turboNext = Infinity;
  const zone = splitSchedule(10)[0]!;
  game.distance = zone.at + CONFIG.playerZ + 20;
  const enemy = game.enemies[0]!;
  enemy.active = true;
  enemy.branch = -1;
  enemy.x = 0;
  enemy.target = 6;
  enemy.z = 8;
  enemy.speed = 0;
  enemy.timer = Infinity;
  enemy.fireTimer = Infinity;
  game.step(0.05, emptyControls());
  assert.ok(enemy.steering > 0 && enemy.steering < 1);
  assert.ok(enemy.x > 0 && enemy.x < CONFIG.enemyLateralSpeed * 0.05);
  const geometry = splitRibbonGeometry(
    game.distance - enemy.z,
    10,
    -1,
    zone.lanes * 4,
  );
  const limit = geometry.width / 2 - CONFIG.enemyRoadMargin;
  assert.ok(Math.abs(enemy.x) <= limit);
  advance(game, 2);
  assert.ok(Math.abs(enemy.x) <= limit);
  assert.ok(Math.abs(enemy.target) <= limit);
  assert.ok(enemy.x > 0);
});

test('opponents on the opposite split do not collide with the player', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.level = 5;
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.turboNext = Infinity;
  const zone = splitSchedule(5)[0]!;
  game.distance = zone.at + CONFIG.playerZ + 20;
  game.splitBranch = 1;
  game.playerX = 0;
  const enemy = game.enemies[0]!;
  enemy.active = true;
  enemy.branch = -1;
  enemy.x = 0;
  enemy.target = 0;
  enemy.z = CONFIG.playerZ;
  enemy.speed = CONFIG.baseSpeed;
  enemy.timer = Infinity;
  enemy.fireTimer = Infinity;
  game.step(0.05, emptyControls());
  assert.equal(enemy.active, true);
  assert.equal(game.damage, 0);
  assert.ok(
    game.enemyPoint(enemy).x < roadCenter(game.distance - CONFIG.playerZ, 1, 5),
  );
});

test('wrapped opposite branches cannot collide, burn or hit each other through the overlap', () => {
  const game = new GameModel(() => 0.5);
  game.startLevel(6);
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.turboNext = Infinity;
  const zone = splitSchedule(6)[0]!;
  const world = zone.at + zone.length / 2;
  game.distance = world + CONFIG.playerZ;
  const enemy = game.enemies[0]!;
  enemy.active = true;
  enemy.branch = -1;
  enemy.x = 0;
  enemy.target = 0;
  enemy.z = CONFIG.playerZ;
  enemy.speed = CONFIG.baseSpeed;
  enemy.timer = Infinity;
  enemy.fireTimer = Infinity;
  assert.ok(Math.abs(game.enemyTrack(enemy).height - game.track.height) > 3);
  assert.equal(game.enemyOnPlayerRoad(enemy), false);
  game.step(0.05, emptyControls());
  assert.equal(game.damage, 0);
  assert.equal(enemy.active, true);
  enemy.z = CONFIG.playerZ + 2;
  game.step(0.05, { ...emptyControls(), accelerate: true });
  assert.equal(game.afterburner, true);
  assert.equal(enemy.active, true);
  enemy.z = -5;
  enemy.speed = 0;
  const bullet = game.bullets[0]!;
  bullet.active = true;
  bullet.x = 0;
  bullet.z = -3;
  bullet.vx = 0;
  delete bullet.launch;
  game.step(0.05, emptyControls());
  assert.equal(bullet.active, true);
  assert.equal(enemy.health, 1);
  const mine = game.enemyBullets[0]!;
  mine.active = true;
  mine.kind = 'mine';
  mine.branch = -1;
  mine.x = 0;
  mine.z = CONFIG.playerZ;
  game.step(0.05, emptyControls());
  assert.equal(mine.active, true);
  assert.equal(game.damage, 0);
});

test('rear collisions push opponents away from the player', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.turboNext = Infinity;
  const enemy = game.enemies[0]!;
  enemy.active = true;
  enemy.fromBehind = true;
  enemy.x = 0;
  enemy.target = 0;
  enemy.z = CONFIG.playerZ;
  enemy.speed = CONFIG.baseSpeed + CONFIG.enemyRearSpeed;
  enemy.timer = Infinity;
  enemy.fireTimer = Infinity;
  game.step(0.05, emptyControls());
  assert.ok(enemy.z > CONFIG.playerZ);
  assert.ok(game.damage > 0);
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
  assert.equal(pickupArtwork('shield').ring, false);
  assert.equal(pickupArtwork('shield').gem, false);
  assert.equal(pickupArtwork('shield').label, false);
  assert.equal(pickupArtwork('health').ring, false);
  assert.equal(pickupArtwork('health').gem, false);
  assert.equal(pickupArtwork('health').label, false);
});

test('supplied pickup and enemy fire icons have real and sci-fi variants', () => {
  assert.match(iconUrl('speed', 'real') ?? '', /Speed_Real\.png$/);
  assert.match(iconUrl('speed', 'sci-fi') ?? '', /Speed_SciFi\.png$/);
  assert.match(iconUrl('fire', 'real') ?? '', /Fire_Real\.png$/);
  assert.match(iconUrl('fire', 'sci-fi') ?? '', /Fire_SciFi\.png$/);
  assert.match(iconUrl('turbo', 'real') ?? '', /Turbo_Real\.png$/);
  assert.match(iconUrl('turbo', 'sci-fi') ?? '', /Turbo_SciFi\.png$/);
  assert.match(iconUrl('shield', 'real') ?? '', /Shield_Real\.svg$/);
  assert.match(iconUrl('shield', 'sci-fi') ?? '', /Shield_SciFi\.svg$/);
  assert.match(iconUrl('health', 'real') ?? '', /Health_Real\.svg$/);
  assert.match(iconUrl('health', 'sci-fi') ?? '', /Health_SciFi\.svg$/);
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
    'shield',
    'health',
    'bullet',
    'missile',
    'mine',
  ] as const)
    assert.notEqual(iconUrl(kind, 'real'), iconUrl(kind, 'sci-fi'));
  for (const kind of ['speed', 'fire', 'turbo', 'shield', 'health'] as const)
    assert.ok(pickupFloatHeight(kind, 0, 0) >= 1.1);
  assert.ok(pickupFloatHeight('ammo', 0, 0) >= 1.1);
  assert.ok(pickupFloatHeight('ammo', 0, 0, 'real', 'mine') >= 0.8);
  assert.equal(pickupHasGoodGlow('ammo', 'mine'), false);
  assert.equal(pickupHasGoodGlow('ammo', 'bullet'), true);
  assert.equal(pickupHasGoodGlow('speed'), true);
  assert.equal(pickupIconScale('turbo'), 4);
  assert.equal(pickupIconScale('speed'), 3.1);
  assert.ok(pickupIconScale('turbo') < pickupIconScale('speed') * 1.5);
  assert.ok(pickupGlowScale('turbo') > pickupGlowScale('speed'));
  for (const kind of ['bullet', 'missile', 'mine'] as const) {
    assert.equal(enemyFireArtworkUrl(kind, 'real'), iconUrl(kind, 'real'));
    assert.equal(enemyFireArtworkUrl(kind, 'sci-fi'), iconUrl(kind, 'sci-fi'));
    assert.match(enemyFireArtworkUrl(kind, 'real'), /icons\/.*_Real\.png$/);
    assert.match(enemyFireArtworkUrl(kind, 'sci-fi'), /icons\/.*_SciFi\.png$/);
  }
  assert.ok(enemyFireArtworkScale('bullet') < 1);
  assert.ok(enemyFireArtworkScale('missile') <= 1);
  assert.ok(enemyFireArtworkScale('mine') >= 4);
  assert.ok(enemyFireGlowScale('bullet') > 0);
  assert.ok(enemyFireGlowScale('missile') > 0);
  assert.ok(enemyFireGlowScale('mine') > 0);
  assert.ok(enemyFireHeight('mine') > 0.8);
  assert.equal(enemyFireHeight('mine'), 0.95);
  assert.ok(enemyFireHeight('bullet') < enemyFireHeight('missile'));
  assert.ok(enemyFireGlowHeight('mine') < enemyFireHeight('mine'));
});

test('pickup glow has a bright outer halo and a softer center', () => {
  const texture = pickupGlowTexture();
  const data = texture.image.data;
  assert.ok(data);
  const center = 63.5;
  const alpha = (x: number, y: number) => data[(y * 128 + x) * 4 + 3]!;
  assert.ok(alpha(64, 64) > 0 && alpha(64, 64) < 100);
  assert.ok(alpha(Math.round(center + 0.68 * center), 64) > 220);
  assert.ok(alpha(0, 64) < 20);
});

test('audio settings are independent, bounded and persist safely', () => {
  assert.deepEqual(readAudioVolumes(undefined), DEFAULT_AUDIO_VOLUMES);
  assert.deepEqual(readAudioVolumes('0,100'), {
    music: 0,
    intro: 0,
    effects: 100,
  });
  assert.deepEqual(readAudioVolumes('25,60,80'), {
    music: 25,
    intro: 60,
    effects: 80,
  });
  assert.deepEqual(readAudioVolumes('101,50'), DEFAULT_AUDIO_VOLUMES);
  assert.deepEqual(readAudioVolumes('25,101,80'), DEFAULT_AUDIO_VOLUMES);
  assert.deepEqual(readAudioVolumes('bad'), DEFAULT_AUDIO_VOLUMES);
  assert.equal(
    serializeAudioVolumes({ music: 42, intro: 55, effects: 73 }),
    '42,55,73',
  );
  assert.equal(volumeLevel(-5), 0);
  assert.equal(volumeLevel(120), 100);
  assert.equal(volumeLevel(Number.NaN), 0);
});

test('racing music loops and the campaign jingle is twice as long and lively', () => {
  assert.equal(musicNote(0), musicNote(32));
  assert.equal(musicNote(1), undefined);
  assert.equal(MUSIC_CHANNELS.length, 10);
  assert.ok(MUSIC_CHANNELS.includes('pad'));
  assert.ok(MUSIC_CHANNELS.includes('percussion'));
  assert.ok(MUSIC_CHANNELS.includes('sub'));
  assert.ok(musicChannels(0).lead);
  assert.ok(musicChannels(0).bass);
  assert.ok(musicChannels(0).arp);
  assert.ok(musicChannels(0).drums.includes('kick'));
  assert.ok(musicChannels(0).pad?.length === 3);
  assert.ok(musicChannels(0).sub);
  assert.ok(musicChannels(1).percussion.includes('shaker'));
  assert.ok(musicChannels(15).fx);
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

test('each track has one three-second turbo pickup in a safe map corridor', () => {
  assert.equal(CONFIG.turboDuration, 3);
  const travel =
    CONFIG.baseSpeed *
    CONFIG.turboMultiplier *
    RACE_WORLD_PACE *
    CONFIG.turboDuration;
  for (const level of LEVELS) {
    const turbos = turboSchedule(level.id);
    assert.equal(turbos.length, 1, `level ${level.id}`);
    for (const turbo of turbos) {
      assert.ok(turbo.at - CONFIG.pickupSpawnLead >= 0);
      assert.ok(turbo.at + travel + CONFIG.turboMargin <= turbo.end);
      assert.ok(
        turboCorridors(level.id).some(
          (corridor) =>
            turbo.at >= corridor.start && turbo.at + travel <= corridor.end,
        ),
      );
      assert.ok(
        junctionSchedule(level.id).every(
          (junction) =>
            Math.abs(junction.at - turbo.at) >= CONFIG.turboHazardClearance,
        ),
      );
    }
  }
});

test('turbo scheduling spawns exactly once and stops after the pickup', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  const schedule = turboSchedule(game.level);
  assert.equal(schedule.length, 1);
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

test('turbo ramps to 16x and eases down without replacing speed upgrades', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.turboNext = Infinity;
  game.speedMultiplier = 3;
  const pickup = game.pickups[0]!;
  pickup.active = true;
  pickup.kind = 'turbo';
  pickup.x = 0;
  pickup.z = CONFIG.playerZ;
  game.step(0.01, emptyControls());
  assert.equal(game.turboActive, true);
  assert.equal(game.turboRemaining, CONFIG.turboDuration);
  assert.equal(game.turboPower, 0);
  assert.equal(game.effectiveSpeedMultiplier, 3);
  assert.equal(game.lastPickup?.kind, 'turbo');
  assert.equal(game.speedMultiplier, 3);
  assert.equal(turboProgress(game.turboRemaining), 100);
  const start = game.distance;
  for (let i = 0; i < 4; i++) game.step(1 / 60, emptyControls());
  assert.ok(game.turboPower > 0 && game.turboPower < 1);
  assert.ok(
    game.effectiveSpeedMultiplier > 3 && game.effectiveSpeedMultiplier < 16,
  );
  for (let i = 0; i < 14; i++) game.step(1 / 60, emptyControls());
  assert.equal(game.turboPower, 1);
  assert.equal(game.effectiveSpeedMultiplier, 16);
  assert.equal(game.raceSpeed, CONFIG.baseSpeed * 16 * RACE_WORLD_PACE);
  assert.equal(game.afterburnerLength, CONFIG.turboAfterburnerLength);
  assert.equal(game.afterburnerWidth, CONFIG.turboAfterburnerWidth);
  for (let i = 0; i < 150; i++) {
    game.playerX = 0;
    game.step(1 / 60, emptyControls());
  }
  assert.equal(game.turboActive, true);
  assert.ok(turboProgress(game.turboRemaining) > 0);
  assert.ok(game.turboPower > 0 && game.turboPower < 1);
  assert.ok(game.distance - start > 500);
  advance(game, 0.3);
  assert.equal(game.turboActive, false);
  assert.equal(game.turboRemaining, 0);
  assert.equal(game.turboPower, 0);
  assert.equal(game.effectiveSpeedMultiplier, 3);
  assert.equal(turboProgress(game.turboRemaining), 0);
  assert.ok(game.afterburnerLength < CONFIG.turboAfterburnerLength);
});

test('top normal gear is exactly half boost travel speed at full acceleration', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.turboNext = Infinity;
  game.speed = CONFIG.maxSpeed;
  game.speedMultiplier = 8;
  const normal = game.raceSpeed;
  game.turboPower = 1;
  const boost = game.raceSpeed;
  assert.equal(normal, CONFIG.baseSpeed * 8 * RACE_WORLD_PACE);
  assert.equal(boost, CONFIG.baseSpeed * 16 * RACE_WORLD_PACE);
  assert.equal(boost, normal * 2);
  game.turboPower = 0;
  const before = game.distance;
  game.step(0.05, { ...emptyControls(), accelerate: true });
  assert.equal(game.distance - before, normal * 0.05);
});

test('race travel is 15 percent slower without changing gears or mini-game pace', () => {
  assert.equal(CONFIG.raceSpeedScale, 0.85);
  assert.equal(RACE_WORLD_PACE, CONFIG.worldPace * 0.85);
  assert.equal(
    RACE_DISTANCE,
    CONFIG.baseSpeed * CONFIG.worldPace * CONFIG.duration,
  );
  for (const gear of [1, 2, 3, 4, 6, 8]) {
    const game = new GameModel(() => 0.5);
    game.start();
    game.enemyTimer = Infinity;
    game.pickupNext = Infinity;
    game.turboNext = Infinity;
    game.speedMultiplier = gear;
    const before = game.distance;
    const elapsed = game.elapsed;
    game.step(0.05, { ...emptyControls(), accelerate: true });
    assert.equal(game.speedMultiplier, gear);
    assert.ok(
      Math.abs(
        game.distance -
          before -
          CONFIG.baseSpeed * CONFIG.worldPace * 0.85 * gear * 0.05,
      ) < 0.0001,
    );
    assert.ok(Math.abs(game.elapsed - elapsed - gear * 0.85 * 0.05) < 0.0001);
    assert.equal(
      game.raceSpeed,
      CONFIG.baseSpeed * CONFIG.worldPace * 0.85 * gear,
    );
  }
  const game = new GameModel(() => 0.5);
  game.start();
  game.turboPower = 1;
  assert.equal(game.raceSpeed, CONFIG.baseSpeed * 16 * CONFIG.worldPace * 0.85);
  assert.equal(game.effectiveSpeedMultiplier, 16);
  assert.equal(game.breaker.roadSpeed, CONFIG.baseSpeed * CONFIG.worldPace * 7);
  game.space.start(1, 4);
  game.space.step(0.05, false, true, false);
  assert.equal(SPACE.speed, 22);
  assert.equal(game.space.playerX, SPACE.speed * 0.05);
});

test('turbo duration uses wall time when simulation frames are capped', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.turboNext = Infinity;
  const pickup = game.pickups[0]!;
  pickup.active = true;
  pickup.kind = 'turbo';
  pickup.x = 0;
  pickup.z = CONFIG.playerZ;
  game.step(0.01, emptyControls());
  game.step(0.05, emptyControls(), 2);
  assert.equal(game.turboRemaining, 1);
  assert.equal(game.turboActive, true);
  game.step(0.05, emptyControls(), 1);
  assert.equal(game.turboRemaining, 0);
  assert.equal(game.turboActive, false);
});

test('turbo caps corner drift so sharp map corners remain steerable', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.level = 20;
  game.steerAssist = 'off';
  game.speed = CONFIG.maxSpeed;
  game.speedMultiplier = 8;
  let sharpest = 0;
  for (let world = 0; world < RACE_DISTANCE; world += 8)
    if (
      splitProfile(world, 20, 1).blend < 0.1 &&
      Math.abs(roadCurvature(world, 20)) > Math.abs(roadCurvature(sharpest, 20))
    )
      sharpest = world;
  game.distance = sharpest + CONFIG.playerZ;
  game.turboPower = 1;
  assert.ok(Math.abs(game.cornerDrift) > 0);
  assert.ok(Math.abs(game.cornerDrift) <= CONFIG.turboCornerDrift);
  game.turboPower = 0;
  assert.ok(Math.abs(game.cornerDrift) > CONFIG.turboCornerDrift);
});

test('turbo provides enough speed for jumps when acceleration is held', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.level = 4;
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.turboNext = Infinity;
  const jump = game.levelJumps[0]!;
  assert.ok(jump.time !== undefined);
  beforeJump(game, jump.time);
  game.speedMultiplier = 1;
  game.speed = CONFIG.baseSpeed;
  game.turboPower = 1;
  game.turboRemaining = CONFIG.turboDuration;
  game.step(0.05, { ...emptyControls(), accelerate: true });
  assert.ok(game.jump);
  assert.equal(game.status, 'playing');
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
  assert.equal(road.group.getObjectByName('split-sign-1')?.visible, false);
  road.update(
    splitSchedule(5)[0]!.at - 120 + CONFIG.playerZ,
    [],
    1,
    [],
    0,
    [],
    5,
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
      entry.side * (roadWidth(entry.at) / 2 - 0.2),
    );
    const group = road.group.getObjectByName(`road-junction-${entry.id}`);
    assert.ok(group?.visible);
    assert.equal(group.getObjectByName('junction-gantry')?.visible, true, `level ${level.id} junction ${entry.at}`);
    assert.ok(
      !road.group.children.some(
        (child) =>
          child.visible &&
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
  assert.equal(beam.position.z, 0);
  assert.equal(leftPost.position.z, 0);
  assert.equal(rightPost.position.z, 0);
  for (const label of [sciFi, real]) {
    assert.equal(label.position.z, 0.55);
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
  assert.equal(gantry.visible, true);
  assert.equal(real.visible, true);
  assert.ok(group.position.z > CONFIG.playerZ);
  road.update(junction.at + 36);
  assert.equal(group.visible, false);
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

test('overhead transition banners retain their chosen label and scroll past the car', () => {
  const road = new Road();
  const junction = JUNCTIONS[0]!;
  const id = `road-junction-${junction.at}`;
  const approach = junction.at - 50 + CONFIG.playerZ;
  road.update(approach, [], 1, [], 0, [], 1, -8);
  const group = road.group.getObjectByName(id)!;
  const gantry = group.getObjectByName('junction-gantry')!;
  const sciFi = group.getObjectByName('transition-sci-fi')!;
  const real = group.getObjectByName('transition-real')!;
  assert.equal(sciFi.visible, true);
  road.update(junction.at - 1, [], 1, [], 0, [], 1, -8);
  assert.equal(gantry.visible, true);
  road.setEnvironment('sci-fi');
  road.update(junction.at + CONFIG.playerZ + 1, [], 1, [], 0, [], 1, -8);
  assert.equal(gantry.visible, true);
  assert.equal(sciFi.visible, true);
  assert.equal(real.visible, false);
  assert.ok(group.position.z > CONFIG.playerZ);
  road.update(junction.at + 30, [], 1, [], 0, [], 1, -8);
  assert.equal(gantry.visible, true);
  assert.ok(group.position.z > 25);
  road.update(junction.at + 36, [], 1, [], 0, [], 1, -8);
  assert.equal(group.visible, false);
});

test('world transitions use a short car glow and respect reduced motion', () => {
  const transition = new WorldTransition();
  assert.equal(transition.active, false);
  assert.equal(transition.progress, 1);
  transition.start('sci-fi');
  assert.equal(transition.active, true);
  assert.equal(transition.progress, 0);
  assert.equal(transition.color, 0x70eaff);
  assert.equal(transition.scale, 2);
  assert.ok(transition.opacity > 0);
  transition.update(-1);
  assert.equal(transition.progress, 0);
  transition.update(WORLD_TRANSITION_DURATION / 2);
  assert.equal(transition.progress, 0.5);
  assert.ok(transition.scale > 2);
  transition.start('real');
  assert.equal(transition.progress, 0);
  assert.equal(transition.color, 0xffc36d);
  transition.update(WORLD_TRANSITION_DURATION);
  assert.equal(transition.active, false);
  assert.equal(transition.progress, 1);
  transition.update(1);
  assert.equal(transition.progress, 1);
  transition.start('sci-fi', true);
  assert.equal(transition.scale, 2.5);
  transition.update(WORLD_TRANSITION_DURATION / 2);
  assert.equal(transition.active, false);
  transition.start('real');
  transition.update(WORLD_TRANSITION_DURATION / 2);
  assert.equal(transition.active, true);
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

test('sci-fi mesas keep clear road shoulders and retain their world positions', () => {
  const landscape = new SciFiLandscape();
  const mesas = Array.from({ length: 20 }, (_, index) =>
    landscape.group.getObjectByName(`sci-fi-mesa-${index + 1}`)!,
  );
  assert.ok(mesas.every((mesa) => mesa instanceof Group));
  assert.ok(mesas.every((mesa) => mesa.getObjectByName('mesa-neon-rim')));
  assert.ok(
    mesas.some(
      (mesa) => mesa.getObjectByName('mesa-crystals')?.children.length,
    ),
  );
  landscape.group.visible = true;
  landscape.update(100, 1, 1, 1);
  for (const [index, mesa] of mesas.entries()) {
    const side = index % 2 === 0 ? -1 : 1;
    const row = Math.floor(index / 2);
    const at = row * 24 + (side === 1 ? 7 : 0);
    const relative = ((((at - 92 + 30) % 240) + 240) % 240) - 30;
    const world = 92 + relative;
    const center = roadPoint(world, 92, 1, 1);
    assert.ok(
      Math.hypot(mesa.position.x - center.x, mesa.position.z - center.z) >
        roadWidth(world) / 2 + 6,
    );
    assert.ok(mesa.position.y >= 0 && mesa.position.y <= 2.5);
    assert.ok(mesa.position.z >= -205 && mesa.position.z <= 40);
  }
  const positions = mesas.map((mesa) => mesa.position.clone());
  landscape.update(110, 2, 1, 1);
  for (const [index, mesa] of mesas.entries()) {
    const delta = mesa.position.z - positions[index]!.z - 10;
    assert.ok(Math.abs(((((delta + 120) % 240) + 240) % 240) - 120) < 3);
  }
  landscape.setLowGraphics(true);
  assert.equal(mesas.filter((mesa) => mesa.visible).length, 10);
  assert.ok(
    mesas.every((mesa) => !mesa.getObjectByName('mesa-crystals')?.visible),
  );
  landscape.setLowGraphics(false);
  assert.ok(mesas.every((mesa) => mesa.visible));
  assert.ok(
    mesas.every((mesa) => mesa.getObjectByName('mesa-crystals')?.visible),
  );
});

test('sci-fi mesa edges never overlap tight corners or split road branches', () => {
  for (const level of [3, 6, 8, 15, 20]) {
    const worlds = [100, 500, 850, 1200, 1600, 2200, 2700];
    for (const zone of splitSchedule(level))
      worlds.push(zone.at - 50, zone.at, zone.at + zone.length / 2);
    for (const world of worlds) {
      const center = roadPoint(world, world, 1, level);
      for (const side of [-1, 1]) {
        for (const width of [10, 13, 16]) {
          const minimum = 7 + width * 0.7;
          const offset = sciFiMesaOffset(world, level, 1, side, width, minimum);
          const depth = width * 0.65 * 1.08 + 3;
          for (let sample = -2; sample <= 2; sample++) {
            const at = world + (sample * depth) / 2;
            const point = roadPoint(at, world, 1, level);
            const track = splitProfile(at, level, side, 'sci-fi');
            const branch = track.active
              ? splitRibbonGeometry(at, level, side, track.lanes * 4)
              : undefined;
            const edge = Math.max(
              roadWidth(at) / 2,
              branch ? side * branch.offset + branch.width / 2 : 0,
            );
            const drift = side * (point.x - center.x);
            const gap =
              roadWidth(world) / 2 + offset - drift - width * 1.08 - edge;
            assert.ok(
              gap >= 5.99,
              `level ${level}, world ${world}, side ${side}, width ${width}: ${gap}`,
            );
          }
        }
      }
    }
  }
  const zone = splitSchedule(6)[0]!;
  assert.ok(sciFiMesaOffset(zone.at - 50, 6, 1, 1, 13, 16.1) > 13 * 1.08 + 6);
  const landscape = new SciFiLandscape();
  landscape.group.visible = true;
  landscape.update(zone.at - 50 + CONFIG.playerZ, 1, 1, 6);
  for (let index = 0; index < 20; index++) {
    const mesa = landscape.group.getObjectByName(`sci-fi-mesa-${index + 1}`)!;
    const body = mesa.getObjectByName('mesa-body') as Mesh;
    const side = index % 2 === 0 ? -1 : 1;
    const row = Math.floor(index / 2);
    const distant = row % 3 === 2;
    const width = distant ? 17 + (row % 3) * 3 : 10 + (row % 3) * 3;
    const minimum = distant ? 28 + width * 0.7 : 7 + width * 0.7;
    const at = row * 24 + (side === 1 ? 7 : 0);
    const reference = zone.at - 50;
    const relative = ((((at - reference + 30) % 240) + 240) % 240) - 30;
    const world = reference + relative;
    const center = roadPoint(world, reference, 1, 6);
    const offset = sciFiMesaOffset(world, 6, 1, side, width, minimum);
    assert.equal(body.scale.x, width);
    assert.ok(
      Math.abs(
        Math.hypot(mesa.position.x - center.x, mesa.position.z - center.z) -
          (roadWidth(world) / 2 + offset),
      ) < 0.001,
    );
  }
});

test('sci-fi shelves and roadside neon follow the selected track elevation', () => {
  const landscape = new SciFiLandscape();
  landscape.group.visible = true;
  const road = new Road();
  road.setEnvironment('sci-fi');
  const zone = splitSchedule(8)[1]!;
  const reference = zone.at + zone.length / 2;
  landscape.update(reference + CONFIG.playerZ, 1, 1, 8);
  road.update(reference + CONFIG.playerZ, [], 1, [], 0, [], 8);
  for (let index = 0; index < 20; index++) {
    const mesa = landscape.group.getObjectByName(`sci-fi-mesa-${index + 1}`)!;
    const row = Math.floor(index / 2);
    const side = index % 2 === 0 ? -1 : 1;
    const at = row * 24 + (side === 1 ? 7 : 0);
    const relative = ((((at - reference + 30) % 240) + 240) % 240) - 30;
    const track = splitProfile(reference + relative, 8, 1, 'sci-fi');
    const offset = mesa.position.y - track.height;
    assert.ok(offset >= 0 && offset <= 2.5);
  }
  const neon = road.group.children.filter(
    (object) =>
      object.name.startsWith('road-scenery-') &&
      object.visible &&
      object.getObjectByName('neon-scenery')?.visible,
  );
  assert.ok(neon.length > 0);
  for (const object of neon) {
    const world = object.userData.world as number;
    assert.equal(
      object.position.y,
      splitProfile(world, 8, 1, 'sci-fi').height + 0.6,
    );
  }
  const wrapped = splitSchedule(6)[0]!;
  const wrappedWorld = wrapped.at + wrapped.length / 2;
  landscape.update(wrappedWorld + CONFIG.playerZ, 1, 1, 6, -1);
  road.update(
    wrappedWorld + CONFIG.playerZ,
    [],
    1,
    [],
    0,
    [],
    6,
    0,
    undefined,
    -1,
  );
  const mesa = landscape.group.getObjectByName('sci-fi-mesa-1')!;
  const relative = ((((0 - wrappedWorld + 30) % 240) + 240) % 240) - 30;
  assert.equal(
    mesa.position.y,
    splitProfile(wrappedWorld + relative, 6, -1, 'sci-fi').height,
  );
  const roadside = road.group.getObjectByName('road-scenery-0-left')!;
  assert.equal(
    roadside.position.y,
    splitProfile(roadside.userData.world as number, 6, -1, 'sci-fi').height +
      0.6,
  );
});

test('sci-fi buildings and tree islands stay anchored to their mesa shelves', () => {
  const landscape = new SciFiLandscape();
  landscape.group.visible = true;
  const islands = Array.from({ length: 8 }, (_, index) =>
    landscape.group.getObjectByName(`sci-fi-island-${index + 1}`)!,
  );
  const buildings = Array.from({ length: 10 }, (_, index) =>
    landscape.group.getObjectByName(`sci-fi-building-${index + 1}`)!,
  );
  const objects = [...islands, ...buildings];
  assert.ok(
    objects.every((object) => object.parent?.name.startsWith('sci-fi-mesa-')),
  );
  assert.equal(
    new Set(objects.map((object) => object.parent)).size,
    objects.length,
  );
  for (const island of islands) {
    const rock = island.getObjectByName('island-rock') as Mesh;
    rock.geometry.computeBoundingBox();
    const bottom =
      island.position.y +
      rock.position.y +
      rock.geometry.boundingBox!.min.y * rock.scale.y;
    assert.ok(bottom >= -0.5 && bottom <= 0.2);
  }
  for (const building of buildings) {
    const tower = building.getObjectByName('building-tower') as Mesh;
    const bottom = building.position.y + tower.position.y - tower.scale.y / 2;
    assert.ok(bottom >= 0 && bottom <= 0.2);
  }
  const local = objects.map((object) => ({
    position: object.position.clone(),
    rotation: object.rotation.clone(),
  }));
  for (const [distance, time] of [
    [100, 1],
    [115, 8],
    [180, 25],
  ]) {
    landscape.update(distance!, time!, 1, 1);
    landscape.group.updateMatrixWorld(true);
    for (const [index, object] of objects.entries()) {
      assert.ok(object.position.equals(local[index]!.position));
      assert.ok(object.rotation.equals(local[index]!.rotation));
      assert.ok(
        object
          .getWorldPosition(new Vector3())
          .distanceTo(object.parent!.localToWorld(object.position.clone())) <
          0.001,
      );
    }
  }
  landscape.setLowGraphics(true);
  const visible = objects.filter(
    (object) => object.visible && object.parent?.visible,
  );
  assert.ok(visible.length >= 8 && visible.length <= 10);
  assert.ok(visible.some((object) => object.name.includes('island')));
  assert.ok(visible.some((object) => object.name.includes('building')));
  landscape.setLowGraphics(false);
  assert.ok(
    objects.every((object) => object.visible && object.parent?.visible),
  );
});

test('sci-fi lighting contrasts with real lighting without hiding road detail', () => {
  for (const theme of LEVEL_THEMES) {
    const real = levelLighting(theme, 'real');
    const sciFi = levelLighting(theme, 'sci-fi');
    assert.ok(sciFi.sun - sciFi.ambient > real.sun - real.ambient);
    assert.ok(sciFi.fill > real.fill);
    assert.ok(sciFi.headlights >= 0.2);
    assert.ok(sciFi.reflection >= 0.7);
    assert.ok(sciFi.fogFar > 250);
  }
});

test('split ribbons meet without overlapping and scenery clears roadside objects', () => {
  const zone = splitSchedule(5)[0]!;
  const start = zone.at - 110;
  const left = splitRibbonGeometry(start, 5, -1, 16);
  const right = splitRibbonGeometry(start, 5, 1, 16);
  assert.ok(
    Math.abs(left.offset + left.width / 2 - (right.offset - right.width / 2)) <
      0.001,
  );
  assert.ok(splitClearance(zone.at, 5) > 0);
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

test('the ground follows the track and only scrolls with race distance', () => {
  for (const { id: level } of LEVELS) {
    const road = new Road();
    road.setTheme(level);
    for (const distance of [100, 600, 1200]) {
      road.update(distance, [], 1, [], 0, [], level);
      const ground = road.group.getObjectByName('real-ground');
      assert.ok(ground instanceof Mesh);
      assert.ok(ground.material instanceof MeshStandardMaterial);
      assert.equal(ground.material.map?.offset.x, 0);
      const positions = ground.geometry.getAttribute('position');
      const uv = ground.geometry.getAttribute('uv');
      ground.updateMatrixWorld();
      for (let index = 0; index < positions.count; index += 137) {
        const x = (uv.getX(index) - 0.5) * 500;
        const y = (uv.getY(index) - 0.5) * 500;
        const world = distance + 70 + y;
        const expected = roadPoint(
          world,
          distance - CONFIG.playerZ,
          1,
          level,
          x,
        );
        const actual = new Vector3(
          positions.getX(index),
          positions.getY(index),
          positions.getZ(index),
        );
        ground.localToWorld(actual);
        assert.ok(Math.abs(actual.x - expected.x) < 0.001);
        assert.ok(Math.abs(actual.z - expected.z) < 0.001);
        assert.ok(Math.abs(actual.y - groundHeight(world, level)) < 0.001);
      }
    }
    road.update(1200, [], 1, [], 20, [], level);
    const ground = road.group.getObjectByName('real-ground');
    assert.ok(ground instanceof Mesh);
    assert.ok(ground.material instanceof MeshStandardMaterial);
    const before = ground.material.map?.offset.y;
    road.update(1200, [], 1, [], 40, [], level);
    assert.equal(ground.material.map?.offset.y, before);
    road.update(1220, [], 1, [], 40, [], level);
    assert.ok(
      Math.abs(
        (ground.material.map?.offset.y ?? 0) - (before ?? 0) - 20 / (500 / 12),
      ) < 0.001,
    );
  }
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

test('main and split road surfaces meet across the full width at both boundaries', () => {
  for (const level of [3, 6, 8]) {
    const road = new Road();
    const zone = splitSchedule(level)[0]!;
    const entry = zone.at - SPLIT_TRANSITION;
    const exit = zone.at + zone.length + SPLIT_TRANSITION;
    const special = !!featureWorld(level, zone.id);
    for (const boundary of [entry, exit]) {
      road.update(boundary + CONFIG.playerZ, [], 1, [], 0, [], level);
      const strip = road.group.children.find((child) => {
        if (
          !(child instanceof Mesh) ||
          child.name !== 'road-strip' ||
          !child.visible
        )
          return false;
        const worlds = child.geometry.getAttribute('roadWorld');
        return (
          Math.abs(worlds.getX(0) - boundary) < 0.001 ||
          Math.abs(worlds.getX(worlds.count - 2) - boundary) < 0.001
        );
      });
      assert.ok(strip instanceof Mesh);
      const positions = strip.geometry.getAttribute('position');
      const worlds = strip.geometry.getAttribute('roadWorld');
      const index =
        Math.abs(worlds.getX(0) - boundary) < 0.001 ? 0 : positions.count - 2;
      const left = strip.position.x + positions.getX(index);
      const right = strip.position.x + positions.getX(index + 1);
      assert.ok(Math.abs(right - left - roadWidth(boundary)) < 0.001);
      const branches = (special ? [1] : [-1, 1]).map((side) => {
        const group = road.group.getObjectByName(
          `split-road-${side === -1 ? 1 : 2}`,
        );
        assert.ok(group?.visible);
        const branch = group.getObjectByName('split-road-surface');
        assert.ok(branch instanceof Mesh);
        const vertices = branch.geometry.getAttribute('position');
        const vertex = boundary === entry ? 0 : vertices.count - 2;
        return [
          group.position.x + vertices.getX(vertex),
          group.position.x + vertices.getX(vertex + 1),
        ];
      });
      assert.ok(Math.abs(branches[0]![0] - left) < 0.001);
      assert.ok(Math.abs(branches.at(-1)![1] - right) < 0.001);
      if (!special)
        assert.ok(Math.abs(branches[0]![1] - branches[1]![0]) < 0.001);
      assert.equal(
        splitRibbonGeometry(boundary, level, 1, zone.lanes * 4).offset,
        special ? 0 : roadWidth(boundary) / 4,
      );
    }
  }
});

test('split lane dashes are instanced through the visible ribbon and clear outside it', () => {
  const road = new Road();
  const zone = splitSchedule(6)[0]!;
  const dashes = road.group.getObjectByName('split-lane-divider-instances');
  const mainDashes = road.group.getObjectByName('lane-divider-instances');
  assert.ok(dashes instanceof InstancedMesh);
  assert.ok(mainDashes instanceof Mesh);
  const matrix = new Matrix4();
  const visible = () => {
    const count = dashes.instanceMatrix.array.length / 16;
    return Array.from({ length: count }, (_, index) => {
      dashes.getMatrixAt(index, matrix);
      return matrix.elements[0] > 0;
    }).filter(Boolean).length;
  };
  road.update(zone.at + CONFIG.playerZ, [], 1, [], 0, [], 6);
  assert.equal(dashes.visible, true);
  assert.ok(visible() > 100);
  assert.equal(dashes.material, mainDashes.material);
  road.update(0, [], 1, [], 0, [], 6);
  assert.equal(dashes.visible, false);
  assert.equal(visible(), 0);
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
  road.setEnvironment('sci-fi');
  const zone = splitSchedule(8)[1]!;
  road.update(zone.at - 300, [], 1, [], 0, [], 8);
  assert.equal(road.group.getObjectByName('split-road-4')?.visible, true);
  road.update(zone.at - 340, [], 1, [], 0, [], 8);
  assert.equal(road.group.getObjectByName('split-road-4')?.visible, true);
  road.update(zone.at - 380, [], 1, [], 0, [], 8);
  assert.equal(road.group.getObjectByName('split-road-4')?.visible, false);
  assert.equal(CONFIG.splitDrawDistance, 360);
  assert.ok(CONFIG.splitMarkingFade < 0.4);
  assert.ok(CONFIG.bridgeDrawDistance > 220);
  assert.ok(CONFIG.roadMarkingDrawDistance >= 250);
});

test('split lane markings are dashed across the full visible ribbon', () => {
  const road = new Road();
  const zone = splitSchedule(6)[0]!;
  road.update(zone.at + CONFIG.playerZ, [], 1, [], 0, [], 6);
  const dashes = road.group.getObjectByName('split-lane-divider-instances');
  assert.ok(dashes instanceof InstancedMesh);
  assert.ok(dashes.material instanceof MeshStandardMaterial);
  assert.equal(dashes.material.fog, false);
  assert.equal(dashes.visible, true);
  assert.equal(dashes.count, 1200);
});

test('split, tunnel and flyover dashes cover the road behind and far ahead of the car', () => {
  for (const [level, zoneIndex, environment] of [
    [6, 0, 'real'],
    [8, 0, 'real'],
    [8, 1, 'sci-fi'],
  ] as const) {
    const road = new Road();
    road.setEnvironment(environment);
    const zone = splitSchedule(level)[zoneIndex]!;
    road.update(zone.at + 20 + CONFIG.playerZ, [], 1, [], 0, [], level);
    const dashes = road.group.getObjectByName('split-lane-divider-instances');
    assert.ok(dashes instanceof InstancedMesh);
    const matrix = new Matrix4();
    const positions: number[] = [];
    for (let index = 0; index < dashes.count; index++) {
      dashes.getMatrixAt(index, matrix);
      if (
        Math.hypot(
          matrix.elements[0]!,
          matrix.elements[1]!,
          matrix.elements[2]!,
        ) > 0.01
      )
        positions.push(matrix.elements[14]!);
    }
    assert.ok(positions.length > 50);
    assert.ok(Math.max(...positions) > CONFIG.playerZ);
    assert.ok(Math.min(...positions) < -100);
  }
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

test('REAL weather renders distinct snow, mist, rain, wind and heat without changing gameplay', () => {
  const weather = new WeatherVisual();
  const particles = weather.group.getObjectByName('weather-particles');
  const streaks = weather.group.getObjectByName('weather-streaks');
  assert.ok(particles instanceof Points && streaks instanceof LineSegments);
  weather.setWeather('snow', 'real', false);
  weather.update(1, 0, 1);
  assert.equal(weather.group.visible, true);
  assert.equal(particles.visible, true);
  assert.equal(streaks.visible, false);
  assert.equal(particles.geometry.drawRange.count, 180);
  weather.setWeather('mist', 'real', false);
  assert.equal(particles.visible, true);
  assert.equal(particles.material.sizeAttenuation, false);
  weather.setWeather('rain', 'real', false);
  weather.update(1, 0, 3);
  assert.equal(particles.visible, false);
  assert.equal(streaks.visible, true);
  const positions = streaks.geometry.getAttribute('position');
  assert.ok(positions.getY(1) < positions.getY(0));
  weather.setWeather('wind', 'real', false);
  weather.update(1, 0, 7);
  assert.ok(positions.getX(1) > positions.getX(0));
  weather.update(1, 0, 8);
  assert.ok(positions.getX(1) < positions.getX(0));
  weather.setWeather('heat', 'real', false);
  assert.equal(streaks.visible, true);
  weather.update(1, 0, 9, true);
  assert.equal(weather.group.visible, false);
  weather.update(1, 0, 9, false);
  assert.equal(weather.group.visible, true);
  weather.setWeather('rain', 'sci-fi', false);
  assert.equal(weather.group.visible, false);
  assert.match(trackNote(11), /wind/);
  assert.match(trackScene(11), /stroke="#e8f7e6"/);
  assert.match(trackNote(7), /sandstorm/);
  assert.match(trackScene(7), /sandstorm/);
});

test('weather is limited to high and ultra and follows road bends and elevation', () => {
  assert.equal(weatherGraphics('auto'), false);
  assert.equal(weatherGraphics('low'), false);
  assert.equal(weatherGraphics('medium'), false);
  assert.equal(weatherGraphics('high'), true);
  assert.equal(weatherGraphics('ultra'), true);
  const road = new Road();
  const weather = road.group.getObjectByName('real-weather');
  assert.ok(weather);
  assert.equal(weather.visible, true);
  road.setWeatherGraphics(false);
  assert.equal(weather.visible, false);
  road.setWeatherGraphics(true);
  assert.equal(weather.visible, true);
  const visual = new WeatherVisual();
  visual.setWeather('snow', 'real', false);
  visual.setGraphics(false);
  visual.update(1, 0, 1);
  assert.equal(visual.group.visible, false);
  visual.setGraphics(true);
  visual.update(1, 0, 1, false, 100 + CONFIG.playerZ);
  const particles = visual.group.getObjectByName('weather-particles');
  assert.ok(particles instanceof Points);
  const z = particles.geometry.getAttribute('position').getZ(0);
  visual.update(1, 0, 1, false, 120 + CONFIG.playerZ);
  assert.ok(particles.geometry.getAttribute('position').getZ(0) - z > 15);
  const zone = splitSchedule(7).find(
    (item) => item.wrap && !featureWorld(7, item.id),
  )!;
  const world = zone.at + zone.length * 0.25;
  assert.ok(weatherTrackHeight(world, 7, 1) > weatherTrackHeight(world, 7, -1));
  const point = weatherPosition(world, world - 30, 1, 7, 4, 2, 1);
  assert.equal(point.y, splitProfile(world, 7, 1).height + 2);
  const jump = levelJumpSchedule(2)[0]!;
  assert.equal(weatherTrackHeight(jump.at - CONFIG.jumpRampLength - 1, 2), 0);
  assert.ok(weatherTrackHeight(jump.at, 2) > 0.2);
});

test('snow is limited to three themes and rain, wind and sandstorms recur', () => {
  const levels = (weather: string) =>
    LEVEL_THEMES.flatMap((theme, index) =>
      theme.weather === weather ? [index + 1] : [],
    );
  assert.deepEqual(levels('snow'), [1, 6, 13]);
  assert.deepEqual(levels('rain'), [3, 9, 15, 19]);
  assert.deepEqual(levels('wind'), [5, 11, 17]);
  assert.deepEqual(levels('sandstorm'), [7, 8, 12, 14, 16, 18]);
  assert.deepEqual(
    LEVELS.filter((level) => level.snow.length).map((level) => level.id),
    [6, 13],
  );
});

test('sandstorms render moving cyclones and only a direct crossing spins the car', () => {
  const weather = new WeatherVisual();
  const cyclones = weather.group.getObjectByName('sandstorm-cyclones');
  assert.ok(cyclones instanceof Group);
  weather.setWeather('sandstorm', 'real', false);
  const scheduled = cycloneSchedule(7);
  assert.equal(scheduled.length, 3);
  const cyclone = scheduled[0]!;
  weather.update(1, 0, 7, false, cyclone.at + CONFIG.playerZ - 35);
  const visual = cyclones.getObjectByName('cyclone-1');
  assert.ok(visual);
  assert.equal(visual.visible, true);
  const before = visual.position.x;
  weather.update(2, 0, 7, false, cyclone.at + CONFIG.playerZ - 15);
  assert.notEqual(visual.position.x, before);
  weather.setWeather('sandstorm', 'sci-fi', false);
  assert.equal(weather.group.visible, false);
  for (const level of [7, 8, 12, 14, 16, 18]) {
    const items = cycloneSchedule(level);
    assert.equal(items.length, 3);
    for (const item of items) {
      assert.ok(
        !splitSchedule(level).some(
          (zone) =>
            item.at >= zone.at - SPLIT_TRANSITION - 25 &&
            item.at <= zone.at + zone.length + SPLIT_TRANSITION + 25,
        ),
      );
      assert.ok(
        !junctionSchedule(level).some(
          (junction) => Math.abs(junction.at - item.at) <= 25,
        ),
      );
    }
  }
  assert.equal(cycloneX(cyclone, cyclone.at), cyclone.lane);
  const game = new GameModel(() => 0.5);
  game.startLevel(7);
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.turboNext = Infinity;
  game.steerAssist = 'off';
  game.distance = cyclone.at + CONFIG.playerZ - 1;
  game.playerX = -cyclone.lane;
  game.step(0.05, emptyControls());
  assert.equal(game.spinTimer, 0);
  assert.ok(!game.events.includes('cyclone'));
  game.distance = cyclone.at + CONFIG.playerZ - 30;
  assert.equal(getHazard(game)?.kind, 'cyclone');
  game.distance = cyclone.at + CONFIG.playerZ - 1;
  game.playerX = cyclone.lane;
  game.step(0.05, emptyControls());
  assert.ok(game.spinTimer > 0);
  assert.ok(game.cycloneHitTimer > 0);
  assert.ok(game.events.includes('cyclone'));
  assert.equal(getHazard(game)?.kind, 'cyclone');
  game.step(0.05, emptyControls());
  assert.equal(game.events.filter((event) => event === 'cyclone').length, 1);
});

test('REAL scenery keeps its geometry clear of the road across every level and shore', () => {
  for (const level of LEVELS) {
    for (let world = 0; world < RACE_DISTANCE; world += 15) {
      for (const side of [-1, 1]) {
        for (const variant of [0, 1, 2]) {
          const offset = sceneryOffset(world, level.id, side, variant);
          const extent = variant === 0 ? 1.9 : variant === 1 ? 2 : 1.5;
          assert.ok(
            offset - roadWidth(world) / 2 - extent >= 4,
            `level ${level.id}, world ${world}, side ${side}, variant ${variant}`,
          );
        }
      }
    }
  }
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
  assert.equal(LEVELS[9]!.snow.length, 0);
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
  assert.equal(readKeyboardLayout('qaop'), 'qaop');
  assert.equal(readKeyboardLayout('arrows'), 'arrows');
  assert.equal(readKeyboardLayout('invalid'), 'arrows');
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
  assert.equal(
    car.group.getObjectByName('car-headlight-halo-left')?.visible,
    false,
  );
  setCarLighting(car, night.headlights, true);
  assert.equal(car.headlights.visible, false);
  assert.equal(car.headlightMaterial.opacity, 0);
  for (const [index, beam] of car.headlights.children.entries()) {
    assert.equal(beam.position.x, index === 0 ? -1.05 : 1.05);
    assert.equal(beam.scale.x, 1.8);
  }
  setCarLighting(car, 0);
  assert.equal(car.headlights.visible, false);
  assert.equal(car.headlightMaterial.opacity, 0);
  const texture = headlightTexture();
  const data = texture.image.data;
  assert.ok(data);
  assert.ok(data[3] === 0);
  assert.ok(data.some((value, index) => index % 4 === 3 && value > 100));
  assert.ok(data[(Math.floor(128 * 0.8) * 64 + 32) * 4 + 3]! > 140);
  assert.ok(data[(Math.floor(128 * 0.4) * 64 + 24) * 4 + 3]! > 30);
  assert.ok(data[(Math.floor(128 * 0.4) * 64 + 12) * 4 + 3]! > 40);
});

test('headlights boost on elevated roads and projected beams follow bridge elevation', () => {
  assert.equal(headlightStrength(0), 0);
  assert.equal(headlightStrength(0, 2), 0.45);
  assert.equal(headlightStrength(1, 2), 1);
  assert.equal(headlightStrength(0.2, 0.5), 0.2);
  const game = new GameModel(() => 0.5);
  game.start();
  const beams = new RoadHeadlights();
  assert.equal(beams.group.children.length, 2);
  const left = beams.group.getObjectByName('road-headlight-left');
  const right = beams.group.getObjectByName('road-headlight-right');
  assert.ok(left instanceof Mesh && right instanceof Mesh);
  assert.ok(left.material instanceof MeshBasicMaterial);
  beams.update(game, 0);
  assert.equal(beams.group.visible, false);
  beams.update(game, 1);
  assert.equal(beams.group.visible, true);
  assert.ok(left.material.opacity > 0.6);
  assert.ok(
    Math.abs(left.geometry.getAttribute('position').getY(0) - 0.08) < 0.001,
  );
  game.level = 6;
  const zone = splitSchedule(6)[0]!;
  game.distance = zone.at + zone.length / 2 + CONFIG.playerZ;
  game.splitBranch = 1;
  const world = game.distance - CONFIG.playerZ;
  beams.update(game, 1);
  const height = splitProfile(world + 7.5, 6, 1).height;
  assert.ok(height > 2);
  assert.ok(
    Math.abs(left.geometry.getAttribute('position').getY(0) - (height + 0.12)) <
      0.001,
  );
  assert.equal(left.material.polygonOffset, true);
  assert.ok(left.material.polygonOffsetUnits < 0);
  assert.ok(
    left.geometry.getAttribute('position').getX(0) !==
      right.geometry.getAttribute('position').getX(0),
  );
  const texture = headlightTexture();
  assert.ok(texture.image.data);
  assert.ok(texture.image.data[32 * 4 + 3]! > 0);
});

test('headlight sprays extend farther inside tunnels without changing normal roads', () => {
  const game = new GameModel(() => 0.5);
  game.startLevel(8);
  const beams = new RoadHeadlights();
  beams.update(game, 1);
  const left = beams.group.getObjectByName('road-headlight-left');
  assert.ok(left instanceof Mesh);
  const positions = left.geometry.getAttribute('position');
  const normal = positions.getZ(positions.count - 2);
  const zone = splitSchedule(8)[0]!;
  game.distance = zone.at + CONFIG.playerZ;
  beams.update(game, 1);
  const tunnel = positions.getZ(positions.count - 2);
  assert.ok(tunnel < normal - 30);
});

test('headlights follow split branch offsets and stay above each road surface', () => {
  for (const level of [3, 6]) {
    const game = new GameModel(() => 0.5);
    game.startLevel(level);
    const zone = splitSchedule(level)[0]!;
    const road = new Road();
    const beams = new RoadHeadlights();
    for (const delta of [
      -110,
      -75,
      -20,
      0,
      zone.length,
      zone.length + 75,
      zone.length + 110,
    ]) {
      const world = zone.at + delta;
      game.distance = world + CONFIG.playerZ;
      road.update(game.distance, [], 1, [], 0, [], level);
      beams.update(game, 1);
      const current = splitProfile(world, level, game.splitBranch);
      const length = game.roadFeature?.kind === 'tunnel' ? 80 : 38;
      const currentOffset = current.active
        ? splitRibbonGeometry(world, level, game.splitBranch, current.lanes * 4)
            .offset
        : 0;
      for (const side of [-1, 1]) {
        const mesh = beams.group.getObjectByName(
          `road-headlight-${side < 0 ? 'left' : 'right'}`,
        );
        assert.ok(mesh instanceof Mesh);
        const positions = mesh.geometry.getAttribute('position');
        for (let index = 0; index < positions.count / 2; index++) {
          const t = index / 48;
          const forward = 6 + t * length;
          const at = world + 1.5 + forward;
          const track = splitProfile(at, level, game.splitBranch);
          const offset = track.active
            ? splitRibbonGeometry(at, level, game.splitBranch, track.lanes * 4)
                .offset
            : 0;
          const expected = offset - currentOffset + side * (1.5 + t * 2.8);
          assert.ok(
            Math.abs(
              (positions.getX(index * 2) + positions.getX(index * 2 + 1)) / 2 -
                expected,
            ) < 0.001,
          );
          const surface = track.active ? track.height + 0.04 : 0;
          assert.ok(
            positions.getY(index * 2) > surface,
            `level ${level}, delta ${delta}, sample ${index}, height ${positions.getY(index * 2)}, surface ${surface}`,
          );
        }
      }
    }
  }
});

test('headlights stay straight ahead across corners and steering changes', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.level = 20;
  let world = 0;
  for (let candidate = 0; candidate < RACE_DISTANCE; candidate += 8)
    if (
      Math.abs(roadCurvature(candidate, 20)) >
      Math.abs(roadCurvature(world, 20))
    )
      world = candidate;
  assert.ok(Math.abs(roadCurvature(world, 20)) > 0.05);
  game.distance = world + CONFIG.playerZ;
  game.playerX = 2.5;
  game.steeringVelocity = 11;
  const beams = new RoadHeadlights();
  beams.update(game, 1);
  for (const [name, side] of [
    ['left', -1],
    ['right', 1],
  ] as const) {
    const mesh = beams.group.getObjectByName(`road-headlight-${name}`);
    assert.ok(mesh instanceof Mesh);
    const positions = mesh.geometry.getAttribute('position');
    for (let index = 0; index < positions.count; index += 2) {
      const t = index / 2 / 48;
      assert.ok(
        Math.abs(
          (positions.getX(index) + positions.getX(index + 1)) / 2 -
            side * (1.5 + t * 2.8),
        ) < 0.001,
      );
      assert.ok(
        Math.abs(positions.getX(index + 1) - positions.getX(index)) >= 2.79,
      );
      if (side === -1) assert.ok(positions.getX(index + 1) < 0);
      else assert.ok(positions.getX(index) > 0);
      assert.equal(positions.getZ(index), positions.getZ(index + 1));
      if (index > 0)
        assert.ok(positions.getZ(index) < positions.getZ(index - 2));
    }
    assert.ok(
      Math.abs(
        positions.getX(positions.count - 1) -
          positions.getX(positions.count - 2),
      ) >= 7.39,
    );
    assert.equal(
      headlightPoint(game, 0, side).x,
      headlightPoint(game, 22, side).x,
    );
    assert.equal(
      headlightPoint(game, 22, side).z,
      headlightPoint(game, 0, side).z - 22,
    );
  }
  assert.equal(
    beams.group.position.x,
    roadCenter(world, game.levelConfig.bend, game.level) +
      game.playerX +
      game.playerOffset,
  );
  const before = headlightPoint(game, 22, 1);
  game.steeringVelocity = -11;
  beams.update(game, 1);
  assert.deepEqual(headlightPoint(game, 22, 1), before);
  const car = createCar();
  car.group.rotation.y = 0.6;
  alignCarHeadlights(car);
  assert.ok(Math.abs(car.headlights.rotation.y + car.group.rotation.y) < 0.001);
  assert.ok(
    Math.abs(car.headlightHalos.rotation.y + car.group.rotation.y) < 0.001,
  );
});

test('enemy headlight sprays and halos stay straight ahead across road corners', () => {
  for (const heading of [-0.8, 0, 0.8]) {
    const car = createCar(1);
    car.group.rotation.y = heading;
    setCarLighting(car, 0.8);
    alignCarHeadlights(car);
    car.group.updateMatrixWorld(true);
    for (const group of [car.headlights, car.headlightHalos]) {
      const direction = group.getWorldDirection(new Vector3()).negate();
      assert.ok(Math.abs(direction.x) < 0.001);
      assert.ok(Math.abs(direction.y) < 0.001);
      assert.ok(Math.abs(direction.z + 1) < 0.001);
    }
    assert.equal(car.headlightHalos.children.length, 2);
    assert.equal(car.headlights.children.length, 2);
  }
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
  cruise(game, 7);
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
  cruise(game, 0.5);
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
  assert.equal(game.speedMultiplier, 8);
  game.step(1 / 60, { ...emptyControls(), shoot: true });
  assert.equal(game.bullets.filter((bullet) => bullet.active).length, 8);
});

test('shield blocks collision damage for exactly five seconds', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = 1000;
  game.pickupNext = Infinity;
  game.turboNext = Infinity;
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
  for (let i = 0; i < 300; i++) {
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

test('shield duration uses wall time when simulation frames are capped', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.turboNext = Infinity;
  game.shield = CONFIG.shieldDuration;
  game.step(0.05, emptyControls(), 4);
  assert.equal(game.shield, 1);
  game.step(0.05, emptyControls(), 1);
  assert.equal(game.shield, 0);
});

test('health pickups repair 50 damage points and never go below zero', () => {
  for (const [damage, expected] of [
    [80, 30],
    [50, 0],
    [20, 0],
    [0, 0],
  ]) {
    const game = new GameModel(() => 0.5);
    game.start();
    game.enemyTimer = Infinity;
    game.pickupNext = Infinity;
    game.turboNext = Infinity;
    game.damage = damage!;
    const pickup = game.pickups[0]!;
    pickup.active = true;
    pickup.kind = 'health';
    pickup.x = 0;
    pickup.z = CONFIG.playerZ;
    game.step(0.01, emptyControls());
    assert.equal(game.damage, expected);
    assert.equal(game.lastPickup?.kind, 'health');
    assert.equal(game.bonusScore, CONFIG.pickupScore);
    assert.ok(game.events.includes('pickup'));
  }
});

test('health pickups increase from one to three and avoid other pickups and hazards', () => {
  for (const level of LEVELS) {
    const expected = level.id <= 5 ? 1 : level.id <= 12 ? 2 : 3;
    assert.equal(healthPickupCount(level.id), expected);
    for (const random of [() => 0, () => 0.5, () => 0.99]) {
      const schedule = pickupSchedule(level, random);
      const health = schedule.filter((item) => item.kind === 'health');
      assert.equal(health.length, expected, `level ${level.id}`);
      for (const item of health) {
        assert.ok(
          schedule.every(
            (other) => other === item || Math.abs(other.time - item.time) >= 2,
          ),
        );
        assert.ok(
          level.jumps.every((jump) => Math.abs(jump.time - item.time) >= 4),
        );
        assert.ok(
          junctionSchedule(level.id).every(
            (junction) => Math.abs(junction.at / RACE_PACE - item.time) >= 4,
          ),
        );
      }
    }
  }
});

test('enemy pressure peaks and shield pickups lead each wave on every level', () => {
  for (const level of LEVELS) {
    const windows = enemyPressureSchedule(level.id);
    const shields = pickupSchedule(level).filter(
      (item) => item.kind === 'shield',
    );
    assert.equal(windows.length, level.id >= 6 ? 3 : 2);
    assert.equal(shields.length, windows.length);
    assert.equal(enemyPressureAt(level.id, 0), 0);
    for (const [index, window] of windows.entries()) {
      assert.equal(enemyPressureAt(level.id, window.peak), 1);
      assert.ok(enemyPressureAt(level.id, window.start) < 0.01);
      assert.ok(enemyPressureAt(level.id, window.end) < 0.01);
      assert.ok(
        enemyPressureAt(
          level.id,
          shields[index]!.time + CONFIG.pickupSpawnLead / RACE_PACE,
        ) > 0,
      );
      assert.ok(
        shields[index]!.time + CONFIG.pickupSpawnLead / RACE_PACE < window.peak,
      );
    }
    for (const random of [() => 0, () => 0.99]) {
      const schedule = pickupSchedule(level, random);
      for (const [index, shield] of schedule
        .filter((item) => item.kind === 'shield')
        .entries()) {
        assert.ok(
          schedule.every(
            (item) =>
              item === shield || Math.abs(item.time - shield.time) >= 1.5,
          ),
        );
        assert.ok(
          shield.time +
            CONFIG.pickupSpawnLead / RACE_PACE +
            CONFIG.shieldDuration >
            windows[index]!.peak,
        );
      }
    }
  }
});

test('enemy pressure increases spawning and enemy fire during shield windows', () => {
  for (const [elapsed, pressure] of [
    [0, 0],
    [enemyPressureSchedule(1)[0]!.peak, 1],
  ]) {
    const game = new GameModel(() => 0.5);
    game.start();
    game.elapsed = elapsed!;
    game.distance = elapsed! * RACE_PACE + CONFIG.playerZ;
    game.pickupNext = Infinity;
    game.turboNext = Infinity;
    game.enemyTimer = 0;
    game.step(0.01, emptyControls());
    assert.ok(Math.abs(game.enemyPressure - pressure!) < 0.002);
    assert.ok(
      Math.abs(
        game.enemyTimer -
          CONFIG.enemySpawn /
            game.levelConfig.enemyFactor /
            (1 + game.enemyPressure * 0.65),
      ) < 0.001,
    );
    const enemy = game.enemies.find((item) => item.active)!;
    assert.ok(
      Math.abs(enemy.fireTimer - (1.5 / (1 + pressure! * 0.75) - 0.01)) < 0.001,
    );
    enemy.z = CONFIG.playerZ - 10;
    enemy.timer = Infinity;
    enemy.fireTimer = 0;
    game.step(0.01, emptyControls());
    assert.equal(game.events.includes('enemy-shoot'), true);
    assert.ok(
      Math.abs(
        enemy.fireTimer -
          (CONFIG.enemyFireCooldown / game.levelConfig.enemyFactor + 0.4) /
            (1 + game.enemyPressure * 0.75),
      ) < 0.001,
    );
  }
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

test('the 180-second target takes longer at 1x, shows a physical line and awards distance points', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = 1000;
  game.pickupNext = Infinity;
  game.turboNext = Infinity;
  for (let i = 0; i < (CONFIG.duration / CONFIG.raceSpeedScale - 2) * 60; i++) {
    game.playerX = 0;
    game.speed = CONFIG.baseSpeed + CONFIG.deceleration / 60;
    game.step(1 / 60, emptyControls());
  }
  assert.equal(game.status, 'playing');
  assert.ok(game.finishZ < 0);
  game.playerX = 0;
  cruise(game, 2.1);
  assert.equal(game.status, 'complete');
  assert.ok(Math.abs(game.finishZ - CONFIG.playerZ) < 0.01);
  assert.ok(game.score >= 2900);
  assert.ok(game.events.includes('complete'));
  const distance = game.distance;
  advance(game, 2);
  assert.equal(game.distance, distance);
});

test('finish banners say finish and congratulate only the final level', () => {
  assert.equal(finishBannerText(1), 'FINISH!');
  assert.equal(finishBannerText(LEVELS.length - 1), 'FINISH!');
  assert.equal(finishBannerText(LEVELS.length), 'CONGRATULATIONS');
  assert.match(finishBannerSvg('FINISH!'), /FINISH!/);
  assert.match(finishBannerSvg('CONGRATULATIONS'), /CONGRATULATIONS/);
});

test('every track begins with a straight opening before its first corner', () => {
  for (const level of LEVELS) {
    for (const world of [0, 40, 80, 120])
      assert.ok(
        Math.abs(roadCurvature(world, level.id)) < 0.005,
        `level ${level.id} at ${world}`,
      );
  }
});

test('fixed level maps retain their 180-second target and finish faster with acceleration', () => {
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
  assert.ok(accelerated.distance >= RACE_DISTANCE - 0.001);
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
  for (let i = 0; i < 120; i++)
    first.step(1 / 60, { ...emptyControls(), accelerate: true });
  for (let i = 0; i < 60; i++)
    second.step(1 / 30, { ...emptyControls(), accelerate: true });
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
      CONFIG.baseSpeed * 0.05 * CONFIG.distanceScore * RACE_WORLD_PACE * 1.8,
  );
});

test('off-road steering loses grip and a full crash respawns at the same distance with reduced gears', () => {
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
  assert.equal(game.speedMultiplier, 1);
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
  assert.equal(easy.length, 7);
  assert.equal(hard.length, 13);
  assert.equal(hard.filter((item) => item.kind === 'speed').length, 8);
  assert.equal(
    LEVELS.flatMap((level) => pickupSchedule(level)).filter(
      (item) => item.kind === 'fire',
    ).length,
    LEVELS.length + LEVELS.filter((level) => level.id % 3 === 1).length,
  );
  assert.ok(
    hard.filter((item) => item.kind === 'speed' && item.time < 110).length >= 6,
  );
  assert.equal(junctionAt(JUNCTIONS[0]!.at)?.side, -1);
  assert.ok(
    playerBoundary(JUNCTIONS[0]!.at, -1) > playerBoundary(JUNCTIONS[0]!.at, 1),
  );
});

test('boost timing and turbo positions vary without dropping required upgrades', () => {
  const turboPositions = new Set<number>();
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
    assert.equal(first.length, 1);
    assert.equal(second.length, 1);
    turboPositions.add(first[0]!.at);
    turboPositions.add(second[0]!.at);
    for (const turbo of [...first, ...second]) {
      assert.ok(turbo.at >= CONFIG.pickupSpawnLead);
      assert.ok(
        turbo.at +
          CONFIG.baseSpeed *
            CONFIG.turboMultiplier *
            RACE_WORLD_PACE *
            CONFIG.turboDuration +
          CONFIG.turboMargin <=
          turbo.end,
      );
    }
  }
  assert.ok(turboPositions.size > 1);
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
  game.distance = JUNCTIONS[0]!.at + CONFIG.playerZ - 1;
  game.playerX = -8;
  game.step(0.02, emptyControls());
  assert.equal(game.environment, 'real');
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

test('destination previews start immediately behind junction and feature signs', () => {
  const junction = junctionSchedule(1)[0]!;
  assert.deepEqual(worldSwitchBoundary(1, junction.at - 100, 'real', -8), {
    at: junction.at,
    target: 'sci-fi',
  });
  assert.equal(worldSwitchBoundary(1, junction.at - 100, 'real', 0), undefined);
  assert.equal(worldSwitchBoundary(1, junction.at, 'real', -8), undefined);
  const zone = splitSchedule(8)[1]!;
  const entry = zone.at - SPLIT_TRANSITION;
  assert.deepEqual(worldSwitchBoundary(8, entry - 100, 'real', 0), {
    at: entry,
    target: 'sci-fi',
  });
  assert.equal(worldSwitchBoundary(8, entry, 'sci-fi', 0), undefined);
  const exit = zone.at + zone.length + SPLIT_TRANSITION;
  assert.deepEqual(worldSwitchBoundary(8, exit - 100, 'sci-fi', 0, 'real'), {
    at: exit,
    target: 'real',
  });
});

test('world clipping divides foreground and destination without clipping the sign', () => {
  const at = 1300;
  const reference = at - 80;
  const { foreground, destination } = worldBoundaryPlanes(at, reference, 1, 1);
  const sign = roadPoint(at, reference, 1, 1);
  const ahead = roadPoint(at + 5, reference, 1, 1);
  const behind = roadPoint(at - 5, reference, 1, 1);
  assert.ok(
    Math.abs(foreground.distanceToPoint(new Vector3(sign.x, 0, sign.z))) <
      0.001,
  );
  assert.ok(foreground.distanceToPoint(new Vector3(behind.x, 0, behind.z)) > 0);
  assert.ok(destination.distanceToPoint(new Vector3(ahead.x, 0, ahead.z)) > 0);
  const group = new Group();
  const road = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
  const signGroup = new Group();
  signGroup.name = 'feature-sign-2-entry';
  const label = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
  signGroup.add(label);
  group.add(road, signGroup);
  clipWorld(group, foreground, true);
  assert.equal(road.material.clippingPlanes?.[0], foreground);
  assert.equal(label.material.clippingPlanes, null);
  clipWorld(group, undefined, true);
  assert.equal(road.material.clippingPlanes, null);
});

test('every scheduled junction honors its branch and main world on every level', () => {
  for (const level of LEVELS) {
    for (const junction of junctionSchedule(level.id)) {
      const feature = scheduledFeature(junction.at, level.id);
      if (feature?.environment === 'sci-fi')
        assert.ok(
          junction.at < feature.zone.at - SPLIT_TRANSITION ||
            junction.at >
              feature.zone.at + feature.zone.length + SPLIT_TRANSITION,
          `level ${level.id} junction ${junction.id} overlaps flyover`,
        );
      for (const route of ['branch', 'main'] as const) {
        const game = new GameModel(() => 0.5);
        game.startLevel(level.id);
        game.enemyTimer = Infinity;
        game.pickupNext = Infinity;
        game.turboNext = Infinity;
        game.steerAssist = 'off';
        const target = route === 'branch' ? junction.branch : junction.main;
        const entryFeature =
          feature &&
          junction.at < feature.zone.at - SPLIT_TRANSITION &&
          target !== feature.environment;
        game.environment = entryFeature
          ? target
          : target === 'real'
            ? 'sci-fi'
            : 'real';
        game.distance = junction.at + CONFIG.playerZ - 0.1;
        game.playerX =
          route === 'branch'
            ? junction.side * (roadWidth(junction.at) / 2 - 0.2)
            : 0;
        assert.equal(junctionRoute(junction, game.playerX), route);
        game.step(0.05, emptyControls());
        assert.equal(
          game.environment,
          target,
          `level ${level.id} junction ${junction.id} ${route}`,
        );
        game.step(0.05, emptyControls());
        assert.equal(
          game.environment,
          target,
          `level ${level.id} junction ${junction.id} ${route} persisted`,
        );
      }
    }
  }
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

test('Vector One has a distinct low wedge, wide wheels and integrated sci-fi lights', () => {
  const player = createCar(0, 0x176a78, 'vector');
  const enemy = createCar(1);
  assert.equal(player.group.name, 'vector-one');
  assert.equal(enemy.group.name, '');
  assert.ok(player.group.getObjectByName('vector-front-light-left'));
  assert.ok(player.group.getObjectByName('vector-rear-light'));
  assert.ok(player.group.getObjectByName('vector-wheel-arch-left-front'));
  assert.ok(!enemy.group.getObjectByName('vector-front-light-left'));
  assert.equal(player.wheels.children.length, 4);
  assert.ok(player.wheels.children[0]!.position.x < 0);
  assert.equal(enemy.wheels.children[0]!.position.x, 0);
  assert.equal(player.hover.children.length, 8);
  assert.equal(player.vectorLights?.emissiveIntensity, 0.45);
  setCarEnvironment(player, 'sci-fi');
  assert.equal(player.wheels.visible, false);
  assert.equal(player.hover.visible, true);
  assert.equal(player.vectorArches?.visible, false);
  assert.equal(player.vectorLights?.emissiveIntensity, 1.3);
  setCarEnvironment(player, 'real');
  assert.equal(player.wheels.visible, true);
  assert.equal(player.hover.visible, false);
  assert.equal(player.vectorArches?.visible, true);
  assert.equal(player.vectorLights?.emissiveIntensity, 0.45);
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

test('player movement is bounded and projectiles follow the road at their current position', () => {
  const game = new GameModel(() => 0.5);
  game.startLevel(2);
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.turboNext = Infinity;
  game.step(0.05, { ...emptyControls(), accelerate: true });
  assert.ok(game.playerDepth < 0);
  game.playerDepth = 0;
  game.step(0.05, { ...emptyControls(), brake: true });
  assert.ok(game.playerDepth > 0);
  game.playerDepth = CONFIG.playerDepthMax;
  game.step(0.05, { ...emptyControls(), brake: true });
  assert.ok(game.playerDepth <= CONFIG.playerDepthMax);
  assert.ok(game.playerDepth > 1.5);
  game.playerDepth = CONFIG.playerDepthMin;
  game.step(0.05, { ...emptyControls(), accelerate: true });
  assert.ok(game.playerDepth >= CONFIG.playerDepthMin);
  assert.ok(game.playerDepth < 0);
  game.playerDepth = 0;
  game.distance = 600;
  const shot = game.enemyBullets[0]!;
  shot.active = true;
  shot.kind = 'bullet';
  shot.x = 2;
  shot.z = -20;
  shot.vz = 0;
  const expected = roadPoint(
    game.distance - shot.z,
    game.distance - CONFIG.playerZ,
    game.levelConfig.bend,
    2,
    shot.x,
  );
  assert.equal(game.enemyShotPosition(shot).x, expected.x);
  assert.equal(game.enemyShotPosition(shot).z, expected.z);
  game.distance = 640;
  const moved = roadPoint(
    game.distance - shot.z,
    game.distance - CONFIG.playerZ,
    game.levelConfig.bend,
    2,
    shot.x,
  );
  assert.equal(game.enemyShotPosition(shot).x, moved.x);
  assert.notEqual(game.enemyShotPosition(shot).x, expected.x);
});

test('player fire removes enemy bullets, missiles and mines without awarding points', () => {
  for (const kind of ['bullet', 'missile', 'mine'] as const) {
    const game = new GameModel(() => 0.5);
    game.start();
    game.enemyTimer = Infinity;
    game.pickupNext = Infinity;
    const shot = game.enemyBullets[0]!;
    Object.assign(shot, { active: true, kind, x: 0, z: 0, vx: 0, vz: 0 });
    const player = game.bullets[0]!;
    Object.assign(player, { active: true, x: 0, z: 0, vx: 0 });
    const score = game.score;
    game.step(0.01, emptyControls());
    assert.equal(shot.active, false, kind);
    assert.equal(player.active, false, kind);
    assert.equal(game.enemyKills, 0);
    assert.equal(game.bonusScore, 0);
    assert.equal(game.score, score);
    assert.equal(game.damage, 0);
    assert.ok(
      game.bursts.some(
        (burst) => burst.kind === (kind === 'mine' ? 'explosion' : 'collision'),
      ),
    );
  }
});

test('player fire intercepts fast enemy shots before they can damage the car', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  const shot = game.enemyBullets[0]!;
  Object.assign(shot, {
    active: true,
    kind: 'bullet',
    x: 0,
    z: 4,
    vx: 0,
    vz: 100,
  });
  const player = game.bullets[0]!;
  Object.assign(player, { active: true, x: 0, z: 8, vx: 0 });
  game.step(0.05, emptyControls());
  assert.equal(shot.active, false);
  assert.equal(player.active, false);
  assert.equal(game.damage, 0);
  assert.equal(game.bonusScore, 0);
});

test('player fire does not remove enemy fire on another elevated branch or in another lane', () => {
  const game = new GameModel(() => 0.5);
  game.startLevel(6);
  const zone = splitSchedule(6)[0]!;
  game.distance = zone.at + zone.length / 2 + CONFIG.playerZ;
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  const shot = game.enemyBullets[0]!;
  Object.assign(shot, {
    active: true,
    kind: 'bullet',
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    branch: -1,
  });
  const player = game.bullets[0]!;
  Object.assign(player, { active: true, x: 0, z: 0, vx: 0 });
  game.step(0.01, emptyControls());
  assert.equal(shot.active, true);
  assert.equal(player.active, true);
  shot.branch = 1;
  shot.x = 4;
  player.x = 0;
  player.z = 0;
  game.step(0.01, emptyControls());
  assert.equal(shot.active, true);
  assert.equal(player.active, true);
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

test('rear enemy fire still approaches at high player speed and front fire stays visible', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.turboNext = Infinity;
  game.speed = CONFIG.maxSpeed;
  game.speedMultiplier = 5;
  const rear = game.enemies[0]!;
  rear.active = true;
  rear.variant = 0;
  rear.fromBehind = true;
  rear.x = 0;
  rear.z = 20;
  rear.speed = 35;
  rear.fireTimer = 0;
  game.step(0.01, emptyControls());
  const rearShot = game.enemyBullets.find((shot) => shot.active)!;
  assert.ok(rearShot.vz < 0);
  assert.ok(
    Math.abs(rearShot.vz) + 0.00001 >=
      CONFIG.enemyProjectileSpeed *
        RACE_WORLD_PACE *
        (1 - CONFIG.enemyProjectileRelativeCap),
  );
  const front = game.enemies[1]!;
  front.active = true;
  front.variant = 0;
  front.fromBehind = false;
  front.x = 0;
  front.z = -20;
  front.speed = 24;
  front.fireTimer = 0;
  game.step(0.01, emptyControls());
  const frontShot = game.enemyBullets.find(
    (shot) => shot.active && shot !== rearShot,
  )!;
  assert.ok(frontShot.vz > 0);
  assert.ok(
    frontShot.vz <=
      CONFIG.enemyProjectileSpeed *
        RACE_WORLD_PACE *
        (1 + CONFIG.enemyProjectileRelativeCap),
  );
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
  missile.vz = CONFIG.enemyMissileSpeed * RACE_WORLD_PACE;
  game.playerX = 5;
  game.step(0.05, emptyControls());
  assert.ok(missile.vx > 0);
  assert.ok(missile.vx <= CONFIG.enemyMissileTurnRate * 0.05);
  assert.ok(missile.vz < CONFIG.enemyProjectileSpeed * RACE_WORLD_PACE);
  game.playerX = -4;
  game.step(0.05, emptyControls());
  assert.ok(missile.vx < CONFIG.enemyMissileTurnRate * 0.05);
});

test('enemy projectiles are small 3D objects that point along their travel and retain mine artwork', () => {
  assert.equal(enemyProjectileHeading(0, 8), 0);
  assert.equal(enemyProjectileHeading(0, -8), Math.PI);
  assert.equal(enemyProjectileHeading(8, 0), Math.PI / 2);
  assert.equal(enemyProjectileHeading(-8, 0), -Math.PI / 2);
  assert.equal(enemyProjectileHeading(8, 8), Math.PI / 4);
  assert.equal(enemyProjectileHeading(-8, -8), (-3 * Math.PI) / 4);
  const game = new GameModel(() => 0.5);
  game.start();
  const bullet = game.enemyBullets[0]!;
  bullet.active = true;
  bullet.kind = 'bullet';
  bullet.z = -10;
  bullet.vz = 8;
  const visual = new VisualEffects();
  visual.update(game, 0);
  const projectile = visual.group.getObjectByName('enemy-projectile-1')!;
  assert.equal(projectile.visible, true);
  assert.equal(
    projectile.getObjectByName('enemy-projectile-bullet')?.visible,
    true,
  );
  assert.equal(
    projectile.getObjectByName('enemy-projectile-missile')?.visible,
    false,
  );
  assert.equal(
    projectile.getObjectByName('enemy-projectile-trail')?.visible,
    true,
  );
  bullet.kind = 'missile';
  bullet.vx = 4;
  visual.update(game, 0, 2);
  assert.equal(
    projectile.getObjectByName('enemy-projectile-bullet')?.visible,
    false,
  );
  assert.equal(
    projectile.getObjectByName('enemy-projectile-missile')?.visible,
    true,
  );
  assert.equal(
    projectile.getObjectByName('enemy-projectile-fins')?.visible,
    true,
  );
  assert.equal(
    projectile.getObjectByName('enemy-projectile-flame')?.visible,
    true,
  );
  assert.ok(projectile.rotation.y > 0);
  assert.equal(projectile.scale.x, enemyFireArtworkScale('missile') * 0.8);
  bullet.kind = 'mine';
  visual.update(game, 0, 2);
  assert.equal(projectile.visible, false);
  assert.equal(
    visual.group.getObjectByName('enemy-mine-artwork-1')?.visible,
    true,
  );
  assert.equal(
    visual.group.getObjectByName('enemy-glow-1')?.scale.x,
    enemyFireGlowScale('mine'),
  );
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
    CONFIG.enemyMissileLifetime * CONFIG.enemyMissileSpeed * RACE_WORLD_PACE >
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

test('speed pickups advance through six gears from 1 to 8', () => {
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
    assert.equal(
      game.speedMultiplier,
      SPEED_GEARS[Math.min(SPEED_GEARS.length - 1, i)],
    );
  }
});

test('acceleration never cruises or shifts without player input', () => {
  assert.equal(impactGearLoss(2), 1);
  assert.equal(impactGearLoss(4), 2);
  assert.equal(impactGearLoss(8), 3);
  assert.ok(impactGearLoss(20) > impactGearLoss(8));
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.turboNext = Infinity;
  for (let index = 0; index < 120; index++) game.step(0.05, emptyControls());
  assert.equal(game.speed, 0);
  assert.equal(game.speedMultiplier, 1);
  for (let index = 0; index < 120; index++)
    game.step(0.05, { ...emptyControls(), accelerate: true });
  assert.equal(game.speedMultiplier, 8);
  game.step(0.05, { ...emptyControls(), brake: true });
  assert.equal(game.speedMultiplier, 8);
  for (let index = 0; index < 13; index++)
    game.step(0.05, { ...emptyControls(), brake: true });
  assert.equal(game.speedMultiplier, 6);
  for (let index = 0; index < 80; index++) game.step(0.05, emptyControls());
  assert.equal(game.speed, 0);
});

test('speed and fire meters start empty and fill at their upgrade steps', () => {
  assert.equal(speedProgress(1), 0);
  assert.deepEqual(speedometer(0), { speed: 0, angle: -120 });
  assert.deepEqual(speedometer(8), { speed: 8, angle: 0 });
  assert.deepEqual(speedometer(16), { speed: 16, angle: 120 });
  assert.deepEqual(speedometer(2), { speed: 2, angle: -90 });
  assert.equal(speedProgress(1.5), 0);
  assert.equal(speedProgress(3), 40);
  assert.equal(speedProgress(8), 100);
  assert.equal(fireProgress(1), 0);
  assert.equal(fireProgress(2), 100 / 3);
  assert.equal(fireProgress(4), 200 / 3);
  assert.equal(fireProgress(8), 100);
  assert.equal(dialAngle(0), -120);
  assert.equal(dialAngle(50), 0);
  assert.equal(dialAngle(100), 120);
  assert.equal(dialAngle(-10), -120);
  assert.equal(dialAngle(120), 120);
});

test('power meters show gradual pickup decay without changing multipliers', () => {
  assert.equal(speedProgress(1.5, 1), 20);
  assert.equal(speedProgress(1.5, 0.5), 10);
  assert.equal(speedProgress(1.5, 0), 0);
  assert.equal(speedProgress(8, 1), 100);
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

test('the touch fire icon mirrors the current projectile spread and lock state', () => {
  assert.deepEqual(fireOffsets(1), [0]);
  assert.deepEqual(fireOffsets(2), [-0.5, 0.5]);
  assert.deepEqual(fireOffsets(4), [-1.2, -0.4, 0.4, 1.2]);
  assert.deepEqual(
    fireOffsets(8),
    [-1.8, -1.25, -0.7, -0.2, 0.2, 0.7, 1.25, 1.8],
  );
  assert.deepEqual(fireButtonState(1), {
    count: 1,
    offsets: [0],
    label: 'Fire, ×1 firepower',
    locked: false,
  });
  assert.equal(fireButtonState(4).count, 4);
  assert.equal(fireButtonState(4, true).locked, false);
  assert.equal(fireButtonState(8, true).label, 'Fire, ×8 firepower, locked');
  assert.equal(fireButtonState(8, true).locked, true);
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
  assert.equal(
    readControlMode(undefined, preferredControlMode('mobile')),
    'touch',
  );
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

test('campaign has twenty 180-second levels with progressive hazards', () => {
  assert.equal(LEVELS.length, 20);
  assert.equal(CONFIG.duration, 360);
  assert.equal(LEVELS[0]!.jumps.length, 0);
  assert.equal(LEVELS[1]!.jumps[0]!.required, 1);
  assert.equal(LEVELS[2]!.jumps[0]!.required, 2);
  assert.equal(LEVELS[3]!.jumps[0]!.required, 4);
  assert.ok(LEVELS[3]!.gravel.length > 0);
  assert.ok(LEVELS[4]!.jumps[0]!.length > LEVELS[3]!.jumps[0]!.length);
  assert.ok(LEVELS[5]!.snow.length > 0);
  assert.ok(LEVELS[9]!.enemyFactor > LEVELS[5]!.enemyFactor);
  for (let index = 1; index < LEVELS.length; index++) {
    assert.ok(LEVELS[index]!.bend > LEVELS[index - 1]!.bend);
    assert.ok(LEVELS[index]!.enemyFactor > LEVELS[index - 1]!.enemyFactor);
  }
});

test('all twenty tracks and themes have distinct previews and late tracks are sharper', () => {
  assert.equal(LEVEL_THEMES.length, 20);
  assert.equal(new Set(LEVELS.map((level) => trackPath(level.id))).size, 20);
  assert.equal(new Set(LEVELS.map((level) => trackScene(level.id))).size, 20);
  const maximum = (level: number) => {
    let result = 0;
    for (let world = 0; world < RACE_DISTANCE; world += 8)
      result = Math.max(result, Math.abs(roadCurvature(world, level)));
    return result;
  };
  assert.ok(maximum(1) < maximum(10));
  assert.ok(maximum(10) < maximum(20));
});

test('enemy traffic grows from gentle early levels to a larger late-game pool', () => {
  assert.equal(enemyLimit(1), 4);
  assert.equal(enemyLimit(10), 13);
  assert.equal(enemyLimit(20), CONFIG.enemyPool);
  for (const level of [1, 10, 20]) {
    const game = new GameModel(() => 0.5);
    game.startLevel(level);
    game.pickupNext = Infinity;
    game.turboNext = Infinity;
    for (let index = 0; index < CONFIG.enemyPool + 2; index++) {
      game.enemyTimer = 0;
      game.step(0.01, emptyControls());
    }
    assert.equal(game.enemies.length, CONFIG.enemyPool);
    assert.equal(
      game.enemies.filter((enemy) => enemy.active).length,
      enemyLimit(level),
    );
  }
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

test('levels played counts attempts in a run independently from the selected level', () => {
  const game = new GameModel(() => 0.5);
  assert.equal(game.levelsPlayed, 0);
  game.startLevel(8);
  assert.equal(game.level, 8);
  assert.equal(game.levelsPlayed, 1);
  assert.equal(game.nextLevelConfig?.id, 9);
  game.status = 'complete';
  game.nextLevel();
  assert.equal(game.level, 9);
  assert.equal(game.levelsPlayed, 2);
  assert.equal(game.nextLevelConfig?.id, 10);
  game.status = 'over';
  game.retryLevel();
  assert.equal(game.levelsPlayed, 2);
  game.status = 'complete';
  game.nextLevel();
  assert.equal(game.levelsPlayed, 3);
  assert.equal(game.nextLevelConfig?.id, 11);
  game.startLevel(20);
  assert.equal(game.levelsPlayed, 1);
  assert.equal(game.nextLevelConfig, undefined);
  game.status = 'complete';
  game.nextLevel();
  assert.equal(game.level, 20);
  game.startLevel(4);
  assert.equal(game.levelsPlayed, 1);
  game.exit();
  assert.equal(game.levelsPlayed, 0);
});

test('time bonuses use actual active time and animate seconds down while points count up', () => {
  assert.equal(timeBonusSeconds(180, 150), 30);
  assert.equal(timeBonusSeconds(180, 210), -30);
  assert.equal(timeBonusSeconds(180, 180), 0);
  assert.equal(formatRaceClock(180), '3:00');
  assert.equal(formatRaceClock(-5), '-0:05');
  assert.equal(formatScore(-10), '-000010');
  assert.deepEqual(timeBonusAnimation(10, 0), {
    remaining: 10,
    points: 0,
    complete: false,
  });
  assert.ok(timeBonusAnimation(10, 0.6).remaining < 10);
  assert.ok(timeBonusAnimation(10, 0.6).points > 0);
  assert.deepEqual(timeBonusAnimation(10, 2), {
    remaining: 0,
    points: 100,
    complete: true,
  });
  assert.deepEqual(timeBonusAnimation(-10, 2), {
    remaining: 0,
    points: -100,
    complete: true,
  });
  const game = new GameModel(() => 0.5);
  game.start();
  game.elapsed = CONFIG.duration - 0.01;
  game.realElapsed = CONFIG.duration - 30;
  game.bonusScore = 50;
  game.step(0.05, emptyControls(), 0.05);
  assert.equal(game.status, 'complete');
  assert.equal(game.timeBonusSeconds, 30);
  assert.equal(game.timeBonusPoints, 300);
  assert.equal(game.timeBonusDisplay.points, 0);
  assert.equal(game.score, game.levelBaseScore + 300);
  game.advanceTimeBonus(1);
  assert.ok(game.timeBonusDisplay.points > 0);
  assert.ok(game.timeBonusDisplay.remaining < 30);
  game.advanceTimeBonus(5);
  assert.equal(game.timeBonusDisplay.points, 300);
  assert.equal(game.displayedScore, game.score);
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
  setRaceTime(game, LEVELS[1]!.jumps[0]!.time - 3 * CONFIG.raceSpeedScale);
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
  road.update(RACE_DISTANCE * 0.12, [], 1, [], 0, [], 3);
  const dashes = road.group.children.filter(
    (child) => child.name === 'lane-divider',
  );
  assert.ok(dashes.length > 0);
  assert.ok(dashes.some((dash) => Math.abs(dash.rotation.y) > 0.01));
  assert.ok(Math.abs(roadHeading(100, 1, 3)) < 1);
});

test('the visible road follows the preview turns in both directions', () => {
  const reference = RACE_DISTANCE * 0.24;
  const corner = RACE_DISTANCE * 0.32;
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
      `strip ${i}: ${previous.position.x + a.getX(0) - current.position.x - b.getX(end)}`,
    );
    assert.ok(Math.abs(a.getZ(0) - b.getZ(end)) < 0.001);
  }
  for (const name of ['road-edge', 'road-verge']) {
    const items = road.group.children.filter(
      (child) => child.name === name && child.visible,
    );
    for (const side of [-1, 1]) for (let i = 1; i < items.filter(item=>item.userData.side===side).length; i++) {
      const matching=items.filter(item=>item.userData.side===side);
      const previous = matching[i - 1];
      const current = matching[i];
      if (!(previous instanceof Mesh) || !(current instanceof Mesh)) continue;
      const a = previous.geometry.getAttribute('position');
      const b = current.geometry.getAttribute('position');
      const end = a.count - 2;
      assert.ok(
        Math.abs(
          previous.position.x + a.getX(0) - current.position.x - b.getX(end),
        ) < 0.001,
        `${name} ${i}: ${previous.position.x + a.getX(0) - current.position.x - b.getX(end)}`,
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
  assert.equal(board.save('abc', 100, 1700000000000, 3, 1), true);
  assert.equal(board.entries[0]?.initials, 'ABC');
  assert.equal(board.entries[0]?.achievedAt, 1700000000000);
  assert.equal(board.entries[0]?.level, 3);
  assert.equal(board.entries[0]?.levelsPlayed, 1);
  const restored = new Leaderboard(cookies);
  restored.load();
  assert.equal(restored.entries[0]?.level, 3);
  assert.equal(restored.entries[0]?.levelsPlayed, 1);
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
  advance(game, 1, { ...emptyControls(), accelerate: true });
  assert.ok(
    Math.abs(game.distance - CONFIG.baseSpeed * RACE_WORLD_PACE) < 0.01,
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

test('mine enemies do not drop beneficial pickups and mine pickups damage instead', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.turboNext = Infinity;
  game.collisionCooldown = Infinity;
  const enemy = game.enemies[0]!;
  enemy.active = true;
  enemy.variant = 2;
  enemy.health = 1;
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
  assert.equal(enemy.active, false);
  assert.equal(
    game.pickups.some((pickup) => pickup.active && pickup.kind === 'ammo'),
    false,
  );
  const pickup = game.pickups[0]!;
  pickup.active = true;
  pickup.kind = 'ammo';
  pickup.ammoKind = 'mine';
  pickup.x = 0;
  pickup.z = CONFIG.playerZ;
  game.step(1 / 60, emptyControls());
  assert.equal(game.damage, CONFIG.enemyAmmoDamage.mine);
  assert.equal(game.fireMultiplier, 1);
  assert.equal(game.bonusScore, CONFIG.enemyScore);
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
    pixelRatio: 1.75,
    shadowSize: 2048,
    shadows: true,
    reflectionIntensity: 0.5,
  });
  assert.equal(renderQuality(1280, 1, false).pixelRatio, 1);
  const low = renderQuality(1920, 2, false, 'auto', true);
  assert.equal(low.pixelRatio, 1);
  assert.equal(low.shadows, false);
  assert.equal(renderQuality(1920, 2, false, 'low').pixelRatio, 0.75);
  assert.equal(renderQuality(1920, 2, false, 'low').shadows, false);
  assert.equal(lowGraphics('low'), true);
  assert.equal(lowGraphics('auto', true), true);
  assert.equal(lowGraphics('auto', false), false);
  assert.equal(
    renderQuality(1920, 2, false, 'auto', true, 0.6).pixelRatio,
    0.6,
  );
  assert.equal(renderQuality(1920, 2, false, 'high', true).pixelRatio, 1.75);
  assert.equal(renderQuality(1920, 2, false, 'ultra', true).pixelRatio, 2);
  assert.equal(readQuality('ultra'), 'ultra');
  assert.equal(readQuality('bogus'), 'auto');
  assert.equal(isLowPower({ fireTv: true }), true);
  assert.equal(isLowPower({ fireTv: false, cores: 8, memory: 8 }), false);
});

test('static car details are batched without hiding the body or wheel groups', () => {
  const car = createCar();
  assert.ok(
    car.group.children.some((child) => child.name === 'car-merged-parts'),
  );
  assert.ok(car.group.getObjectByName('car-body'));
  assert.ok(car.group.getObjectByName('car-cabin'));
  assert.ok(car.group.getObjectByName('car-contact-shadow'));
  assert.equal(car.wheels.children.length, 4);
  assert.ok(car.wheels.children[0]!.children.length < 10);
});

test('Ultra adds instanced trees and shrubs without affecting standard scenery', () => {
  const road = new Road();
  const trees = road.group.children.find(
    (child) =>
      child instanceof InstancedMesh && child.instanceMatrix.count === 216,
  );
  const grass = road.group.getObjectByName('roadside-grass');
  const shrubs = road.group.getObjectByName('roadside-ultra-shrubs');
  assert.ok(trees instanceof InstancedMesh);
  assert.ok(grass instanceof InstancedMesh && shrubs instanceof InstancedMesh);
  assert.equal(trees.count, 144);
  assert.equal(grass.count, 120);
  assert.equal(shrubs.visible, false);
  road.setDetail('ultra');
  assert.equal(trees.count, 216);
  assert.equal(grass.count, 180);
  assert.equal(shrubs.count, 64);
  assert.equal(shrubs.visible, true);
  road.setEnvironment('sci-fi');
  assert.equal(shrubs.visible, false);
  road.setEnvironment('real');
  assert.equal(shrubs.visible, true);
  road.setDetail('standard');
  assert.equal(trees.count, 144);
  assert.equal(grass.count, 120);
  assert.equal(shrubs.visible, false);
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
  assert.equal(LEVEL_THEMES.length, 20);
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
  assert.equal(splitSchedule(8)[0]?.lanes, 4);
  assert.equal(splitSchedule(10)[0]?.lanes, 4);
  const zone = splitSchedule(10)[2]!;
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

test('level selector summaries show only terrain and weather and retain locked status', () => {
  const summaries = [
    'snow • snowfall',
    'grass • mist',
    'grass • rain',
    'gravel • clear',
    'grass • wind',
    'snow • snowfall',
    'sand • sandstorm',
    'sand • night storm',
    'gravel • rain',
    'grass • heat',
    'grass • wind',
    'sand • sandstorm',
    'snow • snowfall',
    'sand • sandstorm',
    'grass • rain',
    'sand • night storm',
    'gravel • wind',
    'sand • sandstorm',
    'grass • rain',
    'grass • heat',
  ];
  assert.deepEqual(
    LEVELS.map((level) => trackSummary(level.id)),
    summaries,
  );
  assert.equal(trackSummary(8, true), 'sand • night storm • LOCKED');
  assert.equal(trackSummary(8, false), 'sand • night storm');
  assert.match(trackNote(8), /4-lane tunnel/);
});

test('all real tunnels are four lanes while ordinary splits and flyovers retain their widths', () => {
  for (const level of LEVELS) {
    for (const zone of splitSchedule(level.id)) {
      const tunnel = featureKind(level.id, zone.id, 'real') === 'tunnel';
      if (tunnel) {
        assert.equal(zone.lanes, 4, `level ${level.id} tunnel ${zone.id}`);
        assert.equal(splitProfile(zone.at, level.id, 1, 'real').lanes, 4);
        assert.equal(
          splitRibbonGeometry(zone.at, level.id, 1, zone.lanes * 4).width,
          16,
        );
      } else
        assert.equal(zone.lanes, level.id <= 4 ? 4 : level.id <= 6 ? 3 : 2);
    }
    if (
      splitSchedule(level.id).some(
        (zone) => featureKind(level.id, zone.id, 'real') === 'tunnel',
      )
    )
      assert.match(trackNote(level.id), /4-lane tunnel/);
  }
});

test('split warnings only cover real approaching splits, not feature tunnels or flyovers', () => {
  const game = new GameModel(() => 0.5);
  game.startLevel(3);
  const feature = splitSchedule(3)[0]!;
  game.distance = feature.at - SPLIT_TRANSITION - 100 + CONFIG.playerZ;
  assert.equal(!!game.upcomingSplit, false);
  assert.notEqual(getHazard(game)?.kind, 'split');
  const ordinary = splitSchedule(3)[1]!;
  game.distance = ordinary.at - SPLIT_TRANSITION - 50 + CONFIG.playerZ;
  assert.equal(game.upcomingSplit?.id, ordinary.id);
  assert.equal(getHazard(game)?.id, `split:3:${ordinary.id}`);
  game.distance = ordinary.at - SPLIT_TRANSITION + CONFIG.playerZ;
  assert.equal(game.upcomingSplit, undefined);
  game.startLevel(8);
  const tunnel = splitSchedule(8)[0]!;
  game.distance =
    tunnel.at + tunnel.length + SPLIT_TRANSITION + 1 + CONFIG.playerZ;
  assert.notEqual(getHazard(game)?.kind, 'tunnel');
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
  assert.equal((preview.match(/class="split-marker"/g) ?? []).length, 2);
  assert.match(preview, /feature-marker/);
  assert.match(trackScene(6), /surface-snow/);
  assert.match(trackScene(8), /surface-sand/);
  assert.match(trackScene(8), /course-water/);
  assert.match(trackSurface(6), /asphalt.*gravel.*snow/);
});

test('full level previews frame the whole track tightly with representative scenery', () => {
  const thumbnail = trackScene(8, 'thumbnail');
  const full = trackScene(8, 'full');
  assert.match(thumbnail, /data-detail="thumbnail"/);
  assert.match(thumbnail, /preserveAspectRatio="xMidYMid slice"/);
  assert.match(full, /data-detail="full"/);
  assert.match(full, /preserveAspectRatio="xMidYMid meet"/);
  assert.ok(
    (full.match(/class="course-scenery"/g) ?? []).length >
      (thumbnail.match(/class="course-scenery"/g) ?? []).length,
  );
  assert.match(full, /class="space-marker"/);
  assert.match(thumbnail, /class="space-marker"/);
  assert.match(trackScene(3, 'full'), /class="breaker-marker"/);
  assert.match(trackScene(3, 'thumbnail'), /class="breaker-marker"/);
  for (const level of [3, 7, 11, 15, 19]) {
    for (const detail of ['thumbnail', 'full'] as const) {
      const scene = trackScene(level, detail);
      assert.match(scene, /class="breaker-halo"/);
      assert.match(scene, /class="breaker-funnel"/);
      assert.doesNotMatch(scene, /class="breaker-label"/);
      assert.doesNotMatch(scene, />BLOCKS<\/text>/);
      assert.match(scene, /Tunnel Breaker: collect the cars/);
    }
  }
  assert.doesNotMatch(trackScene(8, 'full'), /class="breaker-label"/);
  assert.deepEqual(trackBonuses(8), { space: true, breaker: false });
  assert.deepEqual(trackBonuses(3), { space: false, breaker: true });
  for (const level of LEVELS) {
    const scene = trackScene(level.id, 'full');
    const box = scene
      .match(/viewBox="([^"]+)"/)?.[1]
      ?.split(' ')
      .map(Number);
    assert.ok(box);
    const [x, y, width, height] = box;
    assert.ok(width! < 80);
    assert.ok(height! < 60);
    for (let index = 0; index <= 60; index++) {
      const [trackX, trackY] = trackPosition(
        (RACE_DISTANCE * index) / 60,
        level.id,
        RACE_DISTANCE,
      );
      assert.ok(trackX + 16 > x! + 3);
      assert.ok(trackX + 16 < x! + width! - 3);
      assert.ok(trackY > y! + 3);
      assert.ok(trackY < y! + height! - 3);
    }
  }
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
  game.level = 6;
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  const zone = splitSchedule(6)[0]!;
  game.distance = zone.at + CONFIG.playerZ + 10;
  game.playerX = 5;
  game.step(0.05, emptyControls());
  assert.equal(game.status, 'playing');
  assert.ok(Math.abs(game.playerX) <= zone.lanes * 2 - 1.6);
  assert.equal(game.damage, 8);
});

test('special roads are world-specific and camera pans start early and ease back out', () => {
  assert.equal(featureKind(7, 1, 'real'), 'tunnel');
  assert.equal(featureKind(8, 1, 'real'), 'tunnel');
  assert.equal(featureKind(8, 1, 'sci-fi'), undefined);
  assert.equal(featureKind(8, 2, 'sci-fi'), 'flyover');
  assert.equal(featureKind(14, 3, 'sci-fi'), undefined);
  assert.equal(featureKind(15, 3, 'sci-fi'), 'flyover');
  assert.equal(featureKind(16, 3, 'real'), 'tunnel');
  const zone = splitSchedule(15)[1]!;
  assert.equal(
    roadFeature(zone.at - CONFIG.featureCameraLead, 15, 'sci-fi')?.kind,
    'flyover',
  );
  assert.equal(roadFeature(zone.at, 15, 'sci-fi')?.core, true);
  assert.equal(
    roadFeature(
      zone.at + zone.length + CONFIG.featureCameraLead + 1,
      15,
      'sci-fi',
    ),
    undefined,
  );
  assert.equal(
    featureCameraBlend(zone.at - CONFIG.featureCameraLead, 15, 'sci-fi'),
    0,
  );
  assert.ok(featureCameraBlend(zone.at - 80, 15, 'sci-fi') > 0);
  assert.equal(featureCameraBlend(zone.at, 15, 'sci-fi'), 1);
  assert.equal(featureCameraBlend(zone.at + zone.length, 15, 'sci-fi'), 1);
  assert.equal(
    featureCameraBlend(
      zone.at + zone.length + CONFIG.featureCameraLead,
      15,
      'sci-fi',
    ),
    0,
  );
  const world = zone.at + zone.length / 2;
  assert.ok(
    splitProfile(world, 15, 1, 'sci-fi').height -
      splitProfile(world, 15, 1, 'real').height >=
      12,
  );
  assert.equal(splitProfile(world, 15, -1, 'sci-fi').offset, 0);
  assert.equal(splitProfile(world, 15, 1, 'sci-fi').offset, 0);
  assert.equal(splitRibbonGeometry(world, 15, -1, 8).width, 8);
  assert.equal(splitRibbonGeometry(world, 15, 1, 8).width, 8);
  const returnJunction = junctionSchedule(15).find(
    (junction) =>
      junction.branch === 'real' && junction.at > zone.at + zone.length,
  );
  if (returnJunction)
    assert.ok(
      returnJunction.at >= zone.at + zone.length + CONFIG.featureCameraLead,
    );
});

test('tunnels occlude the sun through the physical entrance and exit', () => {
  const level = 8;
  const tunnel = splitSchedule(level)[0]!;
  const start = tunnel.at - SPLIT_TRANSITION;
  const end = tunnel.at + tunnel.length + SPLIT_TRANSITION;
  assert.equal(tunnelSkyOccluded(start - 1, level, 'real'), false);
  assert.equal(tunnelSkyOccluded(start, level, 'real'), true);
  assert.equal(
    tunnelSkyOccluded(tunnel.at + tunnel.length / 2, level, 'real'),
    true,
  );
  assert.equal(tunnelSkyOccluded(end + 20, level, 'real'), true);
  assert.equal(tunnelSkyOccluded(end + 21, level, 'real'), false);
  assert.equal(tunnelSkyOccluded(tunnel.at, level, 'sci-fi'), false);
});

test('feature worlds switch under their portal signs and hold SCI-FI through flyovers', () => {
  const game = new GameModel(() => 0.5);
  game.startLevel(8);
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.turboNext = Infinity;
  const tunnel = splitSchedule(8)[0]!;
  game.environment = 'sci-fi';
  game.distance = tunnel.at - CONFIG.featureCameraLead + CONFIG.playerZ;
  game.step(0.01, emptyControls());
  assert.equal(game.environment, 'sci-fi');
  game.distance = tunnel.at - SPLIT_TRANSITION + CONFIG.playerZ - 0.1;
  game.step(0.05, emptyControls());
  assert.equal(game.environment, 'real');
  const flyover = splitSchedule(8)[1]!;
  game.distance = flyover.at - CONFIG.featureCameraLead + CONFIG.playerZ;
  game.step(0.01, emptyControls());
  assert.equal(game.environment, 'real');
  game.distance = flyover.at - SPLIT_TRANSITION + CONFIG.playerZ - 0.1;
  game.step(0.05, emptyControls());
  assert.equal(game.environment, 'sci-fi');
  game.distance =
    flyover.at + flyover.length + CONFIG.featureCameraLead + 1 + CONFIG.playerZ;
  game.step(0.01, emptyControls());
  assert.equal(game.environment, 'real');
});

test('feature portal signs align with automatic world crossings and remain visible after passing', () => {
  const road = new Road();
  const zone = splitSchedule(8)[1]!;
  const entry = zone.at - SPLIT_TRANSITION;
  const exit = zone.at + zone.length + SPLIT_TRANSITION;
  road.setEnvironment('real');
  road.update(entry - 50 + CONFIG.playerZ, [], 1, [], 0, [], 8, 0, 'real');
  const sign = road.group.getObjectByName('feature-sign-2-entry')!;
  assert.equal(sign.visible, true);
  assert.equal(
    sign.getObjectByName('feature-transition-sci-fi')?.visible,
    true,
  );
  road.update(entry + CONFIG.playerZ, [], 1, [], 0, [], 8, 0, 'real');
  assert.equal(sign.position.z, CONFIG.playerZ);
  road.setEnvironment('sci-fi');
  road.update(entry + CONFIG.playerZ + 1, [], 1, [], 0, [], 8, 0, 'real');
  assert.equal(sign.visible, true);
  road.update(exit - 50 + CONFIG.playerZ, [], 1, [], 0, [], 8, 0, 'real');
  const exitSign = road.group.getObjectByName('feature-sign-2-exit')!;
  assert.equal(exitSign.visible, true);
  assert.equal(
    exitSign.getObjectByName('feature-transition-real')?.visible,
    true,
  );
});

test('level 16 entry junction and flyover do not flip worlds back and forth', () => {
  const zone = splitSchedule(16)[1]!;
  const junction = junctionSchedule(16).find(
    (item) => item.branch === 'sci-fi',
  )!;
  assert.ok(junction.at > zone.at - CONFIG.featureCameraLead);
  assert.ok(junction.at < zone.at - SPLIT_TRANSITION);
  assert.equal(
    featureCameraBlend(zone.at - CONFIG.featureCameraLead + 20, 16, 'real'),
    featureCameraBlend(zone.at - CONFIG.featureCameraLead + 20, 16, 'sci-fi'),
  );
  for (const route of ['main', 'branch'] as const) {
    const game = new GameModel(() => 0.5);
    game.startLevel(16);
    game.enemyTimer = Infinity;
    game.pickupNext = Infinity;
    game.turboNext = Infinity;
    game.steerAssist = 'off';
    game.distance = zone.at - CONFIG.featureCameraLead + CONFIG.playerZ;
    game.step(0.01, emptyControls());
    assert.equal(game.environment, 'real');
    game.playerX =
      route === 'branch'
        ? junction.side * (roadWidth(junction.at) / 2 - 0.2)
        : 0;
    game.distance = junction.at + CONFIG.playerZ - 0.1;
    game.step(0.05, emptyControls());
    assert.equal(game.environment, route === 'branch' ? 'sci-fi' : 'real');
    game.distance = zone.at - SPLIT_TRANSITION + CONFIG.playerZ;
    game.step(0.05, emptyControls());
    assert.equal(game.environment, 'sci-fi');
    assert.equal(game.events.filter((event) => event === 'world').length, 1);
  }
  const stable = new GameModel(() => 0.5);
  stable.startLevel(16);
  stable.enemyTimer = Infinity;
  stable.pickupNext = Infinity;
  stable.turboNext = Infinity;
  stable.environment = 'sci-fi';
  stable.distance = zone.at - CONFIG.featureCameraLead + CONFIG.playerZ;
  stable.step(0.01, emptyControls());
  stable.distance = junction.at + CONFIG.playerZ - 0.1;
  stable.playerX = 0;
  stable.step(0.05, emptyControls());
  assert.equal(stable.environment, 'sci-fi');
  assert.equal(stable.events.filter((event) => event === 'world').length, 0);
});

test('feature windows never overlap and all levels avoid rapid world flips', () => {
  for (const level of LEVELS) {
    const features = splitSchedule(level.id).filter(
      (zone) => !!featureWorld(level.id, zone.id),
    );
    for (let index = 1; index < features.length; index++) {
      const previous = featureWindow(level.id, features[index - 1]!);
      const current = featureWindow(level.id, features[index]!);
      assert.ok(
        previous.end <= current.start,
        `level ${level.id} feature windows overlap`,
      );
    }
    for (const route of ['main', 'branch'] as const) {
      const game = new GameModel(() => 0.5);
      game.startLevel(level.id);
      game.enemyTimer = Infinity;
      game.pickupNext = Infinity;
      game.turboNext = Infinity;
      game.steerAssist = 'off';
      const junctions = junctionSchedule(level.id);
      const changes: { world: number; environment: string }[] = [];
      for (let world = 0; world < RACE_DISTANCE; world += 8) {
        game.distance = world + CONFIG.playerZ;
        const junction = junctions.find(
          (item) => Math.abs(item.at - world) < 8,
        );
        game.playerX =
          route === 'branch' && junction
            ? junction.side * (roadWidth(junction.at) / 2 - 0.2)
            : 0;
        game.events = [];
        game.step(0.01, emptyControls());
        if (game.events.includes('world'))
          changes.push({ world, environment: game.environment });
      }
      for (let index = 2; index < changes.length; index++) {
        const first = changes[index - 2]!;
        const current = changes[index]!;
        assert.ok(
          current.environment !== first.environment ||
            current.world - first.world >= 100,
          `level ${level.id} ${route} flips at ${first.world}/${current.world}`,
        );
      }
    }
  }
});

test('tunnel walls repeatedly cost eight damage while held and shield blocks the hits', () => {
  const game = new GameModel(() => 0.5);
  game.startLevel(8);
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.turboNext = Infinity;
  const zone = splitSchedule(8)[0]!;
  game.distance = zone.at + CONFIG.playerZ + 10;
  game.playerX = zone.lanes * 2 - 0.5;
  game.steerAssist = 'off';
  game.step(0.05, { ...emptyControls(), right: true });
  assert.equal(game.damage, 8);
  for (let index = 0; index < 9; index++)
    game.step(0.05, { ...emptyControls(), right: true });
  assert.equal(game.damage, 16);
  assert.equal(game.status, 'playing');
  assert.ok(Math.abs(game.playerX) <= zone.lanes * 2 - 1.6);
  game.shield = 5;
  for (let index = 0; index < 10; index++)
    game.step(0.05, { ...emptyControls(), right: true });
  assert.equal(game.damage, 16);
});

test('flyover edge falls immediately for 35 damage and recovers at the same distance', () => {
  const game = new GameModel(() => 0.5);
  game.startLevel(10);
  game.environment = 'sci-fi';
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.turboNext = Infinity;
  const zone = splitSchedule(10)[1]!;
  game.distance = zone.at + CONFIG.playerZ + 20;
  game.playerX = 3.5;
  game.step(0.01, emptyControls());
  assert.equal(game.damage, 35);
  assert.equal(game.crashReason, 'flyover');
  assert.equal(game.status, 'playing');
  assert.ok(game.fallTimer > 0);
  assert.ok(game.playerX >= 3.5);
  assert.equal(game.fallSide, 1);
  assert.deepEqual(game.flyoverFallMotion, { x: 0, roll: 0 });
  const distance = game.distance;
  advance(game, 0.45);
  assert.ok(game.flyoverFallMotion.x > 1.5);
  assert.ok(game.flyoverFallMotion.roll < 0);
  advance(game, 0.55);
  assert.equal(game.fallTimer, 0);
  assert.equal(game.fallSide, 0);
  assert.equal(game.playerX, 0);
  assert.equal(game.distance, distance);
  game.respawnTimer = 0;
  game.damage = 70;
  game.playerX = 3.5;
  game.step(0.01, emptyControls());
  assert.equal(game.status, 'over');
  assert.equal(game.damage, 100);
  assert.equal(game.showGameOver, false);
  advance(game, 1);
  assert.equal(game.showGameOver, true);
});

test('falling off the left flyover edge moves and rolls in the opposite direction', () => {
  const game = new GameModel(() => 0.5);
  game.startLevel(10);
  game.environment = 'sci-fi';
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.turboNext = Infinity;
  const zone = splitSchedule(10)[1]!;
  game.distance = zone.at + CONFIG.playerZ + 20;
  game.playerX = -3.5;
  game.step(0.01, emptyControls());
  assert.equal(game.fallSide, -1);
  advance(game, 0.45);
  assert.ok(game.flyoverFallMotion.x < -1.5);
  assert.ok(game.flyoverFallMotion.roll > 0);
  assert.ok(
    Math.abs(
      game.flyoverFallMotion.x +
        CONFIG.flyoverFallDrift * game.fallProgress ** 2,
    ) < 0.001,
  );
  assert.ok(
    Math.abs(game.flyoverFallMotion.roll - game.fallProgress * 0.9) < 0.001,
  );
});

test('feature geometry hides railings and renders tunnel walls or flyover supports', () => {
  const road = new Road();
  const zone = splitSchedule(8)[0]!;
  road.update(zone.at + CONFIG.playerZ + 20, [], 1, [], 0, [], 8);
  const tunnel = road.group
    .getObjectByName('split-road-2')
    ?.getObjectByName('tunnel-2');
  assert.ok(tunnel instanceof Group);
  assert.equal(tunnel.visible, true);
  assert.ok(tunnel.getObjectByName('tunnel-wall-left'));
  assert.ok(tunnel.getObjectByName('tunnel-roof'));
  assert.ok(tunnel.getObjectByName('tunnel-ceiling-light-1'));
  assert.ok(tunnel.getObjectByName('tunnel-ceiling-light-10'));
  const light = tunnel.getObjectByName('tunnel-ceiling-light-1');
  assert.ok(
    light instanceof Mesh && light.material instanceof MeshBasicMaterial,
  );
  assert.equal(light.material.fog, false);
  const lastLight = tunnel.getObjectByName('tunnel-ceiling-light-10');
  assert.ok(lastLight);
  assert.ok(lastLight.position.z < light.position.z);
  const wall = tunnel.getObjectByName('tunnel-wall-left');
  assert.ok(
    wall instanceof Mesh && wall.material instanceof MeshStandardMaterial,
  );
  assert.ok(wall.material.map);
  assert.ok(wall.material.bumpScale >= 0.25);
  const wallUv = wall.geometry.getAttribute('uv');
  assert.ok(wallUv.getY(wallUv.count - 2) - wallUv.getY(0) > 50);
  const panels = tunnel.getObjectByName('tunnel-concrete-panels-left');
  const ribs = tunnel.getObjectByName('tunnel-concrete-ribs-right');
  assert.ok(panels instanceof InstancedMesh && ribs instanceof InstancedMesh);
  assert.notEqual(panels.material, wall.material);
  assert.notEqual(ribs.material, wall.material);
  assert.ok(panels.count > 40 && ribs.count > 20);
  const panelMatrix = new Matrix4();
  panels.getMatrixAt(1, panelMatrix);
  assert.ok(panelMatrix.elements[0] > 0.2);
  assert.ok(panelMatrix.elements[5] > 1);
  assert.ok(panelMatrix.elements[10] > 5);
  ribs.getMatrixAt(1, panelMatrix);
  assert.ok(panelMatrix.elements[5] > 6);
  const stone = tunnelStoneTexture().image.data;
  assert.ok(stone);
  assert.ok(stone.some((value, index) => index % 4 === 3 && value === 255));
  assert.ok(new Set(stone.filter((_, index) => index % 4 === 0)).size > 20);
  const fan = tunnel.getObjectByName('tunnel-fan-1');
  assert.ok(fan instanceof Group);
  assert.ok(fan.position.y > 9);
  assert.equal(fan.rotation.x, 0);
  const rotor = fan.getObjectByName('tunnel-fan-rotor-1');
  assert.ok(rotor);
  const rotation = rotor.rotation.z;
  road.update(zone.at + CONFIG.playerZ + 20, [], 1, [], 1, [], 8);
  assert.notEqual(rotor.rotation.z, rotation);
  assert.equal(road.group.getObjectByName('split-road-1')?.visible, false);
  assert.equal(road.group.getObjectByName('split-road-2')?.visible, true);
  assert.equal(
    road.group.getObjectByName('split-barrier-2-left')?.visible,
    false,
  );
  road.setEnvironment('sci-fi');
  const flyover = splitSchedule(8)[1]!;
  road.update(flyover.at + CONFIG.playerZ + 20, [], 1, [], 0, [], 8);
  assert.equal(tunnel.visible, false);
  assert.equal(road.group.getObjectByName('flyover-supports')?.visible, true);
  assert.equal(road.group.getObjectByName('split-road-3')?.visible, false);
  assert.equal(road.group.getObjectByName('split-road-4')?.visible, true);
  assert.match(trackScene(8), /feature-marker/);
  assert.match(trackNote(8), /tunnel\/flyover/);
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
    roadCenter(entry, 1, 6) +
      splitRibbonGeometry(entry, 6, 1, track.lanes * 4).offset,
  );
  assert.equal(cameraTracking(entry, 1, 6, -1).obscured, false);
});

test('the upper split surface fades only when the camera is above it and the car is underneath', () => {
  const road = new Road();
  const zone = splitSchedule(6)[0]!;
  const world = zone.at + zone.length / 2;
  const upperHeight = splitProfile(world, 6, 1).height;
  road.update(world + CONFIG.playerZ, [], 1, [], 0, [], 6);
  road.setOcclusion(world, 6, -1, upperHeight - 1);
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
  assert.equal(upperRoad.material.opacity, 1);
  assert.equal(upperRoad.material.transparent, false);
  assert.equal(upperRoad.material.depthWrite, true);
  road.setOcclusion(world, 6, -1, upperHeight + 1);
  assert.ok(upperRoad.material.opacity > 0.6 && upperRoad.material.opacity < 1);
  road.setOcclusion(world, 6, -1, upperHeight + 2);
  assert.ok(upperRoad.material.opacity < 0.4);
  assert.equal(upperRoad.material.transparent, true);
  assert.equal(upperRoad.material.depthWrite, false);
  road.setOcclusion(world, 6, 1, upperHeight + 2);
  assert.equal(upperRoad.material.opacity, 1);
  assert.equal(lowerRoad.material.opacity, 1);
  road.setOcclusion(world, 6, -1, upperHeight + 2);
  road.setOcclusion(zone.at + zone.length + 111, 6, -1, upperHeight + 2);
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

test('wrapped split exits keep the car visually in place and tunnel cameras hold before easing out', () => {
  const game = new GameModel(() => 0.5);
  game.startLevel(5);
  game.steerAssist = 'high';
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.turboNext = Infinity;
  const zone = splitSchedule(5)[0]!;
  game.distance = zone.at - 300 + CONFIG.playerZ;
  let previous = 0;
  let largest = 0;
  while (game.distance - CONFIG.playerZ < zone.at + zone.length + 300) {
    game.step(1 / 60, {
      ...emptyControls(),
      accelerate: true,
      left: game.playerX > -1.7,
    });
    game.speedMultiplier = 1;
    const x = game.playerX + game.playerOffset;
    if (previous) largest = Math.max(largest, Math.abs(x - previous));
    previous = x;
  }
  assert.ok(largest < 0.4);
  const tunnel = splitSchedule(8)[0]!;
  const end = tunnel.at + tunnel.length;
  assert.equal(
    featureCameraBlend(end + CONFIG.featureCameraExitHold, 8, 'real'),
    1,
  );
  assert.ok(featureCameraBlend(end + 100, 8, 'real') > 0.9);
});
