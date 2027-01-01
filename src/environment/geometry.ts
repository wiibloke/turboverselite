import {
  BufferGeometry,
  Color,
  ConeGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
  SphereGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function organicNoise(x: number, y: number, z: number): number {
  return (
    Math.sin(x * 13.7 + y * 8.3 + z * 4.1) * 0.6 +
    Math.sin(x * 5.2 - y * 11.3 + z * 9.7) * 0.4
  );
}

export function pineGeometry(): ConeGeometry {
  const geometry = new ConeGeometry(1, 1.5, 14, 8);
  const positions = geometry.getAttribute('position');
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    const angle = Math.atan2(z, x);
    const tier = Math.max(0, (0.75 - y) / 1.5);
    const bough = Math.sin(tier * Math.PI * 6 - 0.7);
    const jagged = Math.sin(angle * 7 + tier * 4) * 0.11;
    const variation = 1 + bough * 0.17 * (1 - tier * 0.6) + jagged;
    positions.setXYZ(
      i,
      x * variation,
      y + (tier > 0.08 ? organicNoise(x, y, z) * 0.045 : 0),
      z * variation,
    );
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function shrubGeometry(): SphereGeometry {
  const geometry = new SphereGeometry(0.65, 10, 8);
  const positions = geometry.getAttribute('position');
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    const variation = 1 + organicNoise(x, y, z) * 0.14;
    positions.setXYZ(i, x * variation, y * variation, z * variation);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function stoneGeometry(): IcosahedronGeometry {
  const geometry = new IcosahedronGeometry(1, 1);
  const positions = geometry.getAttribute('position');
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    const variation = 1 + organicNoise(x, y, z) * 0.13;
    positions.setXYZ(i, x * variation, y * variation * 0.9, z * variation);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function sciFiMesaGeometry(seed: number): {
  body: BufferGeometry;
  rim: BufferGeometry;
} {
  const segments = 10;
  const outline = (index: number, scale = 1) => {
    const angle = (index / segments) * Math.PI * 2;
    const variation = 0.92 + Math.sin(index * 7.3 + seed * 2.1) * 0.08;
    return [
      Math.cos(angle) * scale * variation,
      Math.sin(angle) * scale * variation,
    ] as const;
  };
  const top = new Color(0x2d4963);
  const shelf = new Color(0x284669);
  const cliff = new Color(0x203b58);
  const lower = new Color(0x142a47);
  const positions: number[] = [];
  const colors: number[] = [];
  const triangle = (
    a: readonly [number, number, number],
    b: readonly [number, number, number],
    c: readonly [number, number, number],
    color: Color,
  ) => {
    positions.push(...a, ...b, ...c);
    for (let index = 0; index < 3; index++)
      colors.push(color.r, color.g, color.b);
  };
  const rings = [
    { y: 0, scale: 1 },
    { y: -0.36, scale: 1.08 },
    { y: -1.25, scale: 0.94 },
    { y: -3.15, scale: 0.66 },
    { y: -3.8, scale: 0.3 },
  ];
  const vertex = (index: number, ring: (typeof rings)[number]) => {
    const [x, z] = outline(index, ring.scale);
    return [x, ring.y, z] as const;
  };
  const rim: number[] = [];
  for (let index = 0; index < segments; index++) {
    const next = (index + 1) % segments;
    triangle(
      [0, 0.04, 0],
      vertex(next, rings[0]!),
      vertex(index, rings[0]!),
      top,
    );
    for (let layer = 0; layer < rings.length - 1; layer++) {
      const a = vertex(index, rings[layer]!);
      const b = vertex(next, rings[layer]!);
      const c = vertex(next, rings[layer + 1]!);
      const d = vertex(index, rings[layer + 1]!);
      const color = layer === 0 ? shelf : layer === 1 ? cliff : lower;
      triangle(a, b, d, color);
      triangle(b, c, d, color);
    }
    if (index === 1 || index === 2 || index === 3 || index === 7) {
      const [x, z] = outline(index, 1.08);
      const [nx, nz] = outline(next, 1.08);
      rim.push(
        x,
        -0.23,
        z,
        nx,
        -0.23,
        nz,
        x,
        -0.33,
        z,
        nx,
        -0.23,
        nz,
        nx,
        -0.33,
        nz,
        x,
        -0.33,
        z,
      );
    }
  }
  const body = new BufferGeometry();
  body.setAttribute('position', new Float32BufferAttribute(positions, 3));
  body.setAttribute('color', new Float32BufferAttribute(colors, 3));
  body.computeVertexNormals();
  const rimGeometry = new BufferGeometry();
  rimGeometry.setAttribute('position', new Float32BufferAttribute(rim, 3));
  rimGeometry.computeVertexNormals();
  return { body, rim: rimGeometry };
}

export function grassGeometry(): BufferGeometry {
  const vertices: number[] = [];
  const colors: number[] = [];
  for (const [index, angle] of [0, Math.PI / 3, (Math.PI * 2) / 3].entries()) {
    const cosine = Math.cos(angle);
    const sine = Math.sin(angle);
    const height = 0.7 - index * 0.08;
    const width = 0.16 - index * 0.025;
    const tipX = cosine * 0.1 - sine * 0.08;
    const tipZ = sine * 0.1 + cosine * 0.08;
    vertices.push(
      -cosine * width,
      0,
      -sine * width,
      cosine * width,
      0,
      sine * width,
      tipX,
      height,
      tipZ,
    );
    colors.push(0.45, 0.55, 0.4, 0.45, 0.55, 0.4, 0.9, 1, 0.75);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

// Four drooping, scalloped tiers with snow on the upper boughs. It fits the
// same unit cone bounds as pineGeometry so instance transforms stay valid.
export function frostPineGeometry(): BufferGeometry {
  const dark = new Color(0x1a3b3a);
  const mid = new Color(0x347268);
  const tip = new Color(0x6ba58e);
  const snow = new Color(0xf2f8ff);
  const color = new Color();
  const parts: BufferGeometry[] = [];
  for (let tier = 0; tier < 4; tier++) {
    const height = 0.72 - tier * 0.06;
    const radius = 1 - tier * 0.22;
    const baseY = -0.75 + tier * 0.4;
    const geometry = new ConeGeometry(radius, height, 20, 3, true);
    geometry.translate(0, baseY + height / 2, 0);
    const positions = geometry.getAttribute('position');
    const colors: number[] = [];
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const y = positions.getY(i);
      const z = positions.getZ(i);
      const local = (y - baseY) / height;
      const lower = 1 - local;
      const angle = Math.atan2(z, x);
      const scallop = 0.5 + 0.5 * Math.cos(angle * 9 + tier * 1.3);
      const spread = 1 + lower * lower * 0.2 * (scallop - 0.35);
      positions.setXYZ(
        i,
        x * spread,
        y - lower ** 3 * 0.12 * scallop,
        z * spread,
      );
      color.copy(dark).lerp(mid, 0.3 + 0.7 * local);
      color.lerp(tip, lower ** 2 * scallop * 0.55);
      const drift = 0.5 + 0.5 * Math.sin(angle * 3 + tier * 2.1);
      color.lerp(snow, clamp01((0.08 + 0.4 * local) * drift));
      colors.push(color.r, color.g, color.b);
    }
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    parts.push(geometry);
  }
  const merged = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  return merged ?? new ConeGeometry(1, 1.5, 14, 8);
}

// Multi-peak ridged mountain with rock and snow banding, normalised to a
// unit footprint and a peak height of 1.
export function frostMountainGeometry(): BufferGeometry {
  const rings = 28;
  const segments = 80;
  const height = (x: number, z: number) => {
    const radius = Math.hypot(x, z);
    if (radius >= 1) return 0;
    const falloff = (1 - radius * radius) ** 1.4;
    const peak = (cx: number, cz: number, width: number, weight: number) =>
      Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / width) * weight;
    const peaks =
      peak(0.12, -0.1, 0.08, 1) +
      peak(-0.35, 0.25, 0.06, 0.72) +
      peak(0.1, 0.45, 0.05, 0.55);
    const ridged =
      1 -
      Math.abs(
        Math.sin(x * 7 + z * 4) * 0.5 +
          Math.sin(z * 9 - x * 5) * 0.3 +
          Math.sin(x * 17 + z * 13) * 0.12,
      );
    return (
      falloff * ((0.25 + peaks * 0.95) * (0.72 + 0.28 * ridged)) +
      falloff * 0.05 * Math.sin(x * 23 + z * 19)
    );
  };
  const vertices = [0, height(0, 0), 0];
  const uv = [0.5, 0.5];
  const indices: number[] = [];
  for (let ring = 1; ring <= rings; ring++) {
    const radius = ring / rings;
    for (let segment = 0; segment < segments; segment++) {
      const angle = (segment / segments) * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      vertices.push(x, height(x, z), z);
      uv.push((x + 1) / 2, (z + 1) / 2);
    }
  }
  let peakHeight = 0;
  for (let i = 1; i < vertices.length; i += 3)
    peakHeight = Math.max(peakHeight, vertices[i]!);
  for (let i = 1; i < vertices.length; i += 3) vertices[i]! /= peakHeight;
  for (let segment = 0; segment < segments; segment++)
    indices.push(0, 1 + ((segment + 1) % segments), 1 + segment);
  for (let ring = 1; ring < rings; ring++) {
    for (let segment = 0; segment < segments; segment++) {
      const next = (segment + 1) % segments;
      const inner = 1 + (ring - 1) * segments + segment;
      const innerNext = 1 + (ring - 1) * segments + next;
      const outer = 1 + ring * segments + segment;
      const outerNext = 1 + ring * segments + next;
      indices.push(inner, innerNext, outer, innerNext, outerNext, outer);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const normals = geometry.getAttribute('normal');
  const forest = new Color(0x2f5149);
  const rock = new Color(0x6b7784);
  const snow = new Color(0xf4f9ff);
  const shade = new Color(0xa9c0d4);
  const ground = new Color(0x5f7987);
  const color = new Color();
  const colors: number[] = [];
  for (let i = 0; i < normals.count; i++) {
    const h = vertices[i * 3 + 1]!;
    const radius = Math.hypot(vertices[i * 3]!, vertices[i * 3 + 2]!);
    const slope = 1 - normals.getY(i);
    color.copy(forest).lerp(rock, clamp01((h - 0.12) * 3 + slope * 1.5));
    const snowLine = clamp01((h - 0.48 + slope * 0.8) * 5);
    color.lerp(snow, snowLine);
    color.lerp(shade, clamp01(slope * 1.4) * snowLine * 0.6);
    color.lerp(ground, clamp01((radius - 0.8) * 5));
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.computeBoundingSphere();
  return geometry;
}
