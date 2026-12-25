import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
} from 'three';

export interface Car {
  group: Group;
  body: MeshStandardMaterial;
}

const geometries = {
  box: new BoxGeometry(1, 1, 1),
  wheel: new CylinderGeometry(0.43, 0.43, 0.34, 12),
  hub: new CylinderGeometry(0.22, 0.22, 0.36, 10),
};

function material(color: number, emissive = 0): MeshStandardMaterial {
  return new MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity: 0.7,
    roughness: 0.48,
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

function wedge(bottom: number, top: number, length: number): BufferGeometry {
  const z = length / 2;
  const vertices = [
    -bottom,
    0,
    -z,
    bottom,
    0,
    -z,
    bottom,
    0,
    z,
    -bottom,
    0,
    z,
    -top,
    0.65,
    -z * 0.55,
    top,
    0.65,
    -z * 0.55,
    top,
    0.65,
    z * 0.55,
    -top,
    0.65,
    z * 0.55,
  ];
  const indices = [
    0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2,
    3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7,
  ];
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function createCar(variant = 0, color = 0xff5b36): Car {
  const group = new Group();
  const body = material(color);
  const dark = material(0x132034);
  const glass = material(0x16475e, 0x103145);
  const trim = material(0xe9f5ee);
  const lamp = material(0xe9ffff, 0x75f8ff);
  const rear = material(0xff394f, 0xff1640);
  box(group, dark, 0, 0.48, 0, 1.9, 0.28, 3.6);
  box(group, body, 0, 0.72, 0, 2.1, 0.55, 3.65);
  box(group, body, 0, 1, -1.1, 2.15, 0.22, 1.35);
  box(group, body, 0, 0.99, 1.05, 2.04, 0.22, 1.35);
  const cabin = new Mesh(wedge(0.8, 0.6, 1.5), glass);
  cabin.position.set(0, 1.04, 0.05);
  cabin.castShadow = true;
  group.add(cabin);
  box(group, body, 0, 1.72, 0.08, 1.22, 0.12, 0.87);
  box(group, dark, 0, 0.64, -1.86, 1.52, 0.2, 0.16);
  box(group, trim, 0, 0.82, -1.88, 0.56, 0.08, 0.1);
  for (const side of [-1, 1]) {
    box(group, lamp, side * 0.72, 0.88, -1.84, 0.43, 0.15, 0.1);
    box(group, rear, side * 0.72, 0.83, 1.84, 0.45, 0.15, 0.1);
    box(group, body, side * 0.88, 1.17, 1.36, 0.16, 0.22, 0.23);
    for (const z of [-1.15, 1.15]) {
      const tire = new Mesh(geometries.wheel, dark);
      tire.rotation.z = Math.PI / 2;
      tire.position.set(side * 1.06, 0.48, z);
      tire.castShadow = true;
      group.add(tire);
      const hub = new Mesh(geometries.hub, trim);
      hub.rotation.z = Math.PI / 2;
      hub.position.set(side * 1.25, 0.48, z);
      group.add(hub);
    }
  }
  if (variant === 0) {
    box(group, dark, 0, 1.04, -0.8, 0.25, 0.025, 0.75);
    box(group, dark, 0, 1.04, 1.15, 0.25, 0.025, 0.8);
    box(group, body, 0, 1.32, 1.65, 2.25, 0.13, 0.38);
  } else if (variant === 1) {
    box(group, trim, 0, 1.1, -1.05, 0.36, 0.06, 1.1);
    box(group, trim, 0, 1.1, 1.15, 0.36, 0.06, 0.8);
    box(group, body, 0, 1.35, 1.65, 2.38, 0.15, 0.5);
  } else if (variant === 2) {
    box(group, dark, 0, 1.1, -1.05, 1.3, 0.06, 0.3);
    box(group, dark, 0, 1.1, 1.15, 1.3, 0.06, 0.3);
  } else {
    box(group, trim, 0, 1.01, -1.05, 0.15, 0.05, 1.12);
    box(group, trim, 0, 1.01, 1.1, 0.15, 0.05, 0.8);
  }
  return { group, body };
}
