import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CONFIG,
  JUMPS,
  WIDE_ZONES,
  junctionAt,
  playerBoundary,
  roadWidth,
} from '../src/config/game.ts';
import { GameModel, emptyControls } from '../src/game/model.ts';
import { Road } from '../src/environment/road.ts';

function advance(
  model: GameModel,
  seconds: number,
  controls = emptyControls(),
): void {
  for (let i = 0; i < seconds * 60; i++) model.step(1 / 60, controls);
}

test('starts, scrolls and steers across the road', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  advance(game, 0.6, { ...emptyControls(), right: true });
  assert.ok(game.distance > 10);
  assert.ok(game.playerX > 3);
  advance(game, 0.9, { ...emptyControls(), left: true });
  assert.ok(game.playerX < -2);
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

test('pickup multipliers double, cap, and award points for every pickup', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = 1000;
  game.pickupNext = Infinity;
  for (const [index, kind] of (
    ['fire', 'fire', 'fire', 'fire', 'speed', 'speed', 'speed'] as const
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
  assert.equal(game.speedMultiplier, 4);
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
  advance(game, 10);
  assert.equal(game.shield, 0);
  enemy.active = true;
  enemy.x = 0;
  enemy.z = CONFIG.playerZ;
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

test('finishes at three minutes, shows a physical line and awards distance points', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = 1000;
  game.pickupNext = Infinity;
  for (let i = 0; i < 178 * 60; i++) {
    game.playerX = 0;
    game.speedMultiplier = 4;
    game.step(1 / 60, { ...emptyControls(), accelerate: true });
  }
  assert.equal(game.status, 'playing');
  assert.ok(game.finishZ < -20);
  advance(game, 2.1);
  assert.equal(game.status, 'complete');
  assert.ok(Math.abs(game.finishZ - CONFIG.playerZ) < 0.01);
  assert.ok(game.score >= 2900);
  assert.ok(game.events.includes('complete'));
  const distance = game.distance;
  advance(game, 2);
  assert.equal(game.distance, distance);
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
      CONFIG.maxSpeed * 0.05 * CONFIG.distanceScore * 1.8,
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
  advance(game, 0.5);
  assert.equal(game.distance, crashDistance);
  advance(game, 0.5);
  assert.equal(game.respawnTimer, 0);
  assert.ok(game.distance > crashDistance);
});

test('bridge jumps require their speed threshold and failures are instant game over', () => {
  const jump = JUMPS[0];
  assert.ok(jump);
  const failing = new GameModel(() => 0.5);
  failing.start();
  failing.enemyTimer = Infinity;
  failing.pickupNext = Infinity;
  failing.distance = jump.at + CONFIG.playerZ - 0.1;
  failing.step(0.05, emptyControls());
  assert.equal(failing.status, 'over');
  assert.equal(failing.crashReason, 'jump');
  assert.equal(failing.damage, 100);
  assert.ok(failing.events.includes('crash'));
  const passing = new GameModel(() => 0.5);
  passing.start();
  passing.enemyTimer = Infinity;
  passing.pickupNext = Infinity;
  passing.speedMultiplier = 4;
  passing.speed = CONFIG.maxSpeed;
  passing.distance = jump.at + CONFIG.playerZ - 0.1;
  passing.step(0.05, { ...emptyControls(), accelerate: true });
  assert.equal(passing.status, 'playing');
  assert.equal(passing.jump?.id, jump.id);
  passing.distance = jump.at + CONFIG.playerZ + jump.length + 1;
  passing.step(0.05, { ...emptyControls(), accelerate: true });
  assert.equal(passing.jump, undefined);
  const hard = JUMPS[1];
  assert.ok(hard);
  const tooSlow = new GameModel(() => 0.5);
  tooSlow.start();
  tooSlow.speedMultiplier = 2;
  tooSlow.distance = hard.at + CONFIG.playerZ - 0.1;
  tooSlow.step(0.05, emptyControls());
  assert.equal(tooSlow.status, 'over');
  const faster = new GameModel(() => 0.5);
  faster.start();
  faster.speedMultiplier = 4;
  faster.speed = CONFIG.maxSpeed;
  faster.distance = hard.at + CONFIG.playerZ - 0.1;
  faster.step(0.05, { ...emptyControls(), accelerate: true });
  assert.equal(faster.jump?.id, hard.id);
});

test('speed pickups are plentiful before every bridge and junctions widen only their branch side', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.speedMultiplier = 4;
  game.speed = CONFIG.maxSpeed;
  const speeds: number[] = [];
  for (
    let distance = CONFIG.pickupDistance;
    distance < 3600;
    distance += CONFIG.pickupDistance
  ) {
    game.distance = distance;
    game.step(1 / 60, { ...emptyControls(), accelerate: true });
    const pickup = game.pickups.find((item) => item.active);
    assert.ok(pickup);
    if (pickup.kind === 'speed') speeds.push(distance);
    for (const item of game.pickups) item.active = false;
  }
  assert.ok(
    speeds.filter((distance) => distance < JUMPS[0]!.at - 72).length >= 4,
  );
  assert.ok(
    speeds.filter(
      (distance) => distance > JUMPS[0]!.at && distance < JUMPS[1]!.at - 72,
    ).length >= 4,
  );
  assert.ok(
    speeds.filter(
      (distance) => distance > JUMPS[1]!.at && distance < JUMPS[2]!.at - 72,
    ).length >= 4,
  );
  assert.equal(junctionAt(650)?.side, -1);
  assert.ok(playerBoundary(650, -1) > playerBoundary(650, 1));
});

test('bridge gaps and junction branches are physically rendered at their road positions', () => {
  const road = new Road();
  road.update(0);
  const jump = road.group.getObjectByName('bridge-jump-1');
  const junction = road.group.getObjectByName('road-junction-650');
  assert.ok(jump);
  assert.ok(junction);
  assert.equal(jump.visible, false);
  assert.equal(junction.visible, false);
  road.update(650 + CONFIG.playerZ);
  assert.equal(junction.visible, true);
  road.update(JUMPS[0]!.at + CONFIG.playerZ);
  assert.equal(jump.visible, true);
  const strip = road.group.children.find(
    (child) =>
      child.name === 'road-strip' &&
      Math.abs(child.position.z - CONFIG.playerZ) < 0.01,
  );
  assert.ok(strip);
  assert.equal(strip.visible, false);
});

test('junctions switch worlds based on the car lane and reset on restart', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.distance = 650 + CONFIG.playerZ - 0.1;
  game.playerX = -6;
  game.step(0.05, emptyControls());
  assert.equal(game.environment, 'sci-fi');
  assert.ok(game.events.includes('world'));
  game.start();
  assert.equal(game.environment, 'real');
  game.distance = 650 + CONFIG.playerZ - 0.1;
  game.playerX = 0;
  game.step(0.05, emptyControls());
  assert.equal(game.environment, 'real');
});

test('wide zones offer outer-lane premium pickups before a sharp narrowing', () => {
  const zone = WIDE_ZONES[0];
  assert.ok(zone);
  assert.ok(roadWidth(zone.at) >= 16);
  assert.ok(roadWidth(zone.at + 100) <= 9);
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.distance = zone.at - 64;
  game.step(1 / 60, emptyControls());
  const pickup = game.pickups.find(
    (item) => item.active && item.kind === 'bonus',
  );
  assert.ok(pickup);
  assert.ok(Math.abs(pickup.x) > 6);
  game.distance = zone.at + CONFIG.playerZ;
  game.playerX = pickup.x;
  pickup.z = CONFIG.playerZ;
  game.step(1 / 60, emptyControls());
  assert.equal(game.bonusScore, CONFIG.bonusPickupScore);
  assert.ok(game.bonusTimer > 0);
});

test('long jumps require acceleration at takeoff and throughout the gap', () => {
  const jump = JUMPS[0];
  assert.ok(jump);
  assert.ok(jump.length >= 36);
  const noGas = new GameModel(() => 0.5);
  noGas.start();
  noGas.speedMultiplier = 4;
  noGas.speed = CONFIG.maxSpeed;
  noGas.distance = jump.at + CONFIG.playerZ - 0.1;
  noGas.step(0.05, emptyControls());
  assert.equal(noGas.status, 'over');
  const released = new GameModel(() => 0.5);
  released.start();
  released.speedMultiplier = 4;
  released.speed = CONFIG.maxSpeed;
  released.distance = jump.at + CONFIG.playerZ - 0.1;
  released.step(0.05, { ...emptyControls(), accelerate: true });
  assert.equal(released.status, 'playing');
  released.step(0.05, emptyControls());
  assert.equal(released.status, 'over');
});

test('jump warnings arrive early and slow motion gives time to react', () => {
  const jump = JUMPS[0];
  assert.ok(jump);
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.speedMultiplier = 4;
  game.speed = CONFIG.maxSpeed;
  game.distance = jump.at + CONFIG.playerZ - 280;
  assert.equal(game.upcomingJump?.id, jump.id);
  assert.equal(game.slowMotion, false);
  game.distance = jump.at + CONFIG.playerZ - 100;
  assert.equal(game.slowMotion, true);
  const before = game.distance;
  game.step(0.05, { ...emptyControls(), accelerate: true });
  assert.ok(game.distance - before < CONFIG.maxSpeed * 4 * 0.05 * 0.6);
  assert.equal(game.status, 'playing');
});

test('a failed jump animates the fall before showing Game Over', () => {
  const jump = JUMPS[0];
  assert.ok(jump);
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = Infinity;
  game.pickupNext = Infinity;
  game.distance = jump.at + CONFIG.playerZ - 0.1;
  game.step(0.05, emptyControls());
  assert.equal(game.status, 'over');
  assert.equal(game.showGameOver, false);
  assert.ok(game.fallTimer > 0);
  assert.equal(game.fallProgress, 0);
  assert.equal(game.events.includes('over'), false);
  advance(game, 0.6);
  assert.ok(game.fallProgress > 0.4);
  assert.equal(game.showGameOver, false);
  advance(game, 0.7);
  assert.equal(game.showGameOver, true);
  assert.equal(game.fallProgress, 1);
  assert.ok(game.events.includes('over'));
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
