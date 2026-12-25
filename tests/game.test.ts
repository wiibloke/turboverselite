import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CONFIG } from '../src/config/game.ts';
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
  advance(game, 1, { ...emptyControls(), right: true });
  assert.ok(game.distance > 20);
  assert.ok(game.playerX > 5);
  advance(game, 2, { ...emptyControls(), left: true });
  assert.ok(game.playerX < -4);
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
  game.pickupTimer = 1000;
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
  game.pickupTimer = 1000;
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
  game.pickupTimer = 1000;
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
  game.pickupTimer = 1000;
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

test('finishes at 60 seconds, shows a physical line and awards distance points', () => {
  const game = new GameModel(() => 0.5);
  game.start();
  game.enemyTimer = 1000;
  game.pickupTimer = 1000;
  advance(game, 58);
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
    game.pickupTimer = 1000;
  }
  for (let i = 0; i < 120; i++) first.step(1 / 60, emptyControls());
  for (let i = 0; i < 60; i++) second.step(1 / 30, emptyControls());
  assert.ok(Math.abs(first.distance - second.distance) < 0.001);
  const pickup = first.pickups[0];
  assert.ok(pickup);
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
