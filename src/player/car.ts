import {
  BoxGeometry,
  AdditiveBlending,
  BufferGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  PlaneGeometry,
  TorusGeometry,
} from 'three';
import { glowTexture, headlightTexture } from '../environment/textures.ts';
import type { Environment } from '../config/game.ts';

export interface Car {
  group: Group;
  body: MeshStandardMaterial;
  wheels: Group;
  headlights: Group;
  headlightMaterial: MeshBasicMaterial;
}

type Section = { z: number; width: number; bottom: number; top: number };

const geometries = {
  box: new BoxGeometry(1, 1, 1),
  wheel: new CylinderGeometry(0.43, 0.43, 0.34, 20),
  hub: new CylinderGeometry(0.22, 0.22, 0.08, 16),
  rim: new TorusGeometry(0.31, 0.065, 8, 24),
  spoke: new BoxGeometry(0.055, 0.32, 0.055),
  cap: new SphereGeometry(0.1, 10, 8),
  lamp: new SphereGeometry(1, 12, 8),
  glow: new PlaneGeometry(1, 1),
};
const glowMap = glowTexture();
const headlightMap = headlightTexture();

function material(
  color: number,
  emissive = 0,
  roughness = 0.48,
): MeshStandardMaterial {
  return new MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity: 0.7,
    roughness,
    metalness: 0.15,
  });
}

function box(
  parent: Group,
  mat: MeshStandardMaterial,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
): Mesh {
  const mesh = new Mesh(geometries.box, mat);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function loft(sections: Section[]): BufferGeometry {
  const vertices: number[] = [];
  const indices: number[] = [];
  for (const section of sections) {
    const { z, width, bottom, top } = section;
    const bevel = Math.min(0.16, (top - bottom) * 0.35);
    const points = [
      [-width * 0.78, bottom],
      [width * 0.78, bottom],
      [width, bottom + bevel],
      [width, top - bevel],
      [width * 0.78, top],
      [-width * 0.78, top],
      [-width, top - bevel],
      [-width, bottom + bevel],
    ];
    for (const [x, y] of points) vertices.push(x ?? 0, y ?? 0, z);
  }
  for (let ring = 0; ring < sections.length - 1; ring++) {
    for (let point = 0; point < 8; point++) {
      const next = (point + 1) % 8;
      const a = ring * 8 + point;
      const b = ring * 8 + next;
      const c = (ring + 1) * 8 + point;
      const d = (ring + 1) * 8 + next;
      indices.push(a, b, c, b, d, c);
    }
  }
  const end = (sections.length - 1) * 8;
  for (let i = 1; i < 7; i++) {
    indices.push(0, i + 1, i, end, end + i, end + i + 1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function addMesh(
  parent: Group,
  geometry: BufferGeometry,
  mat: MeshStandardMaterial,
): Mesh {
  const mesh = new Mesh(geometry, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function createCar(variant = 0, color = 0x173d60): Car {
  const group = new Group();
  const wheels = new Group();
  wheels.name = 'car-wheels';
  group.add(wheels);
  const headlights = new Group();
  headlights.name = 'car-headlights';
  headlights.visible = false;
  const headlightMaterial = new MeshBasicMaterial({
    color: 0xd8f4ff,
    map: headlightMap,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
  });
  group.add(headlights);
  const body = new MeshPhysicalMaterial({
    color,
    roughness: 0.22,
    metalness: 0.55,
    clearcoat: 0.8,
    clearcoatRoughness: 0.2,
  });
  const dark = material(0x111a29, 0, 0.7);
  const rubber = material(0x10131b, 0, 0.95);
  const glass = new MeshPhysicalMaterial({
    color: 0x173d52,
    roughness: 0.12,
    metalness: 0.4,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    emissive: 0x0a1d2b,
    emissiveIntensity: 0.35,
  });
  const trim = material(0xc8d8e3, 0, 0.25);
  const lamp = material(0xf0ffff, 0x8aefff, 0.18);
  const rear = material(0xff394f, 0xff1640, 0.25);
  const accent = material(
    variant === 1
      ? 0x74e5ff
      : variant === 2
        ? 0xffcf62
        : variant === 3
          ? 0xff6b45
          : 0x58eaff,
    0,
    0.35,
  );
  const underglow = new MeshBasicMaterial({
    color: variant === 0 ? 0x53e6ff : 0xff405f,
    map: glowMap,
    transparent: true,
    opacity: variant === 0 ? 0.18 : 0.3,
    depthWrite: false,
  });
  const glow = new Mesh(geometries.glow, underglow);
  glow.name = 'car-underglow';
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.08;
  glow.scale.set(variant === 0 ? 3.8 : 4.2, variant === 0 ? 5.8 : 6.2, 1);
  group.add(glow);

  box(group, dark, 0, 0.4, 0, 1.85, 0.18, 3.5);
  const shell = addMesh(
    group,
    loft([
      { z: -2.05, width: 0.72, bottom: 0.42, top: 0.72 },
      { z: -1.55, width: 1.02, bottom: 0.48, top: 1.02 },
      { z: -0.8, width: 1.08, bottom: 0.48, top: 1.08 },
      { z: 0.25, width: 1.04, bottom: 0.48, top: 1.06 },
      { z: 1.2, width: 1.1, bottom: 0.48, top: 1.08 },
      { z: 1.75, width: 0.98, bottom: 0.5, top: 0.96 },
      { z: 2.05, width: 0.8, bottom: 0.48, top: 0.82 },
    ]),
    body,
  );
  shell.name = 'car-body';
  const cabin = addMesh(
    group,
    loft([
      { z: -0.78, width: 0.78, bottom: 1.02, top: 1.08 },
      { z: -0.3, width: 0.61, bottom: 1.08, top: 1.62 },
      { z: 0.4, width: 0.58, bottom: 1.08, top: 1.62 },
      { z: 0.83, width: 0.76, bottom: 1.02, top: 1.08 },
    ]),
    glass,
  );
  cabin.name = 'car-cabin';
  addMesh(
    group,
    loft([
      { z: -0.25, width: 0.62, bottom: 1.58, top: 1.68 },
      { z: 0.08, width: 0.64, bottom: 1.6, top: 1.71 },
      { z: 0.42, width: 0.6, bottom: 1.58, top: 1.66 },
    ]),
    body,
  );

  for (const side of [-1, 1]) {
    const head = new Mesh(geometries.lamp, lamp);
    head.position.set(side * 0.68, 0.85, -1.82);
    head.scale.set(0.29, 0.12, 0.13);
    head.rotation.y = side * -0.15;
    group.add(head);
    const beam = new Mesh(
      geometries.glow,
      new MeshBasicMaterial({
        color: 0x8aefff,
        map: glowMap,
        transparent: true,
        opacity: 0.25,
        depthWrite: false,
      }),
    );
    beam.rotation.x = -Math.PI / 2;
    beam.position.set(side * 0.68, 0.18, -2.1);
    beam.scale.set(1.1, 1.6, 1);
    group.add(beam);
    const headlight = new Mesh(geometries.glow, headlightMaterial);
    headlight.rotation.x = -Math.PI / 2;
    headlight.position.set(side * 0.68, 0.13, -8);
    headlight.scale.set(2.6, 12, 1);
    headlights.add(headlight);
    const tail = new Mesh(geometries.lamp, rear);
    tail.position.set(side * 0.67, 0.82, 1.83);
    tail.scale.set(0.3, 0.1, 0.1);
    group.add(tail);
    box(group, dark, side * 0.65, 0.58, -1.91, 0.42, 0.17, 0.08);
    box(group, trim, side * 0.86, 1.05, 0.1, 0.09, 0.08, 0.65);
    box(group, dark, side * 0.87, 0.6, 0.05, 0.08, 0.08, 1.3);
    box(group, dark, side * 1.02, 0.46, 0.15, 0.18, 0.12, 2.3);
    box(group, accent, side * 1.06, 0.5, 0.15, 0.04, 0.04, 2.1);
    const intake = box(group, dark, side * 0.96, 0.72, 0.65, 0.08, 0.25, 0.65);
    intake.rotation.z = side * -0.18;
    const lightStrip = box(
      group,
      lamp,
      side * 0.68,
      0.87,
      -1.86,
      0.42,
      0.045,
      0.08,
    );
    lightStrip.rotation.y = side * -0.2;
    const mirror = new Mesh(geometries.cap, body);
    mirror.position.set(side * 1.04, 1.12, -0.48);
    mirror.scale.set(1.5, 0.65, 1);
    group.add(mirror);
    for (const z of [-1.15, 1.15]) {
      const wheel = new Group();
      wheel.name = `car-wheel-${side < 0 ? 'left' : 'right'}-${z < 0 ? 'front' : 'rear'}`;
      wheels.add(wheel);
      const tire = new Mesh(geometries.wheel, rubber);
      tire.rotation.z = Math.PI / 2;
      tire.position.set(side * 1.06, 0.48, z);
      tire.castShadow = true;
      wheel.add(tire);
      const rim = new Mesh(geometries.rim, dark);
      rim.rotation.y = Math.PI / 2;
      rim.position.set(side * 1.25, 0.48, z);
      wheel.add(rim);
      const hub = new Mesh(geometries.hub, trim);
      hub.rotation.z = Math.PI / 2;
      hub.position.set(side * 1.28, 0.48, z);
      wheel.add(hub);
      for (let i = 0; i < 5; i++) {
        const spoke = new Mesh(geometries.spoke, trim);
        const angle = (i / 5) * Math.PI * 2;
        spoke.position.set(
          side * 1.33,
          0.48 + Math.cos(angle) * 0.13,
          z + Math.sin(angle) * 0.13,
        );
        spoke.rotation.x = -angle;
        wheel.add(spoke);
      }
      const cap = new Mesh(geometries.cap, dark);
      cap.position.set(side * 1.35, 0.48, z);
      cap.scale.x = 0.45;
      wheel.add(cap);
      box(wheel, rear, side * 1.22, 0.48, z + 0.18, 0.08, 0.18, 0.12);
    }
  }
  box(group, dark, 0, 0.56, -1.93, 0.65, 0.13, 0.1);
  box(group, trim, 0, 0.78, -1.93, 0.42, 0.045, 0.08);
  box(group, dark, 0, 0.62, 1.92, 1.2, 0.17, 0.1);
  box(group, dark, 0, 0.38, -2.02, 1.65, 0.12, 0.28);
  box(group, accent, 0, 0.4, -2.15, 1.5, 0.04, 0.08);
  box(group, dark, 0, 0.4, 2.02, 1.65, 0.14, 0.28);
  for (const side of [-1, 1])
    box(group, dark, side * 0.45, 0.42, 2.08, 0.18, 0.18, 0.3);
  if (variant === 0) {
    box(group, accent, 0, 1.08, -1.03, 0.23, 0.025, 0.75);
    box(group, accent, 0, 1.06, 1.18, 0.23, 0.025, 0.75);
  } else if (variant === 1) {
    for (const side of [-1, 1]) {
      box(group, accent, side * 0.23, 1.08, -1.03, 0.13, 0.025, 0.78);
      box(group, accent, side * 0.23, 1.06, 1.18, 0.13, 0.025, 0.75);
    }
  } else if (variant === 2) {
    box(group, accent, 0, 1.08, -1.03, 1.15, 0.025, 0.3);
    box(group, accent, 0, 1.06, 1.18, 1.15, 0.025, 0.3);
  } else {
    box(group, trim, 0, 1.08, -1.03, 0.13, 0.025, 0.8);
    box(group, trim, 0, 1.06, 1.18, 0.13, 0.025, 0.75);
  }
  if (variant !== 2) {
    for (const side of [-1, 1])
      box(group, dark, side * 0.72, 1.16, 1.62, 0.12, 0.3, 0.15);
    box(group, body, 0, 1.32, 1.66, 2.15, 0.13, 0.38);
    box(group, dark, 0, 1.39, 1.66, 2.2, 0.035, 0.4);
  }
  return { group, body, wheels, headlights, headlightMaterial };
}

export function setCarEnvironment(car: Car, environment: Environment): void {
  car.wheels.visible = environment !== 'sci-fi';
}

export function setCarLighting(car: Car, strength: number): void {
  car.headlights.visible = strength > 0.05;
  car.headlightMaterial.opacity = Math.min(0.9, strength * 0.85);
  const length = 8 + strength * 14;
  for (const beam of car.headlights.children) {
    beam.position.z = -2 - length / 2;
    beam.scale.set(3.2, length, 1);
  }
}
