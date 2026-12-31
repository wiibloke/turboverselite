import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tiltRoll } from '../src/input/touch.ts';

test('portrait gamma tilts right as positive roll', () => {
  assert.ok(Math.abs(tiltRoll(90, 0, 0)) < 1);
  assert.ok(tiltRoll(60, 30, 0) > 10);
  assert.ok(tiltRoll(60, -30, 0) < -10);
});

test('landscape wheel turn: clockwise is positive', () => {
  assert.ok(Math.abs(tiltRoll(0, -90, 90)) < 1);
  assert.ok(tiltRoll(30, -85, 90) > 25);
  assert.ok(tiltRoll(-30, -85, 90) < -25);
  assert.ok(tiltRoll(-30, 85, 270) > 25);
  assert.ok(tiltRoll(30, 85, 270) < -25);
});
