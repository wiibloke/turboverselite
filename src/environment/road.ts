import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  OctahedronGeometry,
  PlaneGeometry,
  AdditiveBlending,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  JUMPS,
  JUNCTIONS,
  LEVEL_THEMES,
  CONFIG,
  SPLIT_TRANSITION,
  splitSchedule,
  splitProfile,
  splitRibbonGeometry,
  breakerLevel,
  breakerEntry,
  breakerPickupLane,
  splitClearance,
  featureKind,
  featureWorld,
  groundHeight,
  mainRoadBlend,
  shoreProfile,
  sceneryOffset,
  roadsideClear,
  junctionAt,
  junctionSchedule,
  junctionTransition,
  junctionRoute,
  roadPoint,
  roadWidth,
  tunnelSkyOccluded,
  type Environment,
  type Jump,
  type RoadPatch,
  type LevelTheme,
  type RoadObstacle,
  type Terrain,
} from '../config/game.ts';
import { spaceRamp, spaceRampHeight } from '../game/space.ts';
import { WeatherVisual } from './weather.ts';
import {
  edgeBloomTexture,
  glowTexture,
  dashMaskTexture,
  shadowTexture,
  sciFiRoadEmissionTexture,
  surfaceTexture,
  markingTexture,
  foliageTexture,
  tunnelStoneTexture,
} from './textures.ts';
import {
  grassGeometry,
  pineGeometry,
  frostPineGeometry,
  frostMountainGeometry,
  shrubGeometry,
  stoneGeometry,
} from './geometry.ts';

interface Strip {
  mesh: Mesh;
  z: number;
  depth?: number;
}

const GROUND_SIZE = 500;
const PATCH_KINDS = ['gravel', 'snow', 'water', 'sand'] as const;

function mergeSceneryParts(parent: Group, exclude?: Mesh): void {
  const batches = new Map<MeshStandardMaterial | MeshBasicMaterial, Mesh[]>();
  for (const child of parent.children) {
    if (
      !(child instanceof Mesh) ||
      child.name ||
      child === exclude ||
      !(
        child.material instanceof MeshStandardMaterial ||
        child.material instanceof MeshBasicMaterial
      )
    )
      continue;
    const batch = batches.get(child.material) ?? [];
    batch.push(child);
    batches.set(child.material, batch);
  }
  for (const [material, meshes] of batches) {
    if (meshes.length < 2) continue;
    const parts = meshes.map((mesh) => {
      mesh.updateMatrix();
      return mesh.geometry.clone().applyMatrix4(mesh.matrix);
    });
    const geometry = mergeGeometries(parts, false);
    for (const part of parts) part.dispose();
    if (!geometry) continue;
    const merged = new Mesh(geometry, material);
    merged.castShadow = meshes.some((mesh) => mesh.castShadow);
    merged.receiveShadow = meshes.some((mesh) => mesh.receiveShadow);
    parent.add(merged);
    for (const mesh of meshes) parent.remove(mesh);
  }
}

function updateBarrierRibbon(
  mesh: Mesh,
  at: number,
  length: number,
  level: number,
  bend: number,
  side: number,
  edge: number,
  width: number,
  reference: number,
  cap = false,
  environment: Environment = 'real',
): void {
  const positions = mesh.geometry.getAttribute('position');
  const uv = mesh.geometry.getAttribute('uv');
  const segments = positions.count / 2 - 1;
  const origin = roadPoint(at, reference, bend, level);
  for (let i = 0; i <= segments; i++) {
    const world = at + (i / segments) * length;
    const track = splitProfile(world, level, side, environment);
    const branch = splitRibbonGeometry(world, level, side, width);
    const fade =
      edge === side
        ? Math.min(1, track.blend / 0.3)
        : Math.min(1, Math.max(0, (track.blend - 0.15) / 0.25));
    const offset = branch.offset + edge * (branch.width / 2 - 0.1);
    const point = roadPoint(world, reference, bend, level, offset);
    const top = track.height + 0.05 + 0.7 * fade;
    const cosine = Math.cos(point.heading);
    const sine = Math.sin(point.heading);
    if (cap) {
      positions.setXYZ(
        i * 2,
        point.x - origin.x - 0.09 * cosine,
        top,
        point.z + 0.09 * sine,
      );
      positions.setXYZ(
        i * 2 + 1,
        point.x - origin.x + 0.09 * cosine,
        top,
        point.z - 0.09 * sine,
      );
    } else {
      positions.setXYZ(i * 2, point.x - origin.x, track.height + 0.05, point.z);
      positions.setXYZ(i * 2 + 1, point.x - origin.x, top, point.z);
    }
    uv.setXY(i * 2, 0, world / 20);
    uv.setXY(i * 2 + 1, 1, world / 20);
  }
  positions.needsUpdate = true;
  uv.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
  if (mesh.frustumCulled) mesh.geometry.computeBoundingSphere();
}

function updateShoreRibbon(
  mesh: Mesh,
  at: number,
  length: number,
  bend: number,
  level: number,
  reference: number,
  kind: 'water' | 'beach',
): void {
  const positions = mesh.geometry.getAttribute('position');
  const segments = positions.count / 2 - 1;
  const origin = roadPoint(at, reference, bend, level);
  for (let i = 0; i <= segments; i++) {
    const world = at + (i / segments) * length;
    const point = roadPoint(world, reference, bend, level);
    const shore = shoreProfile(world, level);
    const width =
      (kind === 'water' ? 12 + (level % 3) * 3 : 5) *
      (kind === 'water' ? shore.water : shore.beach);
    const edge = roadWidth(world) / 2 + (kind === 'water' ? 6 : 3);
    const center = -edge - width / 2;
    const cosine = Math.cos(point.heading);
    const sine = Math.sin(point.heading);
    positions.setXYZ(
      i * 2,
      point.x - origin.x + (center - width / 2) * cosine,
      groundHeight(world, level) + (kind === 'water' ? 0.04 : 0.1),
      point.z - origin.z - (center - width / 2) * sine,
    );
    positions.setXYZ(
      i * 2 + 1,
      point.x - origin.x + (center + width / 2) * cosine,
      groundHeight(world, level) + (kind === 'water' ? 0.04 : 0.1),
      point.z - origin.z - (center + width / 2) * sine,
    );
  }
  positions.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
  if (mesh.frustumCulled) mesh.geometry.computeBoundingSphere();
}

function ribbon(segments = 20): BufferGeometry {
  const positions = new Float32BufferAttribute((segments + 1) * 6, 3);
  const normals = new Float32BufferAttribute((segments + 1) * 6, 3);
  const uv = new Float32BufferAttribute((segments + 1) * 4, 2);
  const indices: number[] = [];
  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  for (let i = 0; i <= segments; i++) {
    normals.setXYZ(i * 2, 0, 1, 0);
    normals.setXYZ(i * 2 + 1, 0, 1, 0);
    uv.setXY(i * 2, 0, (i / segments) * 3);
    uv.setXY(i * 2 + 1, 1, (i / segments) * 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', positions);
  geometry.setAttribute('normal', normals);
  geometry.setAttribute('uv', uv);
  geometry.setIndex(indices);
  return geometry;
}

function updateRoadRibbon(
  mesh: Mesh,
  start: number,
  end: number,
  reference: number,
  bend: number,
  level: number,
  origin: number,
  offset: (world: number) => number,
  width: (world: number) => number,
  y: number,
): void {
  const geometry = mesh.geometry;
  const positions = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  const roadWorld = geometry.getAttribute('roadWorld');
  const segments = positions.count / 2 - 1;
  for (let i = 0; i <= segments; i++) {
    const world = start + (i / segments) * (end - start);
    const point = roadPoint(world, reference, bend, level);
    const center = offset(world);
    const half = width(world) / 2;
    const cosine = Math.cos(point.heading);
    const sine = Math.sin(point.heading);
    positions.setXYZ(
      i * 2,
      point.x - origin + (center - half) * cosine,
      y,
      point.z - (center - half) * sine,
    );
    positions.setXYZ(
      i * 2 + 1,
      point.x - origin + (center + half) * cosine,
      y,
      point.z - (center + half) * sine,
    );
    uv.setXY(i * 2, 0, world / 110);
    uv.setXY(i * 2 + 1, 1, world / 110);
    if (roadWorld) {
      roadWorld.setX(i * 2, world);
      roadWorld.setX(i * 2 + 1, world);
    }
  }
  positions.needsUpdate = true;
  uv.needsUpdate = true;
  if (roadWorld) roadWorld.needsUpdate = true;
  if (mesh.frustumCulled) geometry.computeBoundingSphere();
}

function setRoadPatch(mesh: Mesh, patch: RoadPatch): void {
  const range = mesh.geometry.getAttribute('roadPatch');
  const kind = mesh.geometry.getAttribute('roadKind');
  const fade = Math.min(8, patch.length / 4);
  for (let i = 0; i < range.count; i++) {
    range.setXYZW(
      i,
      patch.at,
      patch.at + patch.length,
      patch.fadeStart === false ? 0 : fade,
      fade,
    );
    kind.setX(i, PATCH_KINDS.indexOf(patch.kind));
  }
  range.needsUpdate = true;
  kind.needsUpdate = true;
}

function updateRibbon(
  mesh: Mesh,
  at: number,
  length: number,
  bend: number,
  width: number,
  offset: number,
  y: number,
  level = 1,
  reference = at,
): void {
  const geometry = mesh.geometry;
  const positions = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  const segments = positions.count / 2 - 1;
  const origin = roadPoint(at, reference, bend, level);
  for (let i = 0; i <= segments; i++) {
    const world = at + (i / segments) * length;
    const point = roadPoint(world, reference, bend, level);
    const center = (offset * roadWidth(world)) / 2;
    const half = (width * roadWidth(world)) / 2;
    const cosine = Math.cos(point.heading);
    const sine = Math.sin(point.heading);
    positions.setXYZ(
      i * 2,
      point.x - origin.x + (center - half) * cosine,
      y,
      point.z - origin.z - (center - half) * sine,
    );
    positions.setXYZ(
      i * 2 + 1,
      point.x - origin.x + (center + half) * cosine,
      y,
      point.z - origin.z - (center + half) * sine,
    );
    uv.setXY(i * 2, 0, i / segments);
    uv.setXY(i * 2 + 1, 1, i / segments);
  }
  positions.needsUpdate = true;
  uv.needsUpdate = true;
  if (mesh.frustumCulled) geometry.computeBoundingSphere();
}

function updateRampRibbon(
  mesh: Mesh,
  at: number,
  length: number,
  bend: number,
  level: number,
  reference: number,
  origin: { x: number; z: number },
): void {
  const positions = mesh.geometry.getAttribute('position');
  const uv = mesh.geometry.getAttribute('uv');
  const segments = positions.count / 2 - 1;
  for (let i = 0; i <= segments; i++) {
    const progress = i / segments;
    const world = at + progress * length;
    const point = roadPoint(world, reference, bend, level);
    const half = roadWidth(world) / 2;
    const cosine = Math.cos(point.heading);
    const sine = Math.sin(point.heading);
    const rise = Math.sin((progress * Math.PI) / 2);
    const y = 0.04 + rise * 0.28;
    positions.setXYZ(
      i * 2,
      point.x - origin.x - half * cosine,
      y,
      point.z - origin.z + half * sine,
    );
    positions.setXYZ(
      i * 2 + 1,
      point.x - origin.x + half * cosine,
      y,
      point.z - origin.z - half * sine,
    );
    uv.setXY(i * 2, 0, progress);
    uv.setXY(i * 2 + 1, 1, progress);
  }
  positions.needsUpdate = true;
  uv.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
  if (mesh.frustumCulled) mesh.geometry.computeBoundingSphere();
}

function visibilityFade(z: number): number {
  return Math.min(1, Math.max(0, (z + 150) / 18), Math.max(0, (28 - z) / 12));
}

export function hillVisibility(z: number): number {
  return Math.min(1, Math.max(0, (-z - 20) / 25));
}

function updateSplitRibbon(
  mesh: Mesh,
  at: number,
  length: number,
  level: number,
  bend: number,
  side: number,
  width: number,
  offset = 0,
  y = 0,
  reference = at,
  branchWidth = width,
  environment: Environment = 'real',
): void {
  const positions = mesh.geometry.getAttribute('position');
  const uv = mesh.geometry.getAttribute('uv');
  const segments = positions.count / 2 - 1;
  const origin = roadPoint(at, reference, bend, level);
  const ramp =
    environment === 'sci-fi'
      ? spaceRamp(level, splitSchedule(level))
      : undefined;
  for (let i = 0; i <= segments; i++) {
    const world = at + (i / segments) * length;
    const track = splitProfile(world, level, side, environment);
    const rampHeight = ramp ? spaceRampHeight(world, ramp.at) : 0;
    const point = roadPoint(world, reference, bend, level);
    const branch = splitRibbonGeometry(world, level, side, branchWidth);
    const center = branch.offset + offset * (branch.width / branchWidth);
    const ribbonWidth = width === branchWidth ? branch.width : width;
    const cosine = Math.cos(point.heading);
    const sine = Math.sin(point.heading);
    positions.setXYZ(
      i * 2,
      point.x - origin.x + (center - ribbonWidth / 2) * cosine,
      track.height + y + rampHeight,
      point.z - (center - ribbonWidth / 2) * sine,
    );
    positions.setXYZ(
      i * 2 + 1,
      point.x - origin.x + (center + ribbonWidth / 2) * cosine,
      track.height + y + rampHeight,
      point.z - (center + ribbonWidth / 2) * sine,
    );
    uv.setXY(i * 2, 0, world / 110);
    uv.setXY(i * 2 + 1, 1, world / 110);
  }
  positions.needsUpdate = true;
  uv.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
  if (mesh.frustumCulled) mesh.geometry.computeBoundingSphere();
}

function updateTunnelRibbon(
  mesh: Mesh,
  at: number,
  length: number,
  level: number,
  bend: number,
  side: number,
  width: number,
  reference: number,
  edge: number,
  bottom: number,
  top: number,
): void {
  const positions = mesh.geometry.getAttribute('position');
  const uv = mesh.geometry.getAttribute('uv');
  const segments = positions.count / 2 - 1;
  const origin = roadPoint(at, reference, bend, level);
  for (let index = 0; index <= segments; index++) {
    const world = at + (index / segments) * length;
    const track = splitProfile(world, level, side, 'real');
    const branch = splitRibbonGeometry(world, level, side, width);
    const left =
      edge === 0 ? -branch.width / 2 : edge * (branch.width / 2 - 0.05);
    const right = edge === 0 ? branch.width / 2 : left;
    const a = roadPoint(world, reference, bend, level, branch.offset + left);
    const b = roadPoint(world, reference, bend, level, branch.offset + right);
    positions.setXYZ(index * 2, a.x - origin.x, track.height + bottom, a.z);
    positions.setXYZ(index * 2 + 1, b.x - origin.x, track.height + top, b.z);
    uv.setXY(index * 2, 0, world / 6);
    uv.setXY(index * 2 + 1, 1, world / 6);
  }
  positions.needsUpdate = true;
  uv.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
  if (mesh.frustumCulled) mesh.geometry.computeBoundingSphere();
}

function bonusRoadSign(side: number): Mesh {
  let map: CanvasTexture | undefined;
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const context = canvas.getContext('2d');
    if (context) {
      context.fillStyle = '#101b28';
      context.fillRect(0, 0, 512, 256);
      context.strokeStyle = '#ff9d35';
      context.lineWidth = 12;
      context.strokeRect(8, 8, 496, 240);
      context.strokeStyle = '#63e4a4';
      context.lineWidth = 4;
      context.strokeRect(20, 20, 472, 216);
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.font = '900 82px system-ui, sans-serif';
      context.fillStyle = '#fff0a1';
      context.fillText('BONUS!', 256, 79);
      context.font = '800 39px system-ui, sans-serif';
      context.fillStyle = '#e8fffa';
      context.fillText('TUNNEL BREAKER', 256, 148);
      context.strokeStyle = '#63e4a4';
      context.lineWidth = 9;
      context.lineCap = 'round';
      context.lineJoin = 'round';
      const x = side < 0 ? 184 : 328;
      context.beginPath();
      context.moveTo(256, 202);
      context.lineTo(x, 202);
      context.moveTo(x + (side < 0 ? 18 : -18), 184);
      context.lineTo(x, 202);
      context.lineTo(x + (side < 0 ? 18 : -18), 220);
      context.stroke();
      map = new CanvasTexture(canvas);
      map.colorSpace = SRGBColorSpace;
    }
  }
  const material = new MeshBasicMaterial({
    color: map ? 0xffffff : 0xff9d35,
    map: map ?? null,
    toneMapped: false,
    fog: false,
  });
  const mesh = new Mesh(new PlaneGeometry(3.4, 1.7), material);
  mesh.name = 'tunnel-bonus-sign';
  mesh.userData.label = 'BONUS! TUNNEL BREAKER';
  return mesh;
}

const HILL_ROWS = 40;
const HILL_COLUMNS = 12;
const HILL_CAP_VERTICES = 28;
const HILL_SPREAD = 15;
const HILL_CROWN = 3.6;

function tunnelHillGeometry(): BufferGeometry {
  const body = (HILL_ROWS + 1) * HILL_COLUMNS;
  const total = body + HILL_CAP_VERTICES * 2;
  const indices: number[] = [];
  for (let row = 0; row < HILL_ROWS; row++)
    for (let column = 0; column < HILL_COLUMNS - 1; column++) {
      const a = row * HILL_COLUMNS + column;
      const b = a + HILL_COLUMNS;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  for (let cap = 0; cap < 2; cap++) {
    const first = body + cap * HILL_CAP_VERTICES;
    for (let pair = 0; pair < 11; pair++) {
      if (pair === 5) continue;
      const a = first + pair * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const top = first + 24;
    indices.push(top, top + 1, top + 2, top + 1, top + 3, top + 2);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(total * 3, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(total * 3, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(total * 2, 2));
  geometry.setIndex(indices);
  return geometry;
}

function updateTunnelHill(
  mesh: Mesh,
  at: number,
  length: number,
  level: number,
  bend: number,
  side: number,
  width: number,
  reference: number,
): void {
  const positions = mesh.geometry.getAttribute('position');
  const uv = mesh.geometry.getAttribute('uv');
  const origin = roadPoint(at, reference, bend, level);
  const body = (HILL_ROWS + 1) * HILL_COLUMNS;
  for (let row = 0; row <= HILL_ROWS; row++) {
    const world = at + (row / HILL_ROWS) * length;
    const track = splitProfile(world, level, side, 'real');
    const branch = splitRibbonGeometry(world, level, side, width);
    const half = branch.width / 2;
    const base = groundHeight(world, level) - 0.5;
    const roof = track.height + CONFIG.tunnelHeight;
    const crest = roof + HILL_CROWN + Math.sin(world * 0.045) * 1;
    const cap = row === 0 ? 0 : row === HILL_ROWS ? 1 : -1;
    const capOffset = body + cap * HILL_CAP_VERTICES;
    for (let column = 0; column < HILL_COLUMNS; column++) {
      const left = column < HILL_COLUMNS / 2;
      const t = (left ? HILL_COLUMNS / 2 - 1 - column : column - 6) / 5;
      const x = (left ? -1 : 1) * (half + HILL_SPREAD * t);
      const y = base + (crest - base) * (1 - t * t);
      const point = roadPoint(world, reference, bend, level, branch.offset + x);
      const px = point.x - origin.x;
      const u = (x + 20) / 8;
      const vertex = row * HILL_COLUMNS + column;
      positions.setXYZ(vertex, px, y, point.z);
      uv.setXY(vertex, u, world / 8);
      if (cap < 0) continue;
      const slot = capOffset + column * 2;
      positions.setXYZ(slot, px, y, point.z);
      positions.setXYZ(slot + 1, px, base, point.z);
      uv.setXY(slot, u, y / 8);
      uv.setXY(slot + 1, u, base / 8);
      if (t === 0) {
        const top = capOffset + 24 + (left ? 0 : 1);
        positions.setXYZ(top, px, y, point.z);
        positions.setXYZ(top + 2, px, roof, point.z);
        uv.setXY(top, u, y / 8);
        uv.setXY(top + 2, u, roof / 8);
      }
    }
  }
  positions.needsUpdate = true;
  uv.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
}

function sign(text: string, color: number): Mesh {
  let map: CanvasTexture | undefined;
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 80;
    const context = canvas.getContext('2d');
    if (context) {
      context.fillStyle = '#101b32';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.strokeStyle = `#${color.toString(16).padStart(6, '0')}`;
      context.lineWidth = 6;
      context.strokeRect(3, 3, canvas.width - 6, canvas.height - 6);
      context.fillStyle = '#ffffff';
      context.font = `bold ${text.length > 8 ? 30 : 42}px sans-serif`;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(text, canvas.width / 2, canvas.height / 2);
      map = new CanvasTexture(canvas);
    }
  }
  const material = new MeshBasicMaterial({
    color: map ? 0xffffff : color,
    map: map ?? null,
    side: DoubleSide,
  });
  const mesh = new Mesh(new PlaneGeometry(4.2, 1.3), material);
  return mesh;
}

function worldSign(target: Environment): Mesh {
  let map: CanvasTexture | undefined;
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 160;
    const context = canvas.getContext('2d');
    if (context) {
      const sciFi = target === 'sci-fi';
      const gradient = context.createLinearGradient(0, 0, 0, canvas.height);
      gradient.addColorStop(0, sciFi ? '#10284b' : '#785334');
      gradient.addColorStop(1, sciFi ? '#050b1d' : '#302012');
      context.fillStyle = gradient;
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.strokeStyle = sciFi ? '#69efff' : '#c79a57';
      context.lineWidth = 8;
      context.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);
      if (sciFi) {
        context.strokeStyle = '#a16cff';
        context.lineWidth = 2;
        for (const y of [22, 138]) {
          context.beginPath();
          context.moveTo(18, y);
          context.lineTo(110, y);
          context.lineTo(130, y + (y < 80 ? 10 : -10));
          context.moveTo(382, y + (y < 80 ? 10 : -10));
          context.lineTo(402, y);
          context.lineTo(494, y);
          context.stroke();
        }
      } else {
        context.strokeStyle = '#b78a4a55';
        context.lineWidth = 2;
        for (const y of [28, 52, 108, 132]) {
          context.beginPath();
          context.moveTo(14, y);
          context.bezierCurveTo(150, y - 8, 330, y + 8, 498, y);
          context.stroke();
        }
      }
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.font = sciFi
        ? '900 104px system-ui, sans-serif'
        : '900 104px Georgia, serif';
      context.lineJoin = 'round';
      context.lineWidth = 8;
      context.strokeStyle = sciFi ? '#071326' : '#21150d';
      context.shadowColor = sciFi ? '#55eaff' : '#120b06';
      context.shadowBlur = sciFi ? 22 : 5;
      context.strokeText(sciFi ? 'SCI-FI' : 'REAL', 256, 86);
      context.fillStyle = sciFi ? '#a5fbff' : '#ffe4a3';
      context.fillText(sciFi ? 'SCI-FI' : 'REAL', 256, 86);
      map = new CanvasTexture(canvas);
    }
  }
  const material = new MeshBasicMaterial({
    color: map ? 0xffffff : target === 'sci-fi' ? 0x69efff : 0xc79a57,
    map: map ?? null,
    side: DoubleSide,
    toneMapped: false,
  });
  return new Mesh(new PlaneGeometry(8, 2.5), material);
}

function terrainHill(): BufferGeometry {
  const rings = 12;
  const segments = 48;
  const vertices = [0, 0.85, 0];
  const uv = [0.5, 0.5];
  const indices: number[] = [];
  for (let ring = 1; ring <= rings; ring++) {
    const radius = ring / rings;
    for (let segment = 0; segment < segments; segment++) {
      const angle = (segment / segments) * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const mound = Math.max(0, 1 - radius * radius) ** 1.3;
      const ridge =
        Math.sin(x * 8 + z * 5) * 0.08 + Math.cos(z * 11 - x * 3) * 0.04;
      const shoulder = Math.sin(x * 4 - z * 3) * 0.15;
      vertices.push(x, mound * (0.85 + ridge + shoulder), z);
      uv.push((x + 1) / 2, (z + 1) / 2);
    }
  }
  for (let segment = 0; segment < segments; segment++) {
    const current = 1 + segment;
    const next = 1 + ((segment + 1) % segments);
    indices.push(0, next, current);
  }
  for (let ring = 1; ring < rings; ring++) {
    for (let segment = 0; segment < segments; segment++) {
      const inner = 1 + (ring - 1) * segments + segment;
      const innerNext = 1 + (ring - 1) * segments + ((segment + 1) % segments);
      const outer = 1 + ring * segments + segment;
      const outerNext = 1 + ring * segments + ((segment + 1) % segments);
      indices.push(inner, innerNext, outer, innerNext, outerNext, outer);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

function terrainPair(surface: Terrain) {
  const ground = surfaceTexture(surface);
  const hill = ground.clone();
  ground.repeat.set(12, 12);
  hill.repeat.set(3, 3);
  return { ground, hill };
}

export function roadSegment(
  world: number,
  depth: number,
  jumps: readonly Jump[],
): { center: number; depth: number } | undefined {
  let start = world - depth / 2;
  let end = world + depth / 2;
  for (const jump of jumps) {
    const gapEnd = jump.at + jump.length;
    if (end <= jump.at || start >= gapEnd) continue;
    if (start >= jump.at && end <= gapEnd) return undefined;
    if (start < jump.at && end > gapEnd) return undefined;
    if (start < jump.at) end = jump.at - 0.001;
    else start = gapEnd + 0.001;
  }

  return end > start
    ? { center: (start + end) / 2, depth: end - start }
    : undefined;
}

export function roadSurfaceSegment(
  world: number,
  depth: number,
  jumps: readonly Jump[],
  level: number,
  zones = splitSchedule(level),
): { center: number; depth: number } | undefined {
  const segment = roadSegment(world, depth, jumps);
  if (!segment) return undefined;
  let start = segment.center - segment.depth / 2;
  let end = segment.center + segment.depth / 2;
  for (const zone of zones) {
    const entry = zone.at - SPLIT_TRANSITION;
    const exit = zone.at + zone.length + SPLIT_TRANSITION;
    if (end <= entry || start >= exit) continue;
    if (start < entry) end = entry;
    else if (end > exit) start = exit;
    else return undefined;
  }
  return end - start > 0.05
    ? { center: (start + end) / 2, depth: end - start }
    : undefined;
}

export function roadScrollDistance(
  previousScroll: number,
  previousDistance: number,
  distance: number,
  lastStep: number,
): number {
  const delta = distance - previousDistance;
  return previousScroll + (delta < -50 ? lastStep : delta);
}

export class Road {
  readonly group = new Group();
  private readonly strips: Strip[] = [];
  private readonly edges: Strip[] = [];
  private readonly verges: Strip[] = [];
  private readonly dashes: { marker: Object3D; z: number }[] = [];
  private readonly dashInstances: InstancedMesh;
  private readonly dashDummy = new Object3D();
  private readonly farDashes: Mesh[] = [];
  private readonly splitDashes: InstancedMesh;
  private readonly splitDashDummy = new Object3D();
  private splitDashCount = 0;
  private readonly scenery: {
    mesh: Group;
    natural: Group;
    neon: Group;
    shadow: Object3D;
    z: number;
    side: number;
    variant: number;
  }[] = [];
  private readonly visiblePatches: RoadPatch[] = [];
  private level = 1;
  private scrollLevel = 0;
  private scrollDistance = 0;
  private lastDistance = 0;
  private lastScrollStep = 0;
  private splitZones = splitSchedule(1);
  private readonly roadside: {
    group: Group;
    kind: 'bush' | 'fence' | 'animal';
    side: number;
    z: number;
    offset: number;
    head?: Mesh;
  }[] = [];
  private readonly gravel: {
    offset: number;
    z: number;
    side: number;
  }[] = [];
  private readonly gravelMesh: InstancedMesh;
  private readonly grass: InstancedMesh;
  private readonly ultraShrubs: InstancedMesh;
  private readonly gravelDummy = new Object3D();
  private readonly ground: Mesh;
  private readonly terrainMaps = {
    grass: terrainPair('grass'),
    sand: terrainPair('sand'),
    gravel: terrainPair('gravel'),
    snow: terrainPair('snow'),
  };
  private readonly asphaltMap = surfaceTexture('asphalt');
  private readonly sciFiMap = surfaceTexture('sci-fi');
  private readonly sciFiEmission = sciFiRoadEmissionTexture();
  private readonly gravelMap = this.terrainMaps.gravel.ground.clone();
  private readonly waterMap = surfaceTexture('water');
  private readonly sandMap = this.terrainMaps.sand.ground.clone();
  private readonly markingMap = markingTexture();
  private readonly foliageMap = foliageTexture();
  private readonly shadowMap = shadowTexture();
  private readonly shadowMaterial = new MeshBasicMaterial({
    map: this.shadowMap,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  private readonly shadowGeometry = new PlaneGeometry(1, 1);
  private readonly sceneryShadows: InstancedMesh;
  private readonly sceneryShadowDummy = new Object3D();
  private readonly groundMaterial = new MeshStandardMaterial({
    color: 0x263f2b,
    roughness: 1,
    bumpScale: 0.08,
  });
  private readonly asphalt = new MeshStandardMaterial({
    color: 0x485563,
    roughness: 0.88,
    metalness: 0.04,
    bumpScale: 0.075,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  private readonly roadMaterial = this.asphalt.clone();
  private readonly roadPatchColors = [
    0x9b805c, 0xc8e6f5, 0x3b9fc8, 0xe4b777,
  ].map((color) => new Color().setHex(color));
  private readonly splitAsphalt = new MeshStandardMaterial({
    color: 0x485563,
    roughness: 0.88,
    metalness: 0.04,
    bumpScale: 0.075,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  private readonly verge = new MeshStandardMaterial({
    color: 0x5a5547,
    roughness: 1,
    bumpScale: 0.12,
  });
  private readonly white = new MeshStandardMaterial({
    color: 0xf2edd7,
    roughness: 0.78,
    fog: false,
    map: this.markingMap,
  });
  private readonly lane = new MeshStandardMaterial({
    color: 0xe4e3cf,
    roughness: 0.82,
    fog: false,
    map: this.markingMap,
  });
  private readonly farLaneMaterial = new MeshStandardMaterial({
    color: 0xe4e3cf,
    roughness: 0.82,
    fog: false,
    transparent: true,
    depthWrite: false,
    alphaMap: dashMaskTexture(),
    map: this.markingMap,
  });
  private readonly box = new BoxGeometry(1, 1, 1);
  private readonly edgeGlows: { mesh: Mesh; side: number }[] = [];
  private readonly edgeBlooms: { mesh: Mesh; side: number }[] = [];
  private readonly edgeGlowMaterial = new MeshBasicMaterial({
    color: 0xffd27d,
    transparent: true,
    opacity: 0.2,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  private readonly edgeBloomMaterial = new MeshBasicMaterial({
    color: 0x62eaff,
    alphaMap: edgeBloomTexture(),
    transparent: true,
    opacity: 0.35,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  private theme: LevelTheme = LEVEL_THEMES[0];
  private environment: Environment = 'real';
  private detail: 'standard' | 'ultra' = 'standard';
  private lowGraphics = false;
  private weatherGraphics = true;
  private readonly extraTrees: InstancedMesh;
  private readonly extraTrunks: InstancedMesh;
  private readonly extraBranches: InstancedMesh;
  private readonly hills: InstancedMesh;
  private readonly hillMaterial = new MeshStandardMaterial({
    color: 0x8fa8ba,
    roughness: 1,
    bumpScale: 0.08,
  });
  private readonly treeMaterial = new MeshStandardMaterial({
    color: 0x356b72,
    roughness: 0.9,
    map: this.foliageMap,
  });
  private readonly trunkMaterial = new MeshStandardMaterial({
    color: 0x715141,
    roughness: 1,
  });
  private readonly bushMaterial = new MeshStandardMaterial({
    color: 0x3d8053,
    roughness: 1,
    map: this.foliageMap,
  });
  private readonly grassMaterial = new MeshStandardMaterial({
    color: 0x3d8053,
    roughness: 1,
    side: DoubleSide,
    vertexColors: true,
  });
  private readonly rockMaterial = new MeshStandardMaterial({
    color: 0x7e8a87,
    roughness: 0.95,
    flatShading: true,
  });
  private readonly nearGreen = [0x204b36, 0x173c2a].map(
    (color) =>
      new MeshStandardMaterial({ color, roughness: 1, map: this.foliageMap }),
  );
  private readonly neonScenery = [0x2571c9, 0x995dff].map(
    (color, index) =>
      new MeshStandardMaterial({
        color,
        emissive: index === 0 ? 0x0b547c : 0x5621aa,
        roughness: 0.3,
      }),
  );
  private readonly neonGlow = new MeshStandardMaterial({
    color: 0x7ef6ff,
    emissive: 0x32a8ff,
  });
  private readonly fenceMaterial = new MeshStandardMaterial({
    color: 0x9b8059,
    roughness: 0.9,
  });
  private readonly animalMaterial = new MeshStandardMaterial({
    color: 0xe8e0c8,
    roughness: 1,
  });
  private readonly animalDark = new MeshStandardMaterial({
    color: 0x493b30,
    roughness: 1,
  });
  private readonly riverMaterial = new MeshStandardMaterial({
    color: 0x79cde7,
    roughness: 0.22,
    metalness: 0.15,
    emissive: 0x123d52,
  });
  private readonly beachMaterial = new MeshStandardMaterial({
    color: 0xdce8e8,
    roughness: 1,
  });
  private readonly river = new Mesh(ribbon(80), this.riverMaterial);
  private readonly beach = new Mesh(ribbon(80), this.beachMaterial);
  private readonly obstacles: {
    group: Group;
    hay: Group;
    signal: Group;
    sign: Group;
  }[] = [];
  private readonly splits: {
    group: Group;
    road: Mesh;
    material: MeshStandardMaterial;
    edges: Mesh[];
    rails: { wall: Mesh; cap: Mesh; edge: number }[];
    tunnel: Group;
    tunnelWalls: {
      mesh: Mesh;
      edge: number;
      details: Group;
      panels: InstancedMesh;
      ribs: InstancedMesh;
    }[];
    tunnelBonusSigns: Group[];
    tunnelLights: Mesh[];
    tunnelFans: { group: Group; rotor: Group }[];
    tunnelRoof: Mesh;
    tunnelHill: Mesh;
    tunnelPortals: Group[];
  }[] = [];
  private readonly tunnelStone = tunnelStoneTexture();
  private readonly tunnelConcrete = surfaceTexture('ground');
  private readonly tunnelWallMaterial = new MeshStandardMaterial({
    color: 0xb6aaa0,
    map: this.tunnelStone,
    bumpMap: this.tunnelStone,
    bumpScale: 0.28,
    roughness: 0.95,
    side: DoubleSide,
  });
  private readonly tunnelConcreteMaterial = new MeshStandardMaterial({
    color: 0x74818a,
    roughness: 0.95,
    metalness: 0.05,
    map: this.tunnelConcrete,
    bumpMap: this.tunnelConcrete,
    bumpScale: 0.08,
  });
  private readonly tunnelRibMaterial = new MeshStandardMaterial({
    color: 0x9b9d94,
    roughness: 0.85,
    metalness: 0.08,
  });
  private readonly tunnelDetailDummy = new Object3D();
  private readonly tunnelRoofMaterial = new MeshStandardMaterial({
    color: 0x8b8178,
    map: this.tunnelStone,
    bumpMap: this.tunnelStone,
    bumpScale: 0.12,
    roughness: 0.9,
    side: DoubleSide,
  });
  private readonly tunnelHillMaterial = new MeshStandardMaterial({
    color: 0x4f8f4a,
    roughness: 1,
    bumpScale: 0.08,
    side: DoubleSide,
  });
  private breaker = false;
  private breakerWide = false;
  private tunnelShellVisible = true;
  private readonly preview: boolean;
  private readonly tunnelLightMaterial = new MeshBasicMaterial({
    color: 0xffd27d,
    side: DoubleSide,
    fog: false,
    toneMapped: false,
  });
  private readonly tunnelFanMaterial = new MeshStandardMaterial({
    color: 0x637c88,
    roughness: 0.55,
    metalness: 0.65,
  });
  private readonly tunnelFanBladeMaterial = new MeshStandardMaterial({
    color: 0x9fb8bf,
    roughness: 0.45,
    metalness: 0.55,
  });
  private readonly tunnelFanCage = new TorusGeometry(0.72, 0.055, 6, 20);
  private readonly tunnelFanHousing = new CylinderGeometry(
    0.68,
    0.68,
    0.55,
    16,
  );
  private readonly tunnelFanHub = new SphereGeometry(0.15, 8, 6);
  private readonly flyoverSupports = new InstancedMesh(
    this.box,
    new MeshStandardMaterial({
      color: 0x284d75,
      roughness: 0.5,
      metalness: 0.4,
      emissive: 0x1a7b9b,
      emissiveIntensity: 0.35,
    }),
    12,
  );
  private readonly flyoverDummy = new Object3D();
  private readonly pillarMaterial = new MeshStandardMaterial({
    color: 0x697985,
    roughness: 0.95,
  });
  private readonly gantryMaterial = new MeshStandardMaterial({
    color: 0x7c93a7,
    roughness: 0.65,
    emissive: 0x203a50,
    emissiveIntensity: 0.2,
  });
  private readonly barrierMaterial = new MeshStandardMaterial({
    color: 0x9baab4,
    roughness: 0.55,
    metalness: 0.2,
    side: DoubleSide,
  });
  private readonly barrierCapMaterial = new MeshStandardMaterial({
    color: 0xc7d6df,
    roughness: 0.45,
    metalness: 0.25,
    side: DoubleSide,
  });
  private readonly splitSigns: Group[] = [];
  private readonly weather = new WeatherVisual();
  private readonly cone = new ConeGeometry(1, 1, 5);
  private readonly foliage = pineGeometry();
  private readonly frostPine = frostPineGeometry();
  private readonly frostMountain = frostMountainGeometry();
  private readonly plainHills = terrainHill();
  private readonly frostHillMaterial = new MeshStandardMaterial({
    roughness: 0.95,
    vertexColors: true,
    bumpScale: 0.08,
  });
  private readonly frostTreeMaterials = [0xffffff, 0xdfe9ea].map(
    (color) =>
      new MeshStandardMaterial({
        color,
        roughness: 0.9,
        vertexColors: true,
        map: this.foliageMap,
      }),
  );
  private readonly pineCrowns: { mesh: Mesh; near: number }[] = [];
  private readonly foliageCluster = shrubGeometry();
  private readonly treeBranch = new CylinderGeometry(0.08, 0.14, 1.4, 6);
  private readonly rock = stoneGeometry();
  private readonly trunk = new CylinderGeometry(0.18, 0.3, 2, 12);
  private readonly tower = new CylinderGeometry(0.72, 0.95, 4.5, 8);
  private readonly crystal = new OctahedronGeometry(1, 0);
  private readonly ring = new TorusGeometry(0.8, 0.06, 6, 20);
  private readonly junctions: {
    group: Group;
    gantry: Group;
    labels: Mesh[];
    id: number;
    at: number;
    side: number;
    branch: Environment;
    main: Environment;
    displayed?: ReturnType<typeof junctionTransition>;
  }[] = [];
  private readonly featureSigns: {
    group: Group;
    labels: Mesh[];
    zone: number;
    exit: boolean;
    displayed?: Environment | undefined;
  }[] = [];
  private readonly jumps: {
    group: Group;
    gap: Mesh;
    rims: Mesh[];
    ramp: Mesh;
    glows: Mesh[];
  }[] = [];
  private readonly jumpWarnings: { group: Group; at: number }[] = [];
  private readonly gapMaterial = new MeshStandardMaterial({
    color: 0x9b805c,
    roughness: 1,
  });
  private readonly rimMaterial = new MeshStandardMaterial({
    color: 0xb48b61,
    roughness: 1,
  });
  private readonly waterMaterial = new MeshStandardMaterial({
    color: 0x3b9fc8,
    roughness: 0.25,
    metalness: 0.1,
    emissive: 0x103e62,
  });
  private readonly sandMaterial = new MeshStandardMaterial({
    color: 0xe4b777,
    roughness: 1,
  });
  private readonly waterRimMaterial = new MeshStandardMaterial({
    color: 0x9be9ff,
    roughness: 0.3,
    emissive: 0x287b9a,
  });
  private readonly sandRimMaterial = new MeshStandardMaterial({
    color: 0xf3d59b,
    roughness: 1,
  });
  private readonly jumpMaterial = new MeshStandardMaterial({
    color: 0xffd54a,
    emissive: 0x9b470c,
  });
  private readonly dangerGlowMaterial = new MeshBasicMaterial({
    color: 0xff294c,
    transparent: true,
    opacity: 0.55,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  private readonly obstacleGlowMaterial = new MeshBasicMaterial({
    color: 0xff294c,
    map: glowTexture(),
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });

  constructor(preview = false) {
    this.preview = preview;
    this.flyoverSupports.name = 'flyover-supports';
    this.flyoverSupports.frustumCulled = false;
    this.flyoverSupports.visible = false;
    this.group.add(this.flyoverSupports);
    for (let index = 0; index < this.flyoverSupports.count; index++) {
      this.flyoverDummy.scale.setScalar(0);
      this.flyoverDummy.updateMatrix();
      this.flyoverSupports.setMatrixAt(index, this.flyoverDummy.matrix);
    }
    this.roadMaterial.onBeforeCompile = (shader) => {
      shader.uniforms.roadGravel = { value: this.gravelMap };
      shader.uniforms.roadSnow = { value: this.terrainMaps.snow.hill };
      shader.uniforms.roadWater = { value: this.waterMap };
      shader.uniforms.roadSand = { value: this.sandMap };
      shader.uniforms.roadGravelColor = { value: this.roadPatchColors[0] };
      shader.uniforms.roadSnowColor = { value: this.roadPatchColors[1] };
      shader.uniforms.roadWaterColor = { value: this.roadPatchColors[2] };
      shader.uniforms.roadSandColor = { value: this.roadPatchColors[3] };
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute float roadWorld;\nattribute vec4 roadPatch;\nattribute float roadKind;\nvarying float vRoadWorld;\nvarying vec2 vRoadUv;\nvarying vec4 vRoadPatch;\nvarying float vRoadKind;',
        )
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvRoadWorld = roadWorld;\nvRoadUv = uv;\nvRoadPatch = roadPatch;\nvRoadKind = roadKind;',
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform sampler2D roadGravel;
          uniform sampler2D roadSnow;
          uniform sampler2D roadWater;
          uniform sampler2D roadSand;
          uniform vec3 roadGravelColor;
          uniform vec3 roadSnowColor;
          uniform vec3 roadWaterColor;
          uniform vec3 roadSandColor;
          varying float vRoadWorld;
          varying vec2 vRoadUv;
          varying vec4 vRoadPatch;
          varying float vRoadKind;
          float roadPatchBlend = 0.0;
          vec3 roadSurface() {
            if (vRoadKind < 0.5) return texture2D(roadGravel, vRoadUv * vec2(2.0, 1.0)).rgb * roadGravelColor;
            if (vRoadKind < 1.5) return texture2D(roadSnow, vRoadUv * vec2(3.0, 3.0)).rgb * roadSnowColor;
            if (vRoadKind < 2.5) return texture2D(roadWater, vRoadUv * vec2(2.0, 2.0)).rgb * roadWaterColor;
            return texture2D(roadSand, vRoadUv * vec2(2.0, 2.0)).rgb * roadSandColor;
          }`,
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          float roadEdge = smoothstep(0.0, 0.04, vRoadUv.x) * smoothstep(0.0, 0.04, 1.0 - vRoadUv.x);
          if (vRoadWorld >= vRoadPatch.x && vRoadWorld <= vRoadPatch.y) {
            float entry = vRoadPatch.z > 0.0 ? smoothstep(vRoadPatch.x, vRoadPatch.x + vRoadPatch.z, vRoadWorld) : 1.0;
            float exit = vRoadPatch.w > 0.0 ? 1.0 - smoothstep(vRoadPatch.y - vRoadPatch.w, vRoadPatch.y, vRoadWorld) : 1.0;
            roadPatchBlend = entry * exit * roadEdge;
            diffuseColor.rgb = mix(diffuseColor.rgb, roadSurface(), roadPatchBlend);
          }`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 1.0 - roadPatchBlend;',
        );
    };
    this.roadMaterial.customProgramCacheKey = () => 'road-surfaces';
    this.river.name = 'real-water';
    this.beach.name = 'real-beach';
    this.extraTrees = new InstancedMesh(this.foliage, this.treeMaterial, 216);
    this.extraTrunks = new InstancedMesh(this.trunk, this.trunkMaterial, 72);
    this.extraBranches = new InstancedMesh(
      this.treeBranch,
      this.trunkMaterial,
      144,
    );
    this.extraTrees.count = 144;
    this.extraTrunks.count = 48;
    this.extraBranches.count = 96;
    this.grass = new InstancedMesh(grassGeometry(), this.grassMaterial, 180);
    this.grass.count = 120;
    this.grass.name = 'roadside-grass';
    this.ultraShrubs = new InstancedMesh(
      this.foliageCluster,
      this.bushMaterial,
      64,
    );
    this.ultraShrubs.name = 'roadside-ultra-shrubs';
    this.ultraShrubs.visible = false;
    this.gravelDummy.scale.setScalar(0);
    this.gravelDummy.updateMatrix();
    for (let index = 48; index < 72; index++) {
      this.extraTrunks.setMatrixAt(index, this.gravelDummy.matrix);
      for (let crown = 0; crown < 3; crown++)
        this.extraTrees.setMatrixAt(index * 3 + crown, this.gravelDummy.matrix);
      for (let branch = 0; branch < 2; branch++)
        this.extraBranches.setMatrixAt(
          index * 2 + branch,
          this.gravelDummy.matrix,
        );
    }
    for (let index = 120; index < 180; index++)
      this.grass.setMatrixAt(index, this.gravelDummy.matrix);
    for (let index = 0; index < 64; index++)
      this.ultraShrubs.setMatrixAt(index, this.gravelDummy.matrix);
    this.gravelDummy.scale.setScalar(1);
    this.hills = new InstancedMesh(this.plainHills, this.hillMaterial, 12);
    this.hills.name = 'real-hills';
    for (const mesh of [
      this.extraTrees,
      this.extraTrunks,
      this.extraBranches,
      this.hills,
      this.grass,
      this.ultraShrubs,
    ]) {
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    for (let index = 0; index < this.extraTrees.instanceMatrix.count; index++)
      this.extraTrees.setColorAt(
        index,
        new Color().setScalar(0.7 + (index % 5) * 0.075),
      );
    for (let index = 0; index < 12; index++)
      this.hills.setColorAt(
        index,
        new Color().setScalar(0.75 + (index % 4) * 0.08),
      );
    this.sceneryShadows = new InstancedMesh(
      this.shadowGeometry,
      this.shadowMaterial,
      40,
    );
    this.sceneryShadows.name = 'scenery-shadow-instances';
    this.sceneryShadows.frustumCulled = false;
    this.group.add(this.sceneryShadows);
    this.sceneryShadowDummy.matrix.makeScale(0, 0, 0);
    for (let index = 0; index < this.sceneryShadows.count; index++)
      this.sceneryShadows.setMatrixAt(index, this.sceneryShadowDummy.matrix);
    for (let index = 0; index < 3; index++) {
      const group = new Group();
      group.name = `split-sign-${index + 1}`;
      const post = new Mesh(this.box, this.pillarMaterial);
      post.scale.set(0.2, 3.5, 0.2);
      post.position.y = 1.75;
      const board = sign('SPLIT AHEAD', 0xffd54a);
      board.position.set(0, 3.6, 0);
      group.add(post, board);
      group.visible = false;
      this.group.add(group);
      this.splitSigns.push(group);
    }
    this.river.frustumCulled = false;
    this.beach.frustumCulled = false;
    this.group.add(this.river, this.beach);
    const hayMaterial = new MeshStandardMaterial({
      color: 0xe8bb62,
      roughness: 1,
    });
    const bandMaterial = new MeshStandardMaterial({
      color: 0x765235,
      roughness: 1,
    });
    const postMaterial = new MeshStandardMaterial({
      color: 0x34465b,
      roughness: 0.6,
      metalness: 0.3,
    });
    const signalMaterial = new MeshStandardMaterial({
      color: 0xff4d5b,
      emissive: 0xff263e,
      emissiveIntensity: 0.8,
    });
    for (let index = 0; index < 4; index++) {
      const group = new Group();
      group.name = `road-obstacle-${index + 1}`;
      const hay = new Group();
      const bale = new Mesh(this.box, hayMaterial);
      bale.scale.set(1.6, 0.9, 1.2);
      bale.position.y = 0.45;
      hay.add(bale);
      for (const x of [-0.5, 0.5]) {
        const band = new Mesh(this.box, bandMaterial);
        band.scale.set(0.12, 0.94, 1.24);
        band.position.set(x, 0.46, 0);
        hay.add(band);
      }
      const signal = new Group();
      const post = new Mesh(this.box, postMaterial);
      post.scale.set(0.2, 3.5, 0.2);
      post.position.y = 1.75;
      signal.add(post);
      const housing = new Mesh(this.box, postMaterial);
      housing.scale.set(0.8, 1.4, 0.5);
      housing.position.set(0, 3, 0);
      signal.add(housing);
      for (let light = 0; light < 3; light++) {
        const lamp = new Mesh(
          new SphereGeometry(0.18, 8, 6),
          light === 0 ? signalMaterial : postMaterial,
        );
        lamp.position.set(0, 3.45 - light * 0.45, 0.28);
        signal.add(lamp);
      }
      const signGroup = new Group();
      const signPost = new Mesh(this.box, postMaterial);
      signPost.scale.set(0.25, 3.8, 0.25);
      signPost.position.y = 1.9;
      signGroup.add(signPost);
      const board = sign('SLOW', 0xffd54a);
      board.position.set(1.3, 3.8, 0);
      board.scale.set(0.8, 0.8, 1);
      signGroup.add(board);
      group.add(hay, signal, signGroup);
      const glow = new Mesh(
        new PlaneGeometry(3.2, 3.2),
        this.obstacleGlowMaterial,
      );
      glow.rotation.x = -Math.PI / 2;
      glow.position.y = 0.12;
      group.add(glow);
      group.visible = false;
      this.group.add(group);
      this.obstacles.push({ group, hay, signal, sign: signGroup });
    }
    this.group.add(this.weather.group);
    this.weather.setWeather(
      this.theme.weather,
      this.environment,
      this.lowGraphics,
    );
    this.asphaltMap.repeat.set(2, 3);
    this.sciFiMap.repeat.set(2, 3);
    this.sciFiEmission.repeat.copy(this.sciFiMap.repeat);
    this.gravelMap.repeat.set(2, 1);
    this.waterMap.repeat.set(2, 2);
    this.sandMap.repeat.set(2, 2);
    this.asphalt.map = this.asphaltMap;
    this.asphalt.bumpMap = this.asphaltMap;
    this.splitAsphalt.map = this.asphaltMap;
    this.splitAsphalt.bumpMap = this.asphaltMap;
    this.verge.map = this.gravelMap;
    this.verge.bumpMap = this.gravelMap;
    this.gapMaterial.map = this.gravelMap;
    this.rimMaterial.map = this.gravelMap;
    this.waterMaterial.map = this.waterMap;
    this.riverMaterial.map = this.waterMap;
    this.riverMaterial.bumpMap = this.waterMap;
    this.riverMaterial.bumpScale = 0.08;
    this.sandMaterial.map = this.sandMap;
    this.beachMaterial.map = this.sandMap;
    this.beachMaterial.bumpMap = this.sandMap;
    this.beachMaterial.bumpScale = 0.07;
    this.waterRimMaterial.map = this.waterMap;
    this.sandRimMaterial.map = this.sandMap;
    this.roadMaterial.map = this.asphaltMap;
    this.roadMaterial.bumpMap = this.asphaltMap;
    this.ground = new Mesh(
      new PlaneGeometry(GROUND_SIZE, GROUND_SIZE, 40, 40),
      this.groundMaterial,
    );
    this.ground.name = 'real-ground';
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.set(0, 0, -70);
    this.ground.receiveShadow = true;
    this.group.add(this.ground);
    for (const side of [-1, 1]) {
      const mesh = new Mesh(ribbon(120), this.edgeGlowMaterial);
      mesh.frustumCulled = false;
      mesh.name = 'road-edge-glow';
      this.group.add(mesh);
      this.edgeGlows.push({ mesh, side });
      const bloom = new Mesh(ribbon(120), this.edgeBloomMaterial);
      bloom.frustumCulled = false;
      bloom.visible = false;
      bloom.name = 'road-edge-bloom';
      this.group.add(bloom);
      this.edgeBlooms.push({ mesh: bloom, side });
    }
    const stripRanges = [
      ...Array.from({ length: 6 }, (_, i) => ({ z: -315 + i * 10, depth: 10 })),
      ...Array.from({ length: 10 }, (_, i) => ({
        z: -255 + i * 10,
        depth: 10,
      })),
      ...Array.from({ length: 44 }, (_, i) => ({
        z: -157.5 + i * 5,
        depth: 5,
      })),
    ];
    for (const { z, depth } of stripRanges) {
      const segments = 8;
      const geometry = ribbon(segments);
      geometry.setAttribute(
        'roadWorld',
        new Float32BufferAttribute((segments + 1) * 2, 1),
      );
      geometry.setAttribute(
        'roadPatch',
        new Float32BufferAttribute((segments + 1) * 8, 4),
      );
      geometry.setAttribute(
        'roadKind',
        new Float32BufferAttribute((segments + 1) * 2, 1),
      );
      const strip = new Mesh(geometry, this.asphalt);
      strip.receiveShadow = true;
      strip.frustumCulled = false;
      this.group.add(strip);
      strip.name = 'road-strip';
      this.strips.push({ mesh: strip, z, depth });
      for (const side of [-1, 1]) {
        const verge = new Mesh(ribbon(segments), this.verge);
        verge.receiveShadow = true;
        verge.frustumCulled = false;
        verge.name = 'road-verge';
        this.group.add(verge);
        this.verges.push({
          mesh: verge,
          z: z + side * 0.001,
          depth,
        });
        const edge = new Mesh(ribbon(segments), this.white);
        edge.frustumCulled = false;
        edge.name = 'road-edge';
        this.group.add(edge);
        this.edges.push({
          mesh: edge,
          z: z + side * 0.001,
          depth,
        });
      }
    }
    for (let i = 0; i < 6; i++) {
      const group = new Group();
      group.name = `split-road-${i + 1}`;
      const material = this.splitAsphalt.clone();
      const road = new Mesh(ribbon(100), material);
      road.name = 'split-road-surface';
      road.frustumCulled = false;
      const edges = [0, 1].map(() => {
        const edge = new Mesh(ribbon(100), this.white);
        edge.frustumCulled = false;
        return edge;
      });
      const rails = [-1, 1].map((edge) => {
        const wall = new Mesh(ribbon(160), this.barrierMaterial);
        const cap = new Mesh(ribbon(160), this.barrierCapMaterial);
        wall.name = `split-barrier-${i + 1}-${edge < 0 ? 'left' : 'right'}`;
        cap.name = `split-barrier-cap-${i + 1}-${edge < 0 ? 'left' : 'right'}`;
        wall.frustumCulled = false;
        cap.frustumCulled = false;
        group.add(wall, cap);
        return { wall, cap, edge };
      });
      const tunnel = new Group();
      tunnel.name = `tunnel-${i + 1}`;
      const tunnelWalls = [-1, 1].map((edge) => {
        const mesh = new Mesh(ribbon(100), this.tunnelWallMaterial);
        mesh.name = `tunnel-wall-${edge < 0 ? 'left' : 'right'}`;
        mesh.frustumCulled = false;
        const details = new Group();
        details.name = `tunnel-wall-details-${edge < 0 ? 'left' : 'right'}`;
        const panels = new InstancedMesh(
          this.box,
          this.tunnelConcreteMaterial,
          96,
        );
        panels.name = `tunnel-concrete-panels-${edge < 0 ? 'left' : 'right'}`;
        const ribs = new InstancedMesh(this.box, this.tunnelRibMaterial, 48);
        ribs.name = `tunnel-concrete-ribs-${edge < 0 ? 'left' : 'right'}`;
        for (const part of [panels, ribs]) {
          part.frustumCulled = false;
          this.tunnelDetailDummy.scale.setScalar(0);
          this.tunnelDetailDummy.updateMatrix();
          for (let index = 0; index < part.count; index++)
            part.setMatrixAt(index, this.tunnelDetailDummy.matrix);
        }
        details.add(panels, ribs);
        tunnel.add(mesh, details);
        return { mesh, edge, details, panels, ribs };
      });
      const tunnelBonusSigns = (i === 1 ? [0, 1] : []).map((index) => {
        const signGroup = new Group();
        signGroup.name = `tunnel-bonus-sign-${index + 1}`;
        const post = new Mesh(this.box, this.tunnelRibMaterial);
        post.name = 'tunnel-bonus-sign-post';
        post.scale.set(0.16, 1.4, 0.2);
        post.position.y = 8.3;
        for (const side of [-1, 1]) {
          const board = bonusRoadSign(side);
          board.name = `tunnel-bonus-sign-${side < 0 ? 'left' : 'right'}`;
          board.position.y = 6.8;
          signGroup.add(board);
        }
        const back = new Mesh(this.box, this.tunnelConcreteMaterial);
        back.name = 'tunnel-bonus-sign-back';
        back.scale.set(3.55, 1.85, 0.14);
        back.position.set(0, 6.8, -0.1);
        signGroup.add(post, back);
        signGroup.visible = false;
        tunnel.add(signGroup);
        return signGroup;
      });
      const tunnelLights = Array.from({ length: 10 }, (_, index) => {
        const mesh = new Mesh(this.box, this.tunnelLightMaterial);
        mesh.name = `tunnel-ceiling-light-${index + 1}`;
        mesh.scale.set(1.6, 0.12, 0.35);
        tunnel.add(mesh);
        return mesh;
      });
      const tunnelFans = Array.from({ length: 4 }, (_, index) => {
        const group = new Group();
        group.name = `tunnel-fan-${index + 1}`;
        const cage = new Mesh(this.tunnelFanCage, this.tunnelFanMaterial);
        const housing = new Mesh(this.tunnelFanHousing, this.tunnelFanMaterial);
        housing.rotation.x = Math.PI / 2;
        const mount = new Mesh(this.box, this.tunnelFanMaterial);
        mount.scale.set(0.12, 0.6, 0.12);
        mount.position.y = 0.35;
        group.add(cage, housing, mount);
        const rotor = new Group();
        rotor.name = `tunnel-fan-rotor-${index + 1}`;
        for (let blade = 0; blade < 4; blade++) {
          const mesh = new Mesh(this.box, this.tunnelFanBladeMaterial);
          mesh.scale.set(0.2, 0.55, 0.06);
          mesh.position.set(
            Math.sin((blade * Math.PI) / 2) * 0.28,
            Math.cos((blade * Math.PI) / 2) * 0.28,
            0.14,
          );
          mesh.rotation.z = (-blade * Math.PI) / 2;
          rotor.add(mesh);
        }
        const hub = new Mesh(this.tunnelFanHub, this.tunnelFanMaterial);
        hub.position.z = 0.18;
        rotor.add(hub);
        group.add(rotor);
        tunnel.add(group);
        return { group, rotor };
      });
      const tunnelRoof = new Mesh(ribbon(100), this.tunnelRoofMaterial);
      tunnelRoof.name = 'tunnel-roof';
      tunnelRoof.frustumCulled = false;
      tunnel.add(tunnelRoof);
      const tunnelHill = new Mesh(
        tunnelHillGeometry(),
        this.tunnelHillMaterial,
      );
      tunnelHill.name = 'tunnel-hill';
      tunnelHill.frustumCulled = false;
      tunnel.add(tunnelHill);
      const tunnelPortals = [0, 1].map((end) => {
        const portal = new Group();
        portal.name = `tunnel-portal-${end === 0 ? 'entrance' : 'exit'}`;
        for (let kind = 0; kind < 4; kind++) {
          const part = new Mesh(this.box, this.tunnelWallMaterial);
          part.name = `portal-part-${kind}`;
          part.frustumCulled = false;
          portal.add(part);
        }
        tunnel.add(portal);
        return portal;
      });
      tunnel.visible = false;
      group.add(road, ...edges, tunnel);
      group.visible = false;
      this.group.add(group);
      this.splits.push({
        group,
        road,
        material,
        edges,
        rails,
        tunnel,
        tunnelWalls,
        tunnelBonusSigns,
        tunnelLights,
        tunnelFans,
        tunnelRoof,
        tunnelHill,
        tunnelPortals,
      });
    }
    this.dashInstances = new InstancedMesh(
      new BufferGeometry().copy(this.box),
      this.lane,
      120,
    );
    this.dashInstances.name = 'lane-divider-instances';
    this.dashInstances.receiveShadow = true;
    this.dashInstances.frustumCulled = false;
    this.group.add(this.dashInstances);
    for (let i = 0; i < 40; i++) {
      for (const lane of [-1, 0, 1]) {
        const divider = new Object3D();
        divider.name = 'lane-divider';
        divider.scale.set(1, 0.11, 1.7);
        this.group.add(divider);
        this.dashes.push({
          marker: divider,
          z: i * 7 + (lane + 1) * 0.001,
        });
      }
    }
    for (let i = 0; i < 3; i++) {
      const dash = new Mesh(ribbon(100), this.farLaneMaterial);
      dash.name = `far-lane-divider-${i + 1}`;
      dash.frustumCulled = false;
      this.group.add(dash);
      this.farDashes.push(dash);
    }
    this.splitDashes = new InstancedMesh(
      new BufferGeometry().copy(this.box),
      this.lane,
      1200,
    );
    this.splitDashes.name = 'split-lane-divider-instances';
    this.splitDashes.frustumCulled = false;
    this.splitDashes.receiveShadow = true;
    this.splitDashes.visible = false;
    this.splitDashDummy.scale.setScalar(0);
    this.splitDashDummy.updateMatrix();
    for (let index = 0; index < this.splitDashes.count; index++)
      this.splitDashes.setMatrixAt(index, this.splitDashDummy.matrix);
    this.group.add(this.splitDashes);
    for (let i = 0; i < 20; i++) {
      for (const side of [-1, 1]) {
        const mesh = new Group();
        mesh.name = `road-scenery-${i}-${side < 0 ? 'left' : 'right'}`;
        const natural = new Group();
        const neon = new Group();
        const variant = (i + (side === 1 ? 1 : 0)) % 3;
        const shadow = new Object3D();
        shadow.name = 'scenery-shadow';
        shadow.rotation.x = -Math.PI / 2;
        shadow.position.set(0.65, 0.045, 0.55);
        shadow.scale.set(variant === 1 ? 3 : 4.2, variant === 1 ? 2.5 : 4.2, 1);
        shadow.updateMatrix();
        shadow.matrixAutoUpdate = false;
        mesh.add(shadow);
        natural.name = 'natural-scenery';
        neon.name = 'neon-scenery';
        neon.visible = false;
        const bark = this.trunkMaterial;
        const green = this.nearGreen[i % 2]!;
        const rock = this.rockMaterial;
        if (variant === 0) {
          const trunk = new Mesh(this.trunk, bark);
          trunk.position.y = 1;
          trunk.rotation.z = (i % 2 ? -1 : 1) * 0.08;
          trunk.castShadow = true;
          natural.add(trunk);
          for (let level = 0; level < 3; level++) {
            const leaves = new Mesh(this.foliage, green);
            this.pineCrowns.push({ mesh: leaves, near: i % 2 });
            leaves.scale.set(
              1.05 - level * 0.22,
              0.9 - level * 0.12,
              1.05 - level * 0.22,
            );
            leaves.position.set(0, 1.8 + level * 0.65, 0);
            leaves.castShadow = true;
            natural.add(leaves);
          }
          for (const sideBranch of [-1, 1]) {
            const branch = new Mesh(this.treeBranch, bark);
            branch.position.set(sideBranch * 0.45, 1.7, 0);
            branch.rotation.z = sideBranch * 0.9;
            natural.add(branch);
            const cluster = new Mesh(this.foliageCluster, green);
            cluster.position.set(sideBranch * 0.75, 2.05, 0.15);
            cluster.scale.set(0.93, 0.68, 0.85);
            natural.add(cluster);
          }
        } else if (variant === 1) {
          const stone = new Mesh(this.rock, rock);
          stone.scale.set(1.4, 0.8, 1.1);
          stone.position.y = 0.5;
          stone.rotation.set(0.2, i * 0.8, 0.25);
          stone.castShadow = true;
          natural.add(stone);
          for (const sideRock of [-1, 1]) {
            const pebble = new Mesh(this.rock, rock);
            pebble.position.set(sideRock * 1.1, 0.25, sideRock * 0.3);
            pebble.scale.setScalar(sideRock < 0 ? 0.45 : 0.3);
            natural.add(pebble);
          }
        } else {
          for (let clump = 0; clump < 3; clump++) {
            const shrub = new Mesh(this.foliageCluster, this.bushMaterial);
            shrub.scale.set(1, 0.65, 0.8);
            shrub.position.set(
              Math.cos(clump * 2.1) * 0.55,
              0.45,
              Math.sin(clump * 2.1) * 0.55,
            );
            natural.add(shrub);
          }
          const crown = new Mesh(this.foliageCluster, this.bushMaterial);
          crown.position.set(0.1, 0.8, 0);
          crown.scale.set(1.02, 0.6, 0.85);
          natural.add(crown);
        }
        const neonMaterial = this.neonScenery[variant === 1 ? 1 : 0]!;
        const glow = this.neonGlow;
        if (variant === 0) {
          const tower = new Mesh(this.tower, neonMaterial);
          tower.position.y = 2.25;
          neon.add(tower);
          for (const y of [1, 2.4, 3.8]) {
            const light = new Mesh(this.ring, glow);
            light.rotation.x = Math.PI / 2;
            light.position.y = y;
            neon.add(light);
          }
        } else if (variant === 1) {
          const crystal = new Mesh(this.crystal, neonMaterial);
          crystal.scale.set(1.3, 3.5, 1.3);
          crystal.position.y = 1.7;
          neon.add(crystal);
          const tip = new Mesh(this.crystal, glow);
          tip.scale.set(0.45, 0.7, 0.45);
          tip.position.y = 3.7;
          neon.add(tip);
        } else {
          const base = new Mesh(this.tower, neonMaterial);
          base.scale.set(1.3, 0.14, 1.3);
          base.position.y = 0.3;
          neon.add(base);
          const pole = new Mesh(new CylinderGeometry(0.09, 0.09, 3.3, 8), glow);
          pole.position.y = 1.9;
          neon.add(pole);
          const halo = new Mesh(this.ring, glow);
          halo.rotation.x = Math.PI / 2;
          halo.position.y = 3.5;
          neon.add(halo);
        }
        mergeSceneryParts(natural);
        mergeSceneryParts(neon);
        mesh.add(natural, neon);
        mesh.position.z = -75 + i * 5.5;
        this.group.add(mesh);
        this.scenery.push({
          mesh,
          natural,
          neon,
          shadow,
          z: i * 5.5,
          side,
          variant,
        });
      }
    }
    for (let i = 0; i < 12; i++) {
      const bush = new Group();
      bush.name = `roadside-bush-${i + 1}`;
      bush.visible = false;
      for (let clump = 0; clump < 4; clump++) {
        const leaf = new Mesh(this.foliageCluster, this.bushMaterial);
        leaf.scale.set(1, 0.7, 0.85);
        leaf.position.set(
          Math.cos(clump * 1.7) * 0.65,
          0.45,
          Math.sin(clump * 1.7) * 0.5,
        );
        bush.add(leaf);
      }
      mergeSceneryParts(bush);
      this.group.add(bush);
      this.roadside.push({
        group: bush,
        kind: 'bush',
        side: i % 2 === 0 ? 1 : -1,
        z: i * 15 + 8,
        offset: 6 + (i % 2) * 0.5,
      });
      const fence = new Group();
      fence.name = `roadside-fence-${i + 1}`;
      fence.visible = false;
      for (const z of [-3, 0, 3]) {
        const post = new Mesh(this.box, this.fenceMaterial);
        post.scale.set(0.18, 1.3, 0.18);
        post.position.set(0, 0.65, z);
        fence.add(post);
      }
      for (const y of [0.55, 1.05]) {
        const rail = new Mesh(this.box, this.fenceMaterial);
        rail.scale.set(0.12, 0.12, 6.2);
        rail.position.set(0, y, 0);
        fence.add(rail);
      }
      mergeSceneryParts(fence);
      this.group.add(fence);
      this.roadside.push({
        group: fence,
        kind: 'fence',
        side: -1,
        z: i * 15 + 4,
        offset: 5.5,
      });
    }
    for (let i = 0; i < 8; i++) {
      const animal = new Group();
      animal.name = `roadside-animal-${i + 1}`;
      animal.visible = false;
      const body = new Mesh(
        new SphereGeometry(0.7, 10, 8),
        i % 2 === 0 ? this.animalMaterial : this.fenceMaterial,
      );
      body.scale.set(0.8, 0.65, 1.25);
      body.position.y = 0.8;
      animal.add(body);
      const head = new Mesh(new SphereGeometry(0.3, 8, 6), this.animalDark);
      head.scale.set(0.8, 0.8, 1.1);
      head.position.set(0, 0.55, -0.85);
      animal.add(head);
      for (const x of [-0.35, 0.35])
        for (const z of [-0.4, 0.4]) {
          const leg = new Mesh(
            new CylinderGeometry(0.08, 0.08, 0.6, 6),
            this.animalDark,
          );
          leg.position.set(x, 0.3, z);
          animal.add(leg);
        }
      mergeSceneryParts(animal, head);
      this.group.add(animal);
      this.roadside.push({
        group: animal,
        kind: 'animal',
        side: i % 2 === 0 ? 1 : -1,
        z: i * 22 + 12,
        offset: 12 + (i % 3) * 2,
        head,
      });
    }
    const gravelMaterial = new MeshStandardMaterial({
      color: 0xc29a70,
      roughness: 1,
      map: this.gravelMap,
    });
    this.gravelMesh = new InstancedMesh(this.rock, gravelMaterial, 100);
    this.group.add(this.gravelMesh);
    for (let i = 0; i < 100; i++) {
      this.gravel.push({
        offset: 1.2 + (i % 8) * 0.21,
        z: i * 4.3,
        side: i % 2 ? -1 : 1,
      });
    }
    for (const junction of JUNCTIONS) {
      const group = new Group();
      group.name = `road-junction-${junction.id}`;
      const branchWorld = junction.branch === 'sci-fi';
      const branchColor = branchWorld ? 0x59dfff : 0xffd54a;
      const branchMaterial = new MeshStandardMaterial({
        color: branchWorld ? 0x142441 : 0x303c53,
        emissive: branchWorld ? 0x0b274b : 0,
        roughness: branchWorld ? 0.3 : 0.95,
      });
      const branch = new Mesh(this.box, branchMaterial);
      branch.scale.set(6, 0.08, 22);
      branch.position.x = junction.side * 3;
      branch.receiveShadow = true;
      group.add(branch);
      for (const side of [-1, 1]) {
        const edge = new Mesh(
          this.box,
          new MeshStandardMaterial({
            color: branchColor,
            emissive: branchColor,
            emissiveIntensity: 0.3,
          }),
        );
        edge.scale.set(5.8, 0.1, 0.18);
        edge.position.set(junction.side * 3, 0.1, side * 10.5);
        group.add(edge);
      }
      const gantry = new Group();
      gantry.name = 'junction-gantry';
      const beam = new Mesh(this.box, this.gantryMaterial);
      beam.name = 'gantry-beam';
      beam.position.set(0, 5.8, 0);
      beam.scale.set(18, 0.3, 0.4);
      gantry.add(beam);
      for (const side of [-1, 1]) {
        const post = new Mesh(this.box, this.gantryMaterial);
        post.name = side < 0 ? 'gantry-left-post' : 'gantry-right-post';
        post.position.set(side * 9, 2.9, 0);
        post.scale.set(0.4, 5.8, 0.4);
        gantry.add(post);
      }
      const labels: Mesh[] = [];
      for (const target of ['real', 'sci-fi'] as const) {
        const label = worldSign(target);
        label.name = `transition-${target}`;
        label.position.set(0, 6.2, 0.55);
        label.visible = false;
        labels.push(label);
        gantry.add(label);
      }
      group.add(gantry);
      this.group.add(group);
      this.junctions.push({ group, gantry, labels, ...junction });
    }
    for (const zone of [1, 2, 3]) {
      for (const exit of [false, true]) {
        const group = new Group();
        group.name = `feature-sign-${zone}-${exit ? 'exit' : 'entry'}`;
        const beam = new Mesh(this.box, this.gantryMaterial);
        beam.position.set(0, 5.8, 0);
        beam.scale.set(18, 0.3, 0.4);
        group.add(beam);
        for (const side of [-1, 1]) {
          const post = new Mesh(this.box, this.gantryMaterial);
          post.position.set(side * 9, 2.9, 0);
          post.scale.set(0.4, 5.8, 0.4);
          group.add(post);
        }
        const labels = (['real', 'sci-fi'] as const).map((target) => {
          const label = worldSign(target);
          label.name = `feature-transition-${target}`;
          label.position.set(0, 6.2, 0.55);
          label.visible = false;
          group.add(label);
          return label;
        });
        group.visible = false;
        this.group.add(group);
        this.featureSigns.push({ group, labels, zone, exit });
      }
    }
    for (let index = 0; index < 5; index++) {
      const group = new Group();
      group.name = `bridge-jump-${index + 1}`;
      const gap = new Mesh(ribbon(), this.gapMaterial);
      gap.name = 'jump-gap';
      gap.frustumCulled = false;
      group.add(gap);
      const rims: Mesh[] = [];
      for (let sideIndex = 0; sideIndex < 2; sideIndex++) {
        const rim = new Mesh(ribbon(), this.rimMaterial);
        rim.name = 'jump-rim';
        rim.frustumCulled = false;
        group.add(rim);
        rims.push(rim);
      }
      const ramp = new Mesh(ribbon(12), this.asphalt);
      ramp.name = 'jump-ramp';
      ramp.frustumCulled = false;
      group.add(ramp);
      const glows: Mesh[] = [];
      for (let side = 0; side < 2; side++) {
        const glow = new Mesh(ribbon(), this.dangerGlowMaterial);
        glow.frustumCulled = false;
        group.add(glow);
        glows.push(glow);
      }
      for (let i = 0; i < 3; i++) {
        const warning = new Mesh(this.cone, this.jumpMaterial);
        warning.scale.set(0.5, 0.8, 0.3);
        warning.rotation.x = Math.PI / 2;
        warning.position.set((i - 1) * 2, 0.3, 3.5);
        group.add(warning);
      }
      group.visible = false;
      this.group.add(group);
      this.jumps.push({ group, gap, rims, ramp, glows });
      const warningGroup = new Group();
      warningGroup.name = `jump-warning-${index + 1}`;
      const warningSign = sign('JUMP AHEAD', 0xffd54a);
      warningSign.position.set(0, 2.5, 0);
      const holdSign = sign('HOLD GAS', 0xffd54a);
      holdSign.position.set(0, 1.1, 0);
      const post = new Mesh(this.box, this.jumpMaterial);
      post.scale.set(0.25, 2.5, 0.25);
      post.position.set(-2.1, 1.25, 0);
      warningGroup.add(warningSign, holdSign, post);
      warningGroup.visible = false;
      this.group.add(warningGroup);
      this.jumpWarnings.push({ group: warningGroup, at: 0 });
    }
    this.applyTheme();
  }

  setEnvironment(environment: Environment): void {
    this.environment = environment;
    const sciFi = environment === 'sci-fi';
    this.groundMaterial.color.setHex(sciFi ? 0x172e50 : 0x263f2b);
    this.asphalt.color.setHex(sciFi ? 0x344b73 : 0x62696c);
    this.asphalt.roughness = sciFi ? 0.34 : 0.88;
    this.asphalt.metalness = sciFi ? 0.3 : 0.04;
    this.asphalt.map = sciFi ? this.sciFiMap : this.asphaltMap;
    this.asphalt.bumpMap = this.asphalt.map;
    this.asphalt.bumpScale = sciFi ? 0.03 : 0.075;
    this.asphalt.emissive.setHex(sciFi ? 0xffffff : 0);
    this.asphalt.emissiveMap = sciFi ? this.sciFiEmission : null;
    this.asphalt.emissiveIntensity = sciFi ? 0.72 : 0;
    this.asphalt.needsUpdate = true;
    this.roadMaterial.color.copy(this.asphalt.color);
    this.roadMaterial.roughness = this.asphalt.roughness;
    this.roadMaterial.metalness = this.asphalt.metalness;
    this.roadMaterial.map = this.asphalt.map;
    this.roadMaterial.bumpMap = this.asphalt.bumpMap;
    this.roadMaterial.bumpScale = this.asphalt.bumpScale;
    this.roadMaterial.emissive.copy(this.asphalt.emissive);
    this.roadMaterial.emissiveMap = this.asphalt.emissiveMap;
    this.roadMaterial.emissiveIntensity = this.asphalt.emissiveIntensity;
    this.roadMaterial.needsUpdate = true;
    this.splitAsphalt.color.copy(this.asphalt.color);
    this.splitAsphalt.map = sciFi ? this.sciFiMap : this.asphaltMap;
    this.splitAsphalt.bumpMap = this.splitAsphalt.map;
    this.splitAsphalt.bumpScale = sciFi ? 0.03 : 0.075;
    this.splitAsphalt.roughness = this.asphalt.roughness;
    this.splitAsphalt.metalness = this.asphalt.metalness;
    this.splitAsphalt.emissive.copy(this.asphalt.emissive);
    this.splitAsphalt.emissiveMap = this.asphalt.emissiveMap;
    this.splitAsphalt.emissiveIntensity = this.asphalt.emissiveIntensity;
    this.splitAsphalt.needsUpdate = true;
    for (const item of this.splits) {
      item.material.color.copy(this.splitAsphalt.color);
      item.material.map = this.splitAsphalt.map;
      item.material.bumpMap = this.splitAsphalt.bumpMap;
      item.material.bumpScale = this.splitAsphalt.bumpScale;
      item.material.roughness = this.splitAsphalt.roughness;
      item.material.metalness = this.splitAsphalt.metalness;
      item.material.emissive.copy(this.splitAsphalt.emissive);
      item.material.emissiveMap = this.splitAsphalt.emissiveMap;
      item.material.emissiveIntensity = this.splitAsphalt.emissiveIntensity;
      item.material.needsUpdate = true;
    }

    this.verge.color.setHex(sciFi ? 0x25345f : 0x9b805c);
    this.white.color.setHex(sciFi ? 0x75eeff : 0xf2edd7);
    this.lane.color.setHex(sciFi ? 0xb88bff : 0xe4e3cf);
    this.farLaneMaterial.color.copy(this.lane.color);
    this.white.emissive.setHex(sciFi ? 0x188ba8 : 0);
    this.lane.emissive.setHex(sciFi ? 0x642eb8 : 0);
    this.farLaneMaterial.emissive.copy(this.lane.emissive);
    this.gapMaterial.color.setHex(0x9b805c);
    this.edgeGlowMaterial.color.setHex(sciFi ? 0x62eaff : 0xffd27d);
    this.edgeGlowMaterial.opacity = sciFi ? 0.5 : 0.3;
    for (const bloom of this.edgeBlooms)
      bloom.mesh.visible = sciFi && !this.lowGraphics;
    for (const item of this.scenery) {
      item.natural.visible = !sciFi;
      item.neon.visible = sciFi;
      item.shadow.visible = !sciFi && !this.lowGraphics;
    }
    this.sceneryShadows.visible = !sciFi && !this.lowGraphics;
    this.gravelMesh.visible = !sciFi && !this.lowGraphics;
    this.ground.visible = !sciFi;
    this.extraTrees.visible = !sciFi;
    this.extraTrunks.visible = !sciFi;
    this.extraBranches.visible = !sciFi;
    this.hills.visible = !sciFi && !this.lowGraphics;
    this.grass.visible =
      !sciFi && !this.lowGraphics && this.theme.terrain === 'grass';
    this.ultraShrubs.visible =
      !sciFi && !this.lowGraphics && this.detail === 'ultra';
    this.flyoverSupports.visible = sciFi;
    this.applyTheme();
  }

  setBreaker(active: boolean, wide = false): void {
    this.breaker = active;
    this.breakerWide = wide;
    for (const item of this.splits) {
      item.tunnelRoof.visible = !active && this.tunnelShellVisible;
      item.tunnelHill.visible = !active && this.tunnelShellVisible;
      for (const wall of item.tunnelWalls) {
        wall.mesh.visible = !active || wide;
        wall.details.visible = !active || wide;
      }
      for (const sign of item.tunnelBonusSigns) sign.visible = false;
      for (const light of item.tunnelLights) light.visible = !active;
      for (const fan of item.tunnelFans) fan.group.visible = !active;
    }
  }

  setTunnelShellVisibility(visible: boolean): void {
    if (this.tunnelShellVisible === visible) return;
    this.tunnelShellVisible = visible;
    for (const item of this.splits) {
      item.tunnelRoof.visible = visible && !this.breaker;
      item.tunnelHill.visible = visible && !this.breaker;
    }
  }

  setDetail(detail: 'standard' | 'ultra'): void {
    if (this.detail === detail) return;
    this.detail = detail;
    const ultra = detail === 'ultra';
    this.extraTrees.count = this.lowGraphics ? 72 : ultra ? 216 : 144;
    this.extraTrunks.count = this.lowGraphics ? 24 : ultra ? 72 : 48;
    this.extraBranches.count = this.lowGraphics ? 48 : ultra ? 144 : 96;
    this.grass.count = this.lowGraphics ? 60 : ultra ? 180 : 120;
    this.ultraShrubs.visible = ultra && this.environment === 'real';
  }

  setLowGraphics(low: boolean): void {
    if (this.lowGraphics === low) return;
    this.lowGraphics = low;
    const ultra = this.detail === 'ultra';
    this.extraTrees.count = low ? 72 : ultra ? 216 : 144;
    this.extraTrunks.count = low ? 24 : ultra ? 72 : 48;
    this.extraBranches.count = low ? 48 : ultra ? 144 : 96;
    this.grass.count = low ? 60 : ultra ? 180 : 120;
    this.sceneryShadows.visible = !low && this.environment === 'real';
    this.gravelMesh.visible = !low && this.environment === 'real';
    this.hills.visible = !low && this.environment === 'real';
    this.ultraShrubs.visible =
      !low && this.detail === 'ultra' && this.environment === 'real';
    for (const item of this.scenery)
      item.shadow.visible = !low && this.environment === 'real';
    for (const bloom of this.edgeBlooms)
      bloom.mesh.visible = !low && this.environment === 'sci-fi';
    this.applyTheme();
  }

  setWeatherGraphics(enabled: boolean): void {
    this.weatherGraphics = enabled;
    this.weather.setGraphics(enabled);
  }

  setTheme(level: number): LevelTheme {
    this.level = level;
    this.splitZones = splitSchedule(level);
    this.theme = LEVEL_THEMES[level - 1] ?? LEVEL_THEMES[0];
    this.applyTheme();
    return this.theme;
  }

  setOcclusion(
    world: number,
    level: number,
    branch: number,
    cameraY = 16,
  ): void {
    if (this.level !== level) {
      this.level = level;
      this.splitZones = splitSchedule(level);
    }
    const track = splitProfile(world, level, branch, this.environment);
    const opposite = splitProfile(world, level, -branch, this.environment);
    const overlap = Math.max(
      0,
      1 - Math.abs(track.offset) / Math.max(1, track.lanes * 2),
    );
    const gap = opposite.height - track.height;
    const cameraAbove = Math.min(
      1,
      Math.max(0, (cameraY - opposite.height) / 2),
    );
    const strength =
      track.active && track.blend > 0.5 && gap > 0.1
        ? overlap *
          Math.min(1, gap / 2) *
          Math.min(1, (track.blend - 0.5) / 0.2) *
          cameraAbove
        : 0;
    for (const [index, item] of this.splits.entries()) {
      const zone = this.splitZones[Math.floor(index / 2)];
      const side = index % 2 === 0 ? -1 : 1;
      const current =
        !!zone &&
        world >= zone.at - SPLIT_TRANSITION &&
        world <= zone.at + zone.length + SPLIT_TRANSITION;
      const opacity = current && side === -branch ? 1 - strength * 0.72 : 1;
      const transparent = opacity < 0.999;
      if (item.material.transparent !== transparent)
        item.material.needsUpdate = true;
      item.material.opacity = opacity;
      item.material.transparent = transparent;
      item.material.depthWrite = !transparent;
    }
  }

  private applyTheme(): void {
    this.white.color.setHex(
      this.environment === 'sci-fi' ? 0x75eeff : 0xf2edd7,
    );
    this.lane.color.setHex(this.environment === 'sci-fi' ? 0xb88bff : 0xe4e3cf);
    this.farLaneMaterial.color.copy(this.lane.color);
    const terrain = this.terrainMaps[this.theme.terrain];
    this.groundMaterial.map = terrain.ground;
    this.groundMaterial.bumpMap = terrain.ground;
    this.hillMaterial.map = terrain.hill;
    this.hillMaterial.bumpMap = terrain.hill;
    this.groundMaterial.color.setHex(this.theme.ground).multiplyScalar(0.9);
    this.hillMaterial.color.setHex(this.theme.hill).multiplyScalar(0.8);
    const frost = this.level === 1;
    this.frostHillMaterial.bumpMap = terrain.hill;
    this.hills.geometry = frost ? this.frostMountain : this.plainHills;
    this.hills.material = frost ? this.frostHillMaterial : this.hillMaterial;
    this.extraTrees.geometry = frost ? this.frostPine : this.foliage;
    this.extraTrees.material = frost
      ? this.frostTreeMaterials[0]!
      : this.treeMaterial;
    for (const { mesh, near } of this.pineCrowns) {
      mesh.geometry = frost ? this.frostPine : this.foliage;
      mesh.material = frost
        ? this.frostTreeMaterials[near]!
        : this.nearGreen[near]!;
    }
    this.tunnelHillMaterial.map = terrain.ground;
    this.tunnelHillMaterial.bumpMap = terrain.ground;
    this.tunnelHillMaterial.color.setHex(this.theme.ground).multiplyScalar(0.9);
    this.tunnelHillMaterial.needsUpdate = true;
    this.treeMaterial.color.setHex(this.theme.tree).multiplyScalar(0.75);
    this.nearGreen[0]!.color.setHex(this.theme.tree).multiplyScalar(0.7);
    this.nearGreen[1]!.color.setHex(this.theme.tree).multiplyScalar(0.55);
    this.bushMaterial.color.setHex(
      this.theme.terrain === 'snow'
        ? 0x6b9594
        : this.theme.terrain === 'sand'
          ? 0x73874f
          : this.theme.terrain === 'gravel'
            ? 0x5b7851
            : 0x3d8053,
    );
    this.grassMaterial.color.copy(this.bushMaterial.color);
    this.grass.visible =
      !this.lowGraphics &&
      this.environment === 'real' &&
      this.theme.terrain === 'grass';
    this.riverMaterial.color.setHex(this.theme.water).multiplyScalar(0.75);
    this.beachMaterial.color.setHex(this.theme.sand).multiplyScalar(0.85);
    this.river.visible = this.environment === 'real' && this.theme.river;
    this.beach.visible = this.environment === 'real' && this.theme.river;
    this.weather.setWeather(
      this.theme.weather,
      this.environment,
      this.lowGraphics,
    );
    this.weather.setGraphics(this.weatherGraphics);
    this.white.emissive.setHex(
      this.environment === 'sci-fi'
        ? 0x188ba8
        : this.theme.lighting === 'night'
          ? 0x314b60
          : 0,
    );
    this.lane.emissive.setHex(
      this.environment === 'sci-fi'
        ? 0x642eb8
        : this.theme.lighting === 'night'
          ? 0x263b55
          : 0,
    );
    this.white.emissiveIntensity = this.environment === 'sci-fi' ? 1.25 : 0.75;
    this.lane.emissiveIntensity = this.environment === 'sci-fi' ? 1.15 : 0.75;
    this.farLaneMaterial.emissive.copy(this.lane.emissive);
    this.farLaneMaterial.emissiveIntensity = this.lane.emissiveIntensity;
  }

  private updateSplitDashes(
    reference: number,
    level: number,
    bend: number,
    scrollOffset = 0,
  ): void {
    let count = 0;
    const ramp =
      this.environment === 'sci-fi'
        ? spaceRamp(level, this.splitZones)
        : undefined;
    for (const zone of this.splitZones) {
      const start = Math.max(zone.at - SPLIT_TRANSITION, reference - 35);
      const end = Math.min(
        zone.at + zone.length + SPLIT_TRANSITION,
        reference + CONFIG.splitDrawDistance,
      );
      if (start > end) continue;
      const phase = ((scrollOffset % 7) + 7) % 7;
      const first = Math.ceil(start / 7) * 7 + phase;
      const special = !!featureWorld(level, zone.id);
      for (const side of special ? [1] : [-1, 1]) {
        for (let lane = 1; lane < zone.lanes; lane++) {
          for (let world = first; world <= end; world += 7) {
            if (count >= this.splitDashes.count) break;
            const track = splitProfile(world, level, side, this.environment);
            if (!track.active) continue;
            const branch = splitRibbonGeometry(
              world,
              level,
              side,
              zone.lanes * 4,
            );
            const offset =
              branch.offset + (lane / zone.lanes - 0.5) * branch.width;
            const point = roadPoint(world, reference, bend, level, offset);
            const fade = Math.max(
              0.35,
              Math.min(1, track.blend / CONFIG.splitMarkingFade),
            );
            this.splitDashDummy.position.set(
              point.x,
              track.height +
                0.09 +
                (ramp ? spaceRampHeight(world, ramp.at) : 0),
              point.z,
            );
            this.splitDashDummy.rotation.set(0, point.heading, 0);
            this.splitDashDummy.scale.set(0.2 * fade, 0.05, 1.7);
            this.splitDashDummy.updateMatrix();
            this.splitDashes.setMatrixAt(count++, this.splitDashDummy.matrix);
          }
        }
      }
    }
    this.splitDashDummy.scale.setScalar(0);
    this.splitDashDummy.updateMatrix();
    for (let index = count; index < this.splitDashCount; index++)
      this.splitDashes.setMatrixAt(index, this.splitDashDummy.matrix);
    this.splitDashCount = count;
    this.splitDashes.visible = count > 0;
    this.splitDashes.instanceMatrix.needsUpdate = true;
  }

  private updateTunnelWallDetails(
    wall: { edge: number; panels: InstancedMesh; ribs: InstancedMesh },
    start: number,
    end: number,
    level: number,
    bend: number,
    side: number,
    width: number,
    reference: number,
  ): void {
    const origin = roadPoint(start, reference, bend, level);
    for (const [mesh, spacing, offset, height, depth] of [
      [wall.panels, 8, 4, 1.3, 5.8],
      [wall.ribs, 16, 8, 6.2, 0.42],
    ] as const) {
      for (let index = 0; index < mesh.count; index++) {
        const world = start + offset + index * spacing;
        if (world >= end) this.tunnelDetailDummy.scale.setScalar(0);
        else {
          const track = splitProfile(world, level, side, 'real');
          const branch = splitRibbonGeometry(world, level, side, width);
          const location = roadPoint(
            world,
            reference,
            bend,
            level,
            branch.offset + wall.edge * (branch.width / 2 - 0.15),
          );
          this.tunnelDetailDummy.position.set(
            location.x - origin.x,
            track.height + height / 2 + 0.05,
            location.z,
          );
          this.tunnelDetailDummy.rotation.set(0, location.heading, 0);
          this.tunnelDetailDummy.scale.set(0.26, height, depth);
        }
        this.tunnelDetailDummy.updateMatrix();
        mesh.setMatrixAt(index, this.tunnelDetailDummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  update(
    distance: number,
    jumps: readonly Jump[] = JUMPS,
    bend = 1,
    patches: readonly RoadPatch[] = [],
    time = 0,
    obstacles: readonly RoadObstacle[] = [],
    level = 1,
    playerX = 0,
    featureExit?: Environment,
    branch = 1,
  ): void {
    if (this.level !== level) {
      this.level = level;
      this.splitZones = splitSchedule(level);
    }
    if (this.scrollLevel !== level) {
      this.scrollLevel = level;
      this.scrollDistance = distance;
      this.lastDistance = distance;
      this.lastScrollStep = 0;
    } else {
      const delta = distance - this.lastDistance;
      this.scrollDistance = roadScrollDistance(
        this.scrollDistance,
        this.lastDistance,
        distance,
        this.lastScrollStep,
      );
      if (delta > 0 && delta < 50) this.lastScrollStep = delta;
      this.lastDistance = distance;
    }
    const scroll = this.scrollDistance;
    this.asphaltMap.offset.y = 0;
    this.sciFiMap.offset.y = 0;
    this.waterMap.offset.x = scroll / 180;
    this.waterMap.offset.y = scroll / 140;
    const sceneryStart = distance - 28;
    const playerWorld = distance - CONFIG.playerZ;
    const groundAt = (world: number) => groundHeight(world, level) + 0.12;
    const point = (world: number, offset = 0) =>
      roadPoint(world, playerWorld, bend, level, offset);
    const center = (world: number) => point(world).x;
    const depth = (world: number) => point(world).z;
    this.visiblePatches.length = 0;
    for (const patch of patches) {
      if (
        splitProfile(patch.at, level, 1).blend === 0 &&
        splitProfile(patch.at + patch.length, level, 1).blend === 0
      )
        this.visiblePatches.push(patch);
    }
    if (this.groundMaterial.map) {
      this.groundMaterial.map.offset.x = 0;
      this.groundMaterial.map.offset.y = scroll / (GROUND_SIZE / 12);
    }
    if (this.ground.visible) {
      this.ground.position.x = center(playerWorld);
      const groundPositions = this.ground.geometry.getAttribute('position');
      const groundUV = this.ground.geometry.getAttribute('uv');
      for (let i = 0; i < groundPositions.count; i++) {
        const x = (groundUV.getX(i) - 0.5) * GROUND_SIZE;
        const y = (groundUV.getY(i) - 0.5) * GROUND_SIZE;
        const world = distance + 70 + y;
        const location = point(world, x);
        groundPositions.setXYZ(
          i,
          location.x - this.ground.position.x,
          this.ground.position.z - location.z,
          groundHeight(world, level),
        );
      }
      groundPositions.needsUpdate = true;
      this.ground.geometry.computeVertexNormals();
      this.ground.geometry.computeBoundingSphere();
    }
    if (this.river.visible || this.beach.visible) {
      this.river.position.set(center(sceneryStart), 0, depth(sceneryStart));
      this.beach.position.set(center(sceneryStart), 0, depth(sceneryStart));
      if (this.river.visible)
        updateShoreRibbon(
          this.river,
          sceneryStart,
          190,
          bend,
          level,
          playerWorld,
          'water',
        );
      if (this.beach.visible)
        updateShoreRibbon(
          this.beach,
          sceneryStart,
          190,
          bend,
          level,
          playerWorld,
          'beach',
        );
    }
    for (const [index, item] of this.obstacles.entries()) {
      const obstacle = obstacles[index];
      item.group.visible =
        !!obstacle &&
        distance - obstacle.at > -160 &&
        distance - obstacle.at < 35 &&
        !splitProfile(obstacle.at, level, 1).active;
      if (!obstacle) continue;
      item.group.name = `road-obstacle-${obstacle.id}`;
      item.hay.visible = obstacle.kind === 'hay';
      item.signal.visible = obstacle.kind === 'signal';
      item.sign.visible = obstacle.kind === 'sign';
      item.group.scale.x = obstacle.kind === 'sign' ? -obstacle.side : 1;
      const offset = obstacle.kind === 'hay' ? 0.4 : 1;
      const location = point(
        obstacle.at,
        obstacle.side * (roadWidth(obstacle.at) / 2 + offset),
      );
      item.group.position.set(location.x, groundAt(obstacle.at), location.z);
      item.group.rotation.y = location.heading;
    }
    for (
      let index = 0;
      this.extraTrunks.visible && index < this.extraTrunks.count;
      index++
    ) {
      const side = index % 2 === 0 ? -1 : 1;
      const z =
        ((index * 3.75 + scroll + (index >= 48 ? 1.875 : 0)) % 180) - 150;
      const world = distance - z;
      const offset =
        sceneryOffset(world, level, side, 0) -
        roadWidth(world) / 2 +
        6 +
        (index % 3) * 2;
      const clear = roadsideClear(world, side, level, obstacles, jumps);
      const location = point(world, side * (roadWidth(world) / 2 + offset));
      const x = location.x;
      const scale = clear ? (0.95 + (index % 4) * 0.15) * visibilityFade(z) : 0;
      this.gravelDummy.position.set(
        x,
        0.9 * scale + groundAt(world),
        location.z,
      );
      this.gravelDummy.scale.set(scale, scale, scale);
      this.gravelDummy.rotation.set(0, index * 0.7, 0);
      this.gravelDummy.updateMatrix();
      this.extraTrunks.setMatrixAt(index, this.gravelDummy.matrix);
      for (let crown = 0; crown < 3; crown++) {
        this.gravelDummy.position.set(
          x,
          (1.8 + crown * 0.65) * scale + groundAt(world),
          location.z,
        );
        this.gravelDummy.scale.set(
          (1.05 - crown * 0.22) * scale,
          (0.9 - crown * 0.1) * scale,
          (1.05 - crown * 0.22) * scale,
        );
        this.gravelDummy.updateMatrix();
        this.extraTrees.setMatrixAt(index * 3 + crown, this.gravelDummy.matrix);
      }
      for (let branch = 0; branch < 2; branch++) {
        const sideBranch = branch === 0 ? -1 : 1;
        this.gravelDummy.position.set(
          x + sideBranch * 0.4,
          (branch === 0 ? 1.5 : 2.1) * scale + groundAt(world),
          location.z,
        );
        this.gravelDummy.scale.setScalar(scale);
        this.gravelDummy.rotation.z = sideBranch * 0.65;
        this.gravelDummy.updateMatrix();
        this.extraBranches.setMatrixAt(
          index * 2 + branch,
          this.gravelDummy.matrix,
        );
      }
    }
    if (this.extraTrunks.visible) {
      this.extraTrees.instanceMatrix.needsUpdate = true;
      this.extraTrunks.instanceMatrix.needsUpdate = true;
      this.extraBranches.instanceMatrix.needsUpdate = true;
    }
    for (
      let index = 0;
      this.grass.visible && index < this.grass.count;
      index++
    ) {
      const side = index % 2 === 0 ? -1 : 1;
      const z =
        ((index * 1.5 + scroll + (index >= 120 ? 0.75 : 0)) % 180) - 150;
      const world = distance - z;
      const location = point(
        world,
        side * (roadWidth(world) / 2 + 3 + (index % 4) * 1.3),
      );
      const clear = roadsideClear(world, side, level, obstacles, jumps);
      const scale = clear ? (0.6 + (index % 4) * 0.18) * visibilityFade(z) : 0;
      this.gravelDummy.position.set(
        location.x,
        groundAt(world) + 0.2 * scale,
        location.z,
      );
      this.gravelDummy.scale.set(scale, scale, scale);
      this.gravelDummy.rotation.set(0, index * 1.7, ((index % 3) - 1) * 0.25);
      this.gravelDummy.updateMatrix();
      this.grass.setMatrixAt(index, this.gravelDummy.matrix);
    }
    if (this.grass.visible) this.grass.instanceMatrix.needsUpdate = true;
    if (this.ultraShrubs.visible) {
      for (let index = 0; index < this.ultraShrubs.count; index++) {
        const side = index % 2 === 0 ? -1 : 1;
        const z = ((index * 2.8125 + scroll + 1.4) % 180) - 150;
        const world = distance - z;
        const offset = 4.5 + (index % 4) * 1.2;
        const location = point(world, side * (roadWidth(world) / 2 + offset));
        const clear = roadsideClear(world, side, level, obstacles, jumps);
        const scale = clear
          ? (0.65 + (index % 5) * 0.13) * visibilityFade(z)
          : 0;
        this.gravelDummy.position.set(
          location.x,
          groundAt(world) + 0.28 * scale,
          location.z,
        );
        this.gravelDummy.scale.set(scale, scale * 0.7, scale * 0.9);
        this.gravelDummy.rotation.set(0, index * 1.7, 0);
        this.gravelDummy.updateMatrix();
        this.ultraShrubs.setMatrixAt(index, this.gravelDummy.matrix);
      }
      this.ultraShrubs.instanceMatrix.needsUpdate = true;
    }
    for (let index = 0; this.hills.visible && index < 12; index++) {
      const side = index % 2 === 0 ? -1 : 1;
      const z = ((index * 29 + scroll) % 200) - 150;
      const world = distance - z;
      const location = point(
        world,
        side *
          (roadWidth(world) / 2 +
            48 +
            (index % 3) * 6 +
            splitClearance(world, level) +
            shoreProfile(world, level).water * 8),
      );
      const fade = hillVisibility(z);
      this.gravelDummy.position.set(
        location.x,
        groundHeight(world, level),
        location.z,
      );
      this.gravelDummy.scale.set(
        (10 + (index % 3) * 2) * fade,
        (5 + (index % 4) + 4 * splitProfile(world, level, 1).blend) *
          (level === 1 ? 2.2 : 1) *
          fade,
        (12 + (index % 3) * 3) * fade,
      );
      this.gravelDummy.rotation.set(0, index, 0);
      this.gravelDummy.updateMatrix();
      this.hills.setMatrixAt(index, this.gravelDummy.matrix);
    }
    if (this.hills.visible) this.hills.instanceMatrix.needsUpdate = true;
    this.weather.update(
      time,
      center(playerWorld),
      level,
      tunnelSkyOccluded(playerWorld, level, this.environment),
      distance,
      bend,
      branch,
      this.environment,
    );
    if (this.preview) this.weather.group.visible = false;
    for (const glow of this.edgeGlows) {
      const blend = splitProfile(playerWorld, level, 1).blend;
      this.edgeGlowMaterial.opacity =
        (this.environment === 'sci-fi' ? 0.5 : 0.3) * (1 - blend);
      glow.mesh.position.set(center(distance - 28), 0, depth(distance - 28));
      updateRibbon(
        glow.mesh,
        distance - 28,
        280,
        bend,
        0.06,
        glow.side * 0.99,
        0.14,
        level,
        playerWorld,
      );
    }
    for (const bloom of this.edgeBlooms) {
      if (!bloom.mesh.visible) continue;
      const blend = splitProfile(playerWorld, level, 1).blend;
      this.edgeBloomMaterial.opacity = 0.35 * (1 - blend);
      bloom.mesh.position.set(center(distance - 28), 0, depth(distance - 28));
      updateRibbon(
        bloom.mesh,
        distance - 28,
        280,
        bend,
        0.13,
        bloom.side * 0.99,
        0.13,
        level,
        playerWorld,
      );
    }
    const zones = this.splitZones;
    this.flyoverSupports.visible =
      this.environment === 'sci-fi' &&
      zones.some(
        (zone) =>
          featureKind(level, zone.id, this.environment) === 'flyover' &&
          distance - zone.at > -CONFIG.splitDrawDistance &&
          distance - zone.at - zone.length < SPLIT_TRANSITION + 35,
      );
    for (let index = 0; index < this.flyoverSupports.count; index++) {
      const zone = zones[Math.floor(index / 4)];
      const side = index % 4 < 2 ? -1 : 1;
      const fraction = index % 2 === 0 ? 0.25 : 0.75;
      if (
        !zone ||
        featureKind(level, zone.id, this.environment) !== 'flyover'
      ) {
        this.flyoverDummy.scale.setScalar(0);
      } else {
        const world = zone.at + zone.length * fraction;
        const track = splitProfile(world, level, side, this.environment);
        const branch = splitRibbonGeometry(world, level, side, zone.lanes * 4);
        const location = point(
          world,
          branch.offset + side * (branch.width / 2 - 0.4),
        );
        const ground = groundAt(world);
        this.flyoverDummy.position.set(
          location.x,
          (track.height + ground) / 2,
          location.z,
        );
        this.flyoverDummy.rotation.y = location.heading;
        this.flyoverDummy.scale.set(
          0.45,
          Math.max(0, track.height - ground),
          0.65,
        );
      }
      this.flyoverDummy.updateMatrix();
      this.flyoverSupports.setMatrixAt(index, this.flyoverDummy.matrix);
    }
    this.flyoverSupports.instanceMatrix.needsUpdate = true;
    for (const [index, group] of this.splitSigns.entries()) {
      const zone = zones[index];
      group.visible =
        !!zone &&
        !featureWorld(level, zone.id) &&
        distance - (zone.at - 120) > -160 &&
        distance - (zone.at - 120) < 35 &&
        !obstacles.some(
          (obstacle) =>
            obstacle.side === 1 && Math.abs(obstacle.at - (zone.at - 120)) < 12,
        ) &&
        !jumps.some((jump) => Math.abs(jump.at - 150 - (zone.at - 120)) < 12);
      if (zone) {
        const location = point(
          zone.at - 120,
          roadWidth(zone.at - 120) / 2 + 2.5,
        );
        group.position.set(location.x, 0, location.z);
        group.position.y = groundAt(zone.at - 120);
        group.rotation.y = location.heading;
      }
    }
    for (const [index, item] of this.splits.entries()) {
      const zone = zones[Math.floor(index / 2)];
      const side = index % 2 === 0 ? -1 : 1;
      const special = !!zone && !!featureWorld(level, zone.id);
      item.group.visible =
        !!zone &&
        (!special || side === 1) &&
        distance - zone.at > -CONFIG.splitDrawDistance &&
        distance - zone.at - zone.length < SPLIT_TRANSITION + 35;
      if (!zone || !item.group.visible) {
        item.tunnel.visible = false;
        continue;
      }
      const start = zone.at - SPLIT_TRANSITION;
      const length = zone.length + SPLIT_TRANSITION * 2;
      const width = zone.lanes * 4;
      const feature = featureKind(level, zone.id, this.environment);
      item.group.position.set(center(start), 0, 0);
      updateSplitRibbon(
        item.road,
        start,
        length,
        level,
        bend,
        side,
        width,
        0,
        0.04,
        playerWorld,
        width,
        this.environment,
      );
      for (const [edgeIndex, edge] of item.edges.entries())
        updateSplitRibbon(
          edge,
          start,
          length,
          level,
          bend,
          side,
          0.18,
          (edgeIndex === 0 ? -1 : 1) * (width / 2 - 0.1),
          0.08,
          playerWorld,
          width,
          this.environment,
        );
      for (const rail of item.rails) {
        rail.wall.visible = !feature;
        rail.cap.visible = !feature;
        updateBarrierRibbon(
          rail.wall,
          start,
          length,
          level,
          bend,
          side,
          rail.edge,
          width,
          playerWorld,
          false,
          this.environment,
        );
        updateBarrierRibbon(
          rail.cap,
          start,
          length,
          level,
          bend,
          side,
          rail.edge,
          width,
          playerWorld,
          true,
          this.environment,
        );
      }
      item.tunnel.visible = feature === 'tunnel';
      if (item.tunnel.visible) {
        item.tunnelRoof.visible = !this.breaker && this.tunnelShellVisible;
        item.tunnelHill.visible = !this.breaker && this.tunnelShellVisible;
        for (const wall of item.tunnelWalls) {
          wall.mesh.visible = !this.breaker || this.breakerWide;
          wall.details.visible = wall.mesh.visible;
        }
        for (const light of item.tunnelLights) light.visible = !this.breaker;
        for (const fan of item.tunnelFans) fan.group.visible = !this.breaker;
        for (const wall of item.tunnelWalls) {
          updateTunnelRibbon(
            wall.mesh,
            start,
            length,
            level,
            bend,
            side,
            width,
            playerWorld,
            wall.edge,
            0.05,
            CONFIG.tunnelHeight,
          );
          this.updateTunnelWallDetails(
            wall,
            start,
            start + length,
            level,
            bend,
            side,
            width,
            playerWorld,
          );
        }
        const bonus = breakerLevel(level) && zone.id === 1;
        const entry = breakerEntry(level);
        const signSide = Math.sign(breakerPickupLane(level));
        for (const [signIndex, sign] of item.tunnelBonusSigns.entries()) {
          const at =
            entry === undefined ? undefined : entry + 18 + signIndex * 62;
          sign.visible =
            bonus &&
            !this.breaker &&
            at !== undefined &&
            distance - at > -155 &&
            distance - at < 28;
          if (!sign.visible || at === undefined) continue;
          const track = splitProfile(at, level, side, 'real');
          const location = point(at);
          sign.position.set(
            location.x - center(start),
            track.height,
            location.z,
          );
          sign.rotation.y = location.heading;
          for (const direction of [-1, 1]) {
            const board = sign.getObjectByName(
              `tunnel-bonus-sign-${direction < 0 ? 'left' : 'right'}`,
            );
            if (board) board.visible = direction === signSide;
          }
        }
        for (const [lightIndex, light] of item.tunnelLights.entries()) {
          const world =
            start +
            length * ((lightIndex + 1) / (item.tunnelLights.length + 1));
          const track = splitProfile(world, level, side, 'real');
          const location = point(world);
          light.position.set(
            location.x - center(start),
            track.height + CONFIG.tunnelHeight - 0.3,
            location.z,
          );
          light.rotation.y = location.heading;
        }
        for (const [fanIndex, fan] of item.tunnelFans.entries()) {
          const world = zone.at + zone.length * ((fanIndex + 0.5) / 4);
          const track = splitProfile(world, level, side, 'real');
          const location = point(world, fanIndex % 2 === 0 ? -1.5 : 1.5);
          fan.group.position.set(
            location.x - center(start),
            track.height + CONFIG.tunnelHeight - 0.7,
            location.z,
          );
          fan.group.rotation.y = location.heading;
          fan.rotor.rotation.z = time * 7 + fanIndex;
        }
        updateTunnelRibbon(
          item.tunnelRoof,
          start,
          length,
          level,
          bend,
          side,
          width,
          playerWorld,
          0,
          CONFIG.tunnelHeight,
          CONFIG.tunnelHeight,
        );
        updateTunnelHill(
          item.tunnelHill,
          start,
          length,
          level,
          bend,
          side,
          width,
          playerWorld,
        );
        for (const [portalIndex, portal] of item.tunnelPortals.entries()) {
          const world = portalIndex === 0 ? start : start + length;
          const track = splitProfile(world, level, side, 'real');
          const half = splitRibbonGeometry(world, level, side, width).width / 2;
          const location = point(world);
          const h = CONFIG.tunnelHeight;
          portal.position.set(
            location.x - center(start),
            track.height,
            location.z,
          );
          portal.rotation.y = location.heading;
          const layout = [
            { x: -(half + 0.9), y: (h + 1.8) / 2, w: 1.8, h: h + 1.8, d: 1.4 },
            { x: half + 0.9, y: (h + 1.8) / 2, w: 1.8, h: h + 1.8, d: 1.4 },
            { x: 0, y: h + 0.9, w: half * 2 + 3.6, h: 1.8, d: 1.4 },
            { x: 0, y: h + 2.1, w: half * 2 + 5.2, h: 0.7, d: 2 },
          ];
          for (const [partIndex, part] of portal.children.entries()) {
            const box = layout[partIndex]!;
            part.position.set(box.x, box.y, 0);
            part.scale.set(box.w, box.h, box.d);
          }
        }
      }
    }
    this.updateSplitDashes(playerWorld, level, bend, scroll - distance);
    for (const strip of this.strips) {
      const segment = roadSurfaceSegment(
        distance - strip.z,
        strip.depth ?? 5,
        jumps,
        level,
        zones,
      );
      strip.mesh.visible = !!segment;
      if (!segment) continue;
      const world = segment.center;
      const location = point(world);
      const start = world - segment.depth / 2;
      const end = world + segment.depth / 2;
      const patch = this.visiblePatches.find(
        (item) => item.at < end && item.at + item.length > start,
      );
      strip.mesh.material = patch ? this.roadMaterial : this.asphalt;
      if (patch) setRoadPatch(strip.mesh, patch);
      strip.mesh.position.set(location.x, 0, 0);
      strip.mesh.rotation.y = 0;
      updateRoadRibbon(
        strip.mesh,
        world - segment.depth / 2,
        world + segment.depth / 2,
        playerWorld,
        bend,
        level,
        location.x,
        () => 0,
        (at) => roadWidth(at) * mainRoadBlend(splitProfile(at, level, 1).blend),
        0,
      );
    }
    for (const [index, strip] of this.verges.entries()) {
      const side = index % 2 === 0 ? -1 : 1;
      const z = Math.round(strip.z * 10) / 10;
      const segment = roadSurfaceSegment(
        distance - z,
        strip.depth ?? 5,
        jumps,
        level,
        zones,
      );
      strip.mesh.visible = !!segment;
      if (!segment) continue;
      const world = segment.center;
      const location = point(world, side * (roadWidth(world) / 2 + 1.1));
      strip.mesh.position.set(location.x, 0, 0);
      strip.mesh.rotation.y = 0;
      updateRoadRibbon(
        strip.mesh,
        world - segment.depth / 2,
        world + segment.depth / 2,
        playerWorld,
        bend,
        level,
        location.x,
        (at) =>
          side *
          (roadWidth(at) / 2 + 1.1) *
          mainRoadBlend(splitProfile(at, level, 1).blend),
        (at) => 2.2 * mainRoadBlend(splitProfile(at, level, 1).blend),
        -0.02,
      );
      const junction = junctionAt(world, level);
      strip.mesh.visible = strip.mesh.visible && junction?.side !== side;
    }
    for (const [index, strip] of this.edges.entries()) {
      const side = index % 2 === 0 ? -1 : 1;
      const z = Math.round(strip.z * 10) / 10;
      const segment = roadSurfaceSegment(
        distance - z,
        strip.depth ?? 5,
        jumps,
        level,
        zones,
      );
      strip.mesh.visible = !!segment;
      if (!segment) continue;
      const world = segment.center;
      const location = point(world, side * (roadWidth(world) / 2 - 0.17));
      strip.mesh.position.set(location.x, 0, 0);
      strip.mesh.rotation.y = 0;
      updateRoadRibbon(
        strip.mesh,
        world - segment.depth / 2,
        world + segment.depth / 2,
        playerWorld,
        bend,
        level,
        location.x,
        (at) =>
          side *
          (roadWidth(at) / 2 - 0.17) *
          mainRoadBlend(splitProfile(at, level, 1).blend),
        (at) => 0.16 * mainRoadBlend(splitProfile(at, level, 1).blend),
        0.08,
      );
      const junction = junctionAt(world, level);
      strip.mesh.visible = strip.mesh.visible && junction?.side !== side;
    }
    for (let index = 0; index < this.dashes.length; index++) {
      const strip = this.dashes[index]!;
      const lane = (index % 3) - 1;
      const z =
        ((Math.round(strip.z * 1000) / 1000 + scroll) % 280) -
        CONFIG.roadMarkingDrawDistance;
      const segment = roadSurfaceSegment(
        distance - z,
        1.7,
        jumps,
        level,
        zones,
      );
      const blend = splitProfile(distance - z, level, 1).blend;
      strip.marker.visible = !!segment && blend < 0.15;
      if (!strip.marker.visible) {
        this.dashDummy.scale.setScalar(0);
        this.dashDummy.updateMatrix();
        this.dashInstances.setMatrixAt(index, this.dashDummy.matrix);
      }
      if (!segment) continue;
      const world = segment.center;
      const location = point(world, (lane * roadWidth(world)) / 4);
      strip.marker.position.set(location.x, 0.08, location.z);
      strip.marker.scale.x = 0.13 * (1 - blend / 0.15);
      strip.marker.scale.z = segment.depth;
      strip.marker.rotation.y = location.heading;
      if (strip.marker.visible) {
        this.dashDummy.position.copy(strip.marker.position);
        this.dashDummy.rotation.copy(strip.marker.rotation);
        this.dashDummy.scale.copy(strip.marker.scale);
        this.dashDummy.updateMatrix();
        this.dashInstances.setMatrixAt(index, this.dashDummy.matrix);
      }
    }
    this.dashInstances.instanceMatrix.needsUpdate = true;
    for (const [index, dash] of this.farDashes.entries()) {
      const lane = index - 1;
      const start = distance + CONFIG.roadMarkingDrawDistance + 5;
      const end = distance + 320;
      const origin = point(start);
      dash.position.set(origin.x, 0, 0);
      updateRoadRibbon(
        dash,
        start,
        end,
        playerWorld,
        bend,
        level,
        origin.x,
        (world) => (lane * roadWidth(world)) / 4,
        (world) =>
          0.28 *
          mainRoadBlend(splitProfile(world, level, 1).blend) *
          (jumps.some(
            (jump) => world >= jump.at && world <= jump.at + jump.length,
          )
            ? 0
            : 1),
        0.085,
      );
    }
    for (let index = 0; index < this.scenery.length; index++) {
      const item = this.scenery[index]!;
      const z = ((item.z + scroll) % 180) - 150;
      const world = distance - z;
      const location = point(
        world,
        item.side * sceneryOffset(world, level, item.side, item.variant),
      );
      item.mesh.visible =
        (!this.lowGraphics || index % 2 === 0) &&
        (this.environment === 'real' || item.z % 27.5 === 0) &&
        roadsideClear(world, item.side, level, obstacles, jumps);
      const height =
        this.environment === 'sci-fi'
          ? splitProfile(world, level, branch, 'sci-fi').height + 0.6
          : groundAt(world);
      item.mesh.position.set(location.x, height, location.z);
      item.mesh.rotation.y = location.heading;
      const size =
        item.variant === 0
          ? 1.2 + (item.z % 3) * 0.08
          : item.variant === 1
            ? 1.25
            : 1.15;
      item.mesh.scale.setScalar(size * visibilityFade(z));
      item.mesh.userData.world = world;
      item.mesh.userData.side = item.side;
      item.mesh.userData.kind =
        item.variant === 0 ? 'tree' : item.variant === 1 ? 'rock' : 'bush';
      if (this.sceneryShadows.visible) {
        if (item.mesh.visible) {
          item.mesh.updateMatrix();
          this.sceneryShadowDummy.matrix
            .copy(item.mesh.matrix)
            .multiply(item.shadow.matrix);
        } else this.sceneryShadowDummy.matrix.makeScale(0, 0, 0);
        this.sceneryShadows.setMatrixAt(index, this.sceneryShadowDummy.matrix);
      }
    }
    if (this.sceneryShadows.visible)
      this.sceneryShadows.instanceMatrix.needsUpdate = true;
    for (const item of this.roadside) {
      const z = ((item.z + scroll) % 180) - 150;
      const world = distance - z;
      const shore = shoreProfile(world, level).water;
      const offset = roadWidth(world) / 2 + item.offset;
      const location = point(
        world,
        item.side * (offset + splitClearance(world, level)),
      );
      item.group.visible =
        this.environment === 'real' &&
        roadsideClear(world, item.side, level, obstacles, jumps) &&
        (item.kind !== 'fence' || shore > 0.2) &&
        (item.kind !== 'animal' || item.side > 0 || shore < 0.2);
      item.group.position.set(location.x, groundAt(world), location.z);
      item.group.rotation.y = location.heading;
      item.group.scale.setScalar(visibilityFade(z));
      if (item.head)
        item.head.rotation.x = 0.2 + Math.sin(time * 1.5 + item.z) * 0.18;
    }
    for (
      let index = 0;
      this.gravelMesh.visible && index < this.gravel.length;
      index++
    ) {
      const item = this.gravel[index]!;
      const z = ((item.z + scroll) % 180) - 150;
      const world = distance - z;
      const location = point(
        world,
        item.side * (roadWidth(world) / 2 + item.offset),
      );
      this.gravelDummy.position.set(
        location.x,
        groundAt(world) + 0.07,
        location.z,
      );
      this.gravelDummy.rotation.set(index * 0.4, index * 1.7, index * 0.2);
      const clear =
        !splitProfile(world, level, 1).active &&
        roadsideClear(world, item.side, level, obstacles, jumps);
      const fade = visibilityFade(z);
      this.gravelDummy.scale.set(
        clear ? (0.12 + (index % 3) * 0.06) * fade : 0,
        clear ? 0.08 * fade : 0,
        clear ? (0.12 + (index % 4) * 0.05) * fade : 0,
      );
      this.gravelDummy.updateMatrix();
      this.gravelMesh.setMatrixAt(index, this.gravelDummy.matrix);
    }
    if (this.gravelMesh.visible)
      this.gravelMesh.instanceMatrix.needsUpdate = true;
    for (const item of this.junctions) {
      const junction = junctionSchedule(level).find(
        (entry) => entry.id === item.id,
      );
      if (!junction) {
        item.group.visible = false;
        continue;
      }
      const z = distance - junction.at;
      item.group.visible = !this.preview && z > -160 && z < 35;
      if (this.preview) continue;
      const location = point(
        junction.at,
        junction.side * (roadWidth(junction.at) / 2),
      );
      item.group.position.set(
        location.x,
        0.02 + groundAt(junction.at),
        location.z,
      );
      item.group.rotation.y = location.heading;
      const width = roadWidth(junction.at);
      item.gantry.position.x = (-junction.side * width) / 2;
      const leftPost = item.gantry.getObjectByName('gantry-left-post');
      const rightPost = item.gantry.getObjectByName('gantry-right-post');
      const beam = item.gantry.getObjectByName('gantry-beam');
      if (leftPost) leftPost.position.x = -width / 2 - 1;
      if (rightPost) rightPost.position.x = width / 2 + 1;
      if (beam) beam.scale.x = width + 2;
      const transition = junctionTransition(
        junction,
        this.environment,
        junctionRoute(junction, playerX),
      );
      if (z < -160 || z >= 35) item.displayed = undefined;
      else if (z < CONFIG.playerZ || !item.displayed)
        item.displayed = transition;
      const displayed = item.displayed;
      item.gantry.visible = !!displayed;
      for (const label of item.labels) {
        label.visible =
          !!displayed && label.name === `transition-${displayed.target}`;
        label.position.x =
          displayed?.direction === 'straight' ? 0 : (junction.side * width) / 4;
      }
    }
    for (const item of this.featureSigns) {
      const zone = splitSchedule(level).find((entry) => entry.id === item.zone);
      const environment = zone ? featureWorld(level, zone.id) : undefined;
      if (!zone || !environment) {
        item.group.visible = false;
        item.displayed = undefined;
        continue;
      }
      const at = item.exit
        ? zone.at + zone.length + SPLIT_TRANSITION
        : zone.at - SPLIT_TRANSITION;
      const z = distance - at;
      const target = item.exit
        ? featureExit && featureExit !== environment
          ? featureExit
          : undefined
        : this.environment !== environment
          ? environment
          : undefined;
      if (z < -160 || z >= 35) item.displayed = undefined;
      else if (z < CONFIG.playerZ || !item.displayed) item.displayed = target;
      item.group.visible =
        !this.preview && z > -160 && z < 35 && !!item.displayed;
      if (!item.group.visible) continue;
      const location = point(at);
      item.group.position.set(
        location.x,
        splitProfile(at, level, 1, environment).height,
        location.z,
      );
      item.group.rotation.y = location.heading;
      for (const label of item.labels)
        label.visible = label.name === `feature-transition-${item.displayed}`;
    }
    for (const [index, item] of this.jumps.entries()) {
      const jump = jumps[index];
      item.group.visible =
        !!jump &&
        distance - jump.at > -CONFIG.bridgeDrawDistance &&
        distance - jump.at - jump.length < 35;
      const warning = this.jumpWarnings[index];
      if (warning) warning.group.visible = false;
      if (!jump) continue;
      const surface = jump.surface ?? 'gravel';
      item.gap.material =
        surface === 'water'
          ? this.waterMaterial
          : surface === 'sand'
            ? this.sandMaterial
            : this.gapMaterial;
      for (const rim of item.rims)
        rim.material =
          surface === 'water'
            ? this.waterRimMaterial
            : surface === 'sand'
              ? this.sandRimMaterial
              : this.rimMaterial;
      item.group.name = `bridge-jump-${jump.id}`;
      item.group.position.set(center(jump.at), 0, depth(jump.at));
      updateRibbon(
        item.gap,
        jump.at,
        jump.length,
        bend,
        1,
        0,
        0,
        level,
        playerWorld,
      );
      updateRibbon(
        item.rims[0]!,
        jump.at,
        jump.length,
        bend,
        0.08,
        -0.96,
        0.09,
        level,
        playerWorld,
      );
      updateRibbon(
        item.rims[1]!,
        jump.at,
        jump.length,
        bend,
        0.08,
        0.96,
        0.09,
        level,
        playerWorld,
      );
      updateRibbon(
        item.glows[0]!,
        jump.at,
        jump.length,
        bend,
        0.12,
        -0.98,
        0.12,
        level,
        playerWorld,
      );
      updateRibbon(
        item.glows[1]!,
        jump.at,
        jump.length,
        bend,
        0.12,
        0.98,
        0.12,
        level,
        playerWorld,
      );
      const origin = point(jump.at);
      updateRampRibbon(
        item.ramp,
        jump.at - CONFIG.jumpRampLength,
        CONFIG.jumpRampLength,
        bend,
        level,
        playerWorld,
        origin,
      );
      if (warning) {
        const warningAt = jump.at - 150;
        const z = distance - warningAt;
        warning.group.visible =
          z > -160 &&
          z < 35 &&
          !splitProfile(warningAt, level, 1).active &&
          !obstacles.some(
            (obstacle) =>
              obstacle.side === 1 && Math.abs(obstacle.at - warningAt) < 12,
          ) &&
          !zones.some((zone) => Math.abs(zone.at - 120 - warningAt) < 12);
        warning.group.name = `jump-warning-${jump.id}`;
        const location = point(warningAt, roadWidth(warningAt) / 2 + 2.5);
        warning.group.position.set(location.x, groundAt(warningAt), location.z);
        warning.group.rotation.y = location.heading;
      }
    }
  }
}
