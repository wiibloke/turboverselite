import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DoubleSide,
  FrontSide,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
} from 'three';
import {
  CONFIG,
  SPLIT_TRANSITION,
  breakerEntry,
  breakerLevel,
  breakerPickupAt,
  breakerPickupLane,
  breakerTunnel,
  featureKind,
  roadPoint,
  splitSchedule,
  splitProfile,
} from '../src/config/game.ts';
import {
  BREAKER,
  BREAKER_SEQUENCES,
  TunnelBreaker,
  breakerDifficulty,
  breakerCarX,
  breakerLane,
  breakerPaddleHalf,
  breakerTransition,
  breakerTravelMotion,
  breakerChaseFraming,
  breakerPortal,
} from '../src/game/breaker.ts';
import { emptyControls, GameModel } from '../src/game/model.ts';
import { demoControls, demoShouldShoot } from '../src/game/demo.ts';
import { spaceRamp } from '../src/game/space.ts';
import { getHazard, miniGameStatus } from '../src/ui/hazard.ts';
import { breakerFailureIcon, iconUrl } from '../src/ui/icons.ts';
import {
  pickupArtwork,
  pickupFloatHeight,
  pickupGlowScale,
  pickupIconScale,
} from '../src/effects/visuals.ts';
import { Road } from '../src/environment/road.ts';
import { roadScrollDistance } from '../src/environment/road.ts';
import { trackScene } from '../src/ui/tracks.ts';
import { BreakerVisual, breakerSceneryZ } from '../src/effects/breaker.ts';
import {
  breakerRoofSceneryZ,
  breakerWallHeight,
} from '../src/effects/breaker.ts';

test('bonus tunnels occur on 3, 7, 11, 15 and 19 without overlapping space levels', () => {
  for (let level = 1; level <= 20; level++) {
    const expected = [3, 7, 11, 15, 19].includes(level);
    assert.equal(breakerLevel(level), expected);
    assert.equal(!!breakerTunnel(level), expected);
    if (expected) {
      assert.match(trackScene(level), /class="breaker-funnel"/);
      assert.match(trackScene(level, 'full'), /class="breaker-car"/);
      assert.equal(featureKind(level, 1, 'real'), 'tunnel');
      assert.equal(spaceRamp(level, splitSchedule(level)), undefined);
      assert.equal(
        breakerEntry(level),
        breakerTunnel(level)!.at - SPLIT_TRANSITION,
      );
      assert.equal(breakerPickupAt(level), breakerEntry(level)! + 85);
      assert.ok(Math.abs(breakerPickupLane(level)) >= 2.2);
    } else assert.doesNotMatch(trackScene(level), /class="breaker-marker"/);
  }
  assert.ok(iconUrl('breaker', 'real'));
  assert.match(breakerFailureIcon(), /^data:image\/svg\+xml/);
  assert.equal(pickupArtwork('breaker').halo, true);
  assert.ok(pickupGlowScale('breaker') > pickupGlowScale('bonus'));
  assert.ok(pickupGlowScale('turbo', true) > pickupGlowScale('turbo'));
  assert.ok(pickupIconScale('turbo', true) > pickupIconScale('turbo'));
  assert.ok(
    pickupFloatHeight('turbo', 0, 0, 'real', undefined, true) >
      pickupFloatHeight('turbo', 0, 0),
  );
});

test('bonus signs are centered at the top of the tunnel and point to the pickup lane', () => {
  for (const level of [3, 7, 11, 15, 19]) {
    const road = new Road();
    const entry = breakerEntry(level)!;
    const side = Math.sign(breakerPickupLane(level));
    road.update(entry + 30 + CONFIG.playerZ, [], 1, [], 0, [], level);
    const tunnel = road.group.getObjectByName('tunnel-2');
    assert.ok(tunnel);
    const sign = tunnel.getObjectByName('tunnel-bonus-sign-2');
    assert.ok(sign?.visible);
    const board = sign.getObjectByName(
      `tunnel-bonus-sign-${side < 0 ? 'left' : 'right'}`,
    );
    assert.ok(board instanceof Mesh);
    assert.equal(board.visible, true);
    assert.equal(board.userData.label, 'BONUS! TUNNEL BREAKER');
    assert.ok(board.position.y + 1.7 / 2 < CONFIG.tunnelHeight);
    assert.ok(board.position.y > CONFIG.tunnelHeight - 3);
    const at = entry + 80;
    const reference = entry + 30;
    const location = roadPoint(at, reference, 1, level);
    const origin = roadPoint(entry, reference, 1, level);
    assert.ok(Math.abs(sign.position.x - (location.x - origin.x)) < 0.001);
    assert.ok(Math.abs(sign.rotation.y - location.heading) < 0.001);
    assert.equal(
      sign.getObjectByName(`tunnel-bonus-sign-${side < 0 ? 'right' : 'left'}`)
        ?.visible,
      false,
    );
    road.setBreaker(true, level === 3);
    road.update(entry + 30 + CONFIG.playerZ, [], 1, [], 0, [], level);
    assert.equal(sign.visible, false);
  }
});

test('tunnel roof and hill clear only while the hyperspeed camera rises', () => {
  const road = new Road();
  const zone = breakerTunnel(3)!;
  road.update(zone.at + CONFIG.playerZ, [], 1, [], 0, [], 3);
  const tunnel = road.group.getObjectByName('tunnel-2');
  assert.ok(tunnel);
  const roof = tunnel.getObjectByName('tunnel-roof');
  const hill = tunnel.getObjectByName('tunnel-hill');
  assert.ok(roof && hill);
  assert.equal(roof.visible, true);
  road.setTunnelShellVisibility(false);
  assert.equal(roof.visible, false);
  assert.equal(hill.visible, false);
  road.update(zone.at + CONFIG.playerZ, [], 1, [], 0, [], 3);
  assert.equal(roof.visible, false);
  road.setTunnelShellVisibility(true);
  assert.equal(roof.visible, true);
  assert.equal(hill.visible, true);
});

test('standard turbo in the tunnel activates the collection bonus', () => {
  const game = new GameModel(() => 0.5);
  game.startLevel(7);
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.turboNext = Infinity;
  const entry = breakerEntry(7)!;
  game.distance = entry + CONFIG.playerZ;
  game.step(0.05, emptyControls());
  assert.ok(game.breakerPickup);
  assert.match(getHazard(game)?.detail ?? '', /RIGHT LANE/);
  const pickup = game.breakerPickup!;
  pickup.z = CONFIG.playerZ - 1;
  game.playerX = pickup.x;
  game.distance = breakerPickupAt(7)! + CONFIG.playerZ;
  game.step(0.05, emptyControls());
  assert.equal(game.breakerTravel, 'entry');
  game.step(0.05, emptyControls(), BREAKER.entryDuration);
  assert.equal(game.breaker.active, true);
  assert.equal(game.breaker.phase, 'playing');
  assert.equal(game.breaker.level, 7);
  assert.equal(demoShouldShoot(game), false);
});

test('collection runs eight sequences of ten cars and awards each complete sequence and all collected', () => {
  const game = new TunnelBreaker();
  game.start(3);
  assert.equal(game.sequence, 0);
  assert.equal(game.cars.length, 10);
  assert.equal(BREAKER_SEQUENCES.length, 8);
  assert.equal(new Set(BREAKER_SEQUENCES).size, 8);
  for (let sequence = 0; sequence < BREAKER.carRows; sequence++) {
    assert.equal(game.sequenceName, BREAKER_SEQUENCES[sequence]);
    for (let index = 0; index < BREAKER.carColumns; index++) {
      const car = game.cars[index]!;
      car.active = true;
      car.x = game.paddleX;
      car.z = BREAKER.funnelZ - 0.1;
      game.step(0.05, false, false, false);
      assert.equal(car.collected, true);
    }
    if (sequence < BREAKER.carRows - 1) {
      assert.equal(game.sequence, sequence + 1);
      assert.equal(game.clearedRows, sequence + 1);
      assert.equal(game.bonus, BREAKER.rowScore);
      assert.equal(game.bonusTime, 2);
    }
  }
  assert.equal(game.phase, 'won');
  assert.equal(game.collected, 80);
  assert.equal(game.clearedRows, 8);
  assert.equal(game.perfect, true);
  assert.equal(game.bonus, BREAKER.perfectScore);
  assert.equal(BREAKER.carScore, 10);
  assert.equal(BREAKER.rowScore, 100);
  assert.equal(BREAKER.perfectScore, 1000);
  assert.equal(
    game.score,
    80 * BREAKER.carScore + 8 * BREAKER.rowScore + BREAKER.perfectScore,
  );
  assert.equal(game.score, 2600);
});

test('missed cars forfeit their sequence bonus but do not stop later sequences', () => {
  const game = new TunnelBreaker();
  game.start(3);
  for (let index = 0; index < BREAKER.carColumns; index++) {
    const car = game.cars[index]!;
    car.active = true;
    car.x = 8;
    car.z = BREAKER.funnelZ - 0.1;
    game.step(0.05, false, false, false);
  }
  assert.equal(game.sequence, 1);
  assert.equal(game.clearedRows, 0);
  assert.equal(game.misses, 10);
  assert.equal(game.score, 0);
  assert.equal(game.phase, 'playing');
});

test('later levels narrow the funnel and speed up wider patterns while road stays near full boost', () => {
  const early = breakerDifficulty(3);
  const late = breakerDifficulty(19);
  assert.ok(late.speed > early.speed);
  assert.ok(late.interval < early.interval);
  assert.ok(early.interval <= 0.35 && late.interval <= 0.25);
  assert.ok(early.speed >= 30 && late.speed > early.speed);
  assert.ok(early.gap <= 0.4 && late.gap <= 0.2);
  assert.ok(early.speed * early.interval > 10);
  assert.ok(late.speed * late.interval > 10);
  assert.ok(late.spread > early.spread);
  assert.ok(late.funnel < early.funnel);
  assert.equal(breakerPaddleHalf(3), early.funnel);
  assert.equal(breakerPaddleHalf(19), late.funnel);
  assert.ok(Math.abs(breakerLane(19, 5, 0)) > Math.abs(breakerLane(3, 5, 0)));
  const game = new TunnelBreaker();
  game.start(3);
  const speed = game.roadSpeed;
  assert.equal(speed, CONFIG.baseSpeed * CONFIG.worldPace * 7);
  assert.equal(BREAKER.roadBoost, 7);
  game.step(0.05, false, false, false);
  assert.ok(game.roadScroll > 5 && game.roadScroll < 6);
  game.reset();
  assert.equal(game.roadScroll, 0);
});

test('all eight funnel sequences finish quickly without waiting for the timer', () => {
  for (const level of [3, 19]) {
    const game = new TunnelBreaker();
    game.start(level);
    for (let frame = 0; frame < 800 && game.phase === 'playing'; frame++)
      game.step(0.05, false, false, false, 0.05, true);
    assert.equal(game.phase, 'won');
    assert.ok(game.collected > (level === 3 ? 70 : 40));
    assert.ok(
      game.age < (level === 3 ? 38 : 28),
      `level ${level}: ${game.age}`,
    );
  }
});

test('cars weave more dramatically and erratically in later levels', () => {
  for (const level of [3, 19]) {
    const game = new TunnelBreaker();
    game.start(level);
    game.sequence = 5;
    const car = game.cars[0]!;
    car.active = true;
    car.motion = true;
    car.row = 5;
    car.index = 0;
    car.x = breakerLane(level, 5, 0);
    assert.equal(car.motion, true);
    const start = car.x;
    game.step(0.05, false, false, false);
    assert.notEqual(car.x, start);
  }
  const movement = (level: number) =>
    Math.max(
      ...Array.from({ length: 20 }, (_, index) =>
        Math.abs(
          breakerCarX(level, 4, 1, index * 0.1) - breakerCarX(level, 4, 1, 0),
        ),
      ),
    );
  assert.ok(movement(19) > movement(3) * 2);
  assert.equal(breakerCarX(19, 4, 1, 0), breakerLane(19, 4, 1));
});

test('the wider funnel pulls nearby cars inward before collection', () => {
  for (const [level, x] of [
    [3, 5],
    [19, 3.5],
  ] as const) {
    const game = new TunnelBreaker();
    game.start(level);
    const car = game.cars[0]!;
    car.active = true;
    car.x = x;
    car.z = BREAKER.funnelZ - 0.1;
    game.step(0.05, false, false, false);
    assert.ok(car.x < x);
    assert.equal(car.collected, true);
  }
  const game = new TunnelBreaker();
  game.start(19);
  const car = game.cars[0]!;
  car.active = true;
  car.x = 8;
  car.z = BREAKER.funnelZ - 0.1;
  game.step(0.05, false, false, false);
  assert.equal(car.x, 8);
  assert.equal(car.collected, false);
});

test('demo steers toward approaching cars and collects without firing', () => {
  const game = new GameModel(() => 0.5);
  game.startLevel(3);
  game.demo = true;
  game.breaker.start(3);
  const car = game.breaker.cars[5]!;
  car.active = true;
  car.x = 4;
  car.z = BREAKER.funnelZ - 20;
  assert.equal(demoControls(game).right, true);
  assert.equal(demoControls(game).shoot, false);
  game.step(0.05, demoControls(game));
  assert.ok(game.breaker.paddleX > 0 && game.breaker.paddleX < 4);
  for (let frame = 0; frame < 8; frame++) game.step(0.05, demoControls(game));
  assert.ok(game.breaker.paddleX > 2 && game.breaker.paddleX < 4);
});

test('approaching cars fire more often later and three hits end the bonus', () => {
  assert.ok(
    breakerDifficulty(19).fireInterval < breakerDifficulty(3).fireInterval,
  );
  assert.ok(breakerDifficulty(19).fireSpeed > breakerDifficulty(3).fireSpeed);
  assert.ok(
    breakerDifficulty(19).fireSequence < breakerDifficulty(3).fireSequence,
  );
  const game = new TunnelBreaker();
  game.start(19);
  const car = game.cars[0]!;
  car.active = true;
  car.x = 0;
  car.z = -10;
  game.step(0.05, false, false, false, 2);
  const shot = game.shots.find((item) => item.active);
  assert.ok(shot);
  assert.equal(car.fired, true);
  assert.ok(shot.vz > 0);
  for (let hit = 1; hit <= BREAKER.maxHits; hit++) {
    shot.active = true;
    shot.x = game.paddleX;
    shot.z = CONFIG.playerZ - 0.1;
    shot.vx = 0;
    shot.vz = 10;
    game.step(0.05, false, false, false);
    assert.equal(game.hits, hit);
  }
  assert.equal(game.phase, 'lost');
  assert.equal(game.reason, 'hits');
});

test('demo can collect while enemy shots do not end its showcase', () => {
  const game = new TunnelBreaker();
  game.start(19);
  for (let index = 0; index < 4; index++) {
    const shot = game.shots[index]!;
    shot.active = true;
    shot.x = 0;
    shot.z = CONFIG.playerZ - 0.1;
    shot.vx = 0;
    shot.vz = 10;
    game.step(0.05, false, false, false, 0.05, true);
  }
  assert.equal(game.hits, 0);
  assert.equal(game.phase, 'playing');
});

test('collection visual has a glowing funnel, small cars and fast scenery', () => {
  const game = new TunnelBreaker();
  game.start(3);
  const visual = new BreakerVisual();
  visual.update(game, 0, 2);
  const funnel = visual.group.getObjectByName('breaker-funnel');
  assert.ok(funnel);
  assert.equal(funnel.visible, true);
  assert.ok(funnel.getObjectByName('breaker-funnel-lines'));
  assert.ok(
    funnel.getObjectByName('breaker-funnel-particles') instanceof InstancedMesh,
  );
  assert.ok(
    funnel.getObjectByName('breaker-funnel-rings') instanceof InstancedMesh,
  );
  assert.ok(funnel.getObjectByName('breaker-funnel-glow'));
  const bloom = funnel.getObjectByName('breaker-funnel-bloom');
  assert.ok(
    bloom instanceof Mesh && bloom.material instanceof MeshBasicMaterial,
  );
  assert.ok(bloom.material.opacity > 0.4);
  assert.ok(bloom.material.map);
  const car = visual.group.getObjectByName('breaker-car-1');
  assert.ok(car);
  assert.ok(car.scale.x >= 0.75);
  const scenery = visual.group.getObjectByName('breaker-outside-scenery');
  assert.ok(scenery);
  game.roadScroll = 7;
  visual.update(game, 0, 2);
  assert.equal(scenery.position.z, 0);
  const rocks = scenery.getObjectByName('breaker-cavern-rocks');
  assert.ok(rocks instanceof InstancedMesh);
  const matrix = new Matrix4();
  rocks.getMatrixAt(0, matrix);
  assert.equal(matrix.elements[14], breakerSceneryZ(10, 7));
  assert.equal(breakerSceneryZ(10, 69), 79);
  assert.equal(breakerSceneryZ(10, 70), -100);
  const ceiling = visual.group.getObjectByName('breaker-ceiling');
  assert.ok(
    ceiling instanceof Mesh && ceiling.material instanceof MeshStandardMaterial,
  );
  assert.equal(ceiling.material.side, FrontSide);
  assert.equal(ceiling.visible, false);
  assert.equal(ceiling.position.y, CONFIG.tunnelHeight);
  const shell = visual.group.getObjectByName('breaker-cavern-shell');
  assert.ok(shell?.visible);
  const roof = shell.getObjectByName('breaker-cavern-ceiling');
  assert.ok(roof instanceof Mesh);
  assert.equal(roof.material.side, DoubleSide);
  roof.geometry.computeBoundingBox();
  assert.equal(roof.geometry.boundingBox?.min.x, -13);
  assert.equal(roof.geometry.boundingBox?.max.x, 13);
  assert.ok(shell.getObjectByName('breaker-cavern-back-wall'));
  assert.ok(
    scenery.getObjectByName('breaker-cavern-wall-details') instanceof
      InstancedMesh,
  );
  assert.equal(scenery.getObjectByName('breaker-cavern-pipes'), undefined);
  assert.equal(scenery.getObjectByName('breaker-cavern-lamps'), undefined);
  assert.equal(shell.getObjectByName('breaker-cavern-wall-left'), undefined);
  assert.equal(shell.getObjectByName('breaker-cavern-wall-right'), undefined);
  const wallDetails = scenery.getObjectByName('breaker-cavern-wall-details');
  assert.ok(wallDetails instanceof InstancedMesh);
  wallDetails.getMatrixAt(0, matrix);
  assert.equal(matrix.elements[14], breakerSceneryZ(15, 7));
  assert.equal(
    shell.getObjectByName('breaker-cavern-ceiling-rocks'),
    undefined,
  );
  assert.equal(
    visual.group.getObjectByName('breaker-wall-left')?.visible,
    false,
  );
  assert.equal(
    visual.group.getObjectByName('breaker-wall-right')?.visible,
    false,
  );
  assert.equal(rocks.count, 64);
  for (const name of [
    'stalagmites',
    'stalactites',
    'pools',
    'pool-ripples',
    'artifacts',
    'artifact-runes',
  ]) {
    const mesh = scenery.getObjectByName(`breaker-cavern-${name}`);
    assert.ok(mesh instanceof InstancedMesh);
    assert.ok(mesh.count >= 16);
  }
  const ground = scenery.getObjectByName('breaker-cavern-floor');
  assert.ok(ground instanceof Mesh);
  assert.ok(ground.geometry.getAttribute('color'));
  assert.equal(ground.material.vertexColors, true);
  ground.geometry.computeBoundingBox();
  assert.equal(ground.geometry.boundingBox?.min.x, -60);
  assert.equal(ground.geometry.boundingBox?.max.x, 60);
  assert.equal(breakerWallHeight(0, 0), -0.15);
  assert.equal(breakerWallHeight(13, 0), -0.15);
  assert.equal(breakerWallHeight(40, 0), -0.15);
  assert.ok(breakerWallHeight(48, 0) > 0);
  assert.equal(ground.material.map.offset.x, -7 / 20);
  const stalactites = scenery.getObjectByName('breaker-cavern-stalactites');
  assert.ok(stalactites instanceof InstancedMesh);
  stalactites.getMatrixAt(0, matrix);
  assert.ok(matrix.elements[5] < 0);
  assert.ok(matrix.elements[14] < -65);
  assert.equal(breakerRoofSceneryZ(-70, 75), -70);
  game.roadScroll = 100;
  visual.update(game, 0, 2);
  stalactites.getMatrixAt(0, matrix);
  assert.notEqual(matrix.elements[14], 8);
  const stalagmites = scenery.getObjectByName('breaker-cavern-stalagmites');
  assert.ok(stalagmites instanceof InstancedMesh);
  stalagmites.getMatrixAt(0, matrix);
  assert.ok(matrix.elements[5] > 0);
});

test('entry and return share a continuous reveal and camera handoff', () => {
  assert.equal(BREAKER.entryDuration, 1.7);
  assert.ok(BREAKER.entryDuration > BREAKER.travelDuration * 2);
  assert.deepEqual(breakerTransition('entry', 0), { reveal: 0, camera: 0 });
  assert.deepEqual(breakerTransition('entry', 1), { reveal: 1, camera: 1 });
  assert.deepEqual(breakerTransition(undefined, 0, true), {
    reveal: 1,
    camera: 1,
  });
  assert.deepEqual(breakerTransition('return', 0), { reveal: 1, camera: 1 });
  assert.deepEqual(breakerTransition('return', 1), { reveal: 0, camera: 0 });
  assert.ok(breakerTransition('entry', 0.6).reveal > 0);
  assert.equal(breakerTransition('entry', 0.75).camera, 0);
  assert.ok(breakerTransition('entry', 0.9).camera > 0);
  assert.ok(breakerTransition('return', 0.25).reveal < 1);
  assert.equal(breakerTransition('return', 0.25).camera, 1);
  assert.ok(breakerTransition('return', 0.5).camera < 1);
  assert.deepEqual(breakerTransition('return', 0.75), { reveal: 0, camera: 0 });
  assert.equal(breakerTravelMotion(0.5), 0.5);
  const game = new GameModel(() => 0.5);
  game.startLevel(3);
  game.distance = breakerPickupAt(3)! + CONFIG.playerZ;
  game.breakerTravel = 'return';
  game.breakerTravelTime = 0;
  assert.equal(game.breakerTravelDistance, BREAKER.travelDistance);
  game.breakerTravelTime = BREAKER.travelDuration / 2;
  assert.equal(game.breakerTravelDistance, BREAKER.travelDistance * 1.5);
  game.breakerTravelTime = BREAKER.travelDuration;
  assert.equal(game.breakerTravelDistance, BREAKER.travelDistance * 2);
  assert.equal(roadScrollDistance(800, 800, 560, 0.5), 800.5);
});

test('a visible morph portal sweeps through the car in both directions', () => {
  assert.equal(breakerPortal(undefined, 0.5), undefined);
  assert.equal(breakerPortal('entry', 0), undefined);
  assert.equal(breakerPortal('entry', 1), undefined);
  const entry = breakerPortal('entry', 0.3)!;
  const exit = breakerPortal('return', 0.2)!;
  assert.ok(entry.opacity > 0 && exit.opacity > 0);
  assert.ok(entry.z < 0 && exit.z > 0);
  assert.ok(breakerPortal('entry', 0.7)!.z > entry.z);
  assert.ok(breakerPortal('return', 0.7)!.z < exit.z);
  const game = new TunnelBreaker();
  const visual = new BreakerVisual();
  visual.update(game, 0, 2, 0, 0, { x: 0, y: 2, z: -20, opacity: 0.8 }, 0.3);
  const portal = visual.group.getObjectByName('breaker-morph-portal');
  assert.ok(portal);
  assert.equal(visual.group.visible, true);
  assert.equal(portal.visible, true);
  assert.equal(portal.position.z, -20);
  assert.ok(portal.getObjectByName('breaker-morph-ring-1'));
  visual.update(game, 0, 2, 0);
  assert.equal(visual.group.visible, false);
});

test('hyperspeed always uses a clear chase camera above the visible road', () => {
  for (const level of [3, 7, 11, 15, 19]) {
    const game = new GameModel(() => 0.5);
    game.startLevel(level);
    const pickup = breakerPickupAt(level)!;
    game.distance = pickup + CONFIG.playerZ;
    for (const progress of [0, 0.25, 0.5, 0.75, 1]) {
      game.breakerTravel = 'entry';
      game.breakerTravelTime = progress * BREAKER.entryDuration;
      const world = pickup + game.breakerTravelDistance;
      const height = splitProfile(world, level, 1, 'real').height;
      const framing = breakerChaseFraming(height);
      assert.ok(framing.y - height >= CONFIG.tunnelCameraHeight - 0.0001);
      assert.ok(framing.z > CONFIG.playerZ + 5);
      assert.ok(framing.lookY > height);
    }
  }
});

test('bonus hazard and sequence notices do not show meaningless V icons', () => {
  const game = new GameModel(() => 0.5);
  game.startLevel(3);
  game.breaker.start(3);
  assert.equal(getHazard(game)?.icon, '');
  game.breaker.reset();
  game.breakerTravel = 'entry';
  assert.equal(getHazard(game)?.icon, '');
});

test('mini-game status hides sequence and hit counters but keeps earned bonuses', () => {
  const game = new GameModel(() => 0.5);
  game.startLevel(3);
  game.breaker.start(3);
  game.breaker.sequence = 2;
  game.breaker.hits = 2;
  assert.equal(miniGameStatus(game).breaker, '');
  assert.equal(getHazard(game)?.detail, 'STEER TO COLLECT');
  game.breaker.bonus = BREAKER.rowScore;
  game.breaker.bonusTime = 1;
  assert.equal(miniGameStatus(game).breaker, '+100 BONUS');
  game.breaker.perfect = true;
  game.breaker.bonus = BREAKER.perfectScore;
  assert.equal(miniGameStatus(game).breaker, '+100 BONUS • +1000 PERFECT');
  game.breaker.reset();
  game.space.active = true;
  game.space.phase = 'battle';
  game.space.level = 12;
  game.space.hits = 2;
  assert.equal(miniGameStatus(game).space, 'SPACE BATTLE');
  assert.equal(getHazard(game)?.detail, 'DODGE ENEMY FIRE');
  game.space.bonus = 500;
  game.space.bonusTime = 1;
  assert.equal(miniGameStatus(game).space, 'SPACE BATTLE • +500 BONUS');
  assert.equal(getHazard(game)?.detail, '+500 BONUS');
});

test('completion resets damage and keeps race distance frozen', () => {
  const game = new GameModel(() => 0.5);
  game.startLevel(11);
  game.damage = 70;
  game.distance = 600;
  game.breaker.start(11);
  game.breaker.phase = 'won';
  game.breaker.resultTime = BREAKER.resultDuration - 0.01;
  game.step(0.05, emptyControls());
  assert.equal(game.damage, 0);
  assert.equal(game.breakerReward, 'repair');
  assert.equal(game.distance, 600);
  assert.equal(game.breakerTravel, 'return');
});
