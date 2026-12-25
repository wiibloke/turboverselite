import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Mesh, PerspectiveCamera } from 'three';
import { createFoundationScene } from '../src/core/foundation-scene.ts';

test('creates an original procedural scene without browser APIs', () => {
  const { scene, camera } = createFoundationScene();
  const marker = scene.getObjectByName('foundation-marker');

  assert.ok(marker instanceof Mesh);
  assert.ok(marker.geometry.getAttribute('position').count > 0);
  assert.ok(camera instanceof PerspectiveCamera);
  assert.equal(camera.position.z, 5);
});

test('creates independent scenes and geometries', () => {
  const first = createFoundationScene();
  const second = createFoundationScene();

  assert.notEqual(first.scene, second.scene);
  assert.notEqual(
    first.scene.getObjectByName('foundation-marker'),
    second.scene.getObjectByName('foundation-marker'),
  );
});
