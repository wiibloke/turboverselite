import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CONFIG } from '../src/config/game.ts';
import { GameModel, emptyControls } from '../src/game/model.ts';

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
