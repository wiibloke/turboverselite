import {
  BoxGeometry,
  BufferGeometry,
  BufferAttribute,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Points,
  PointsMaterial,
  Object3D,
  OctahedronGeometry,
  PlaneGeometry,
  AdditiveBlending,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import {
  JUMPS,
  JUNCTIONS,
  LEVEL_THEMES,
  CONFIG,
  SPLIT_TRANSITION,
  splitSchedule,
  splitProfile,
  splitRibbonGeometry,
  splitClearance,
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
  type Environment,
  type Jump,
  type RoadPatch,
  type LevelTheme,
  type RoadObstacle,
  type Terrain,
} from '../config/game.ts';
import {
  glowTexture,
  dashMaskTexture,
  shadowTexture,
  surfaceTexture,
} from './textures.ts';

interface Strip {
  mesh: Mesh;
  z: number;
  depth?: number;
}

const GROUND_SIZE = 500;
const PATCH_KINDS = ['gravel', 'snow', 'water', 'sand'] as const;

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
): void {
  const positions = mesh.geometry.getAttribute('position');
  const uv = mesh.geometry.getAttribute('uv');
  const segments = positions.count / 2 - 1;
  const origin = roadPoint(at, reference, bend, level);
  for (let i = 0; i <= segments; i++) {
    const world = at + (i / segments) * length;
    const track = splitProfile(world, level, side);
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
  mesh.geometry.computeBoundingSphere();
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
  mesh.geometry.computeBoundingSphere();
}

function ribbon(segments = 20): BufferGeometry {
  const positions = new Float32BufferAttribute((segments + 1) * 6, 3);
  const uv = new Float32BufferAttribute((segments + 1) * 4, 2);
  const indices: number[] = [];
  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  for (let i = 0; i <= segments; i++) {
    uv.setXY(i * 2, 0, (i / segments) * 3);
    uv.setXY(i * 2 + 1, 1, (i / segments) * 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', positions);
  geometry.setAttribute('uv', uv);
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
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
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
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
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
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
  mesh.geometry.computeBoundingSphere();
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
  lane = false,
): void {
  const positions = mesh.geometry.getAttribute('position');
  const uv = mesh.geometry.getAttribute('uv');
  const segments = positions.count / 2 - 1;
  const origin = roadPoint(at, reference, bend, level);
  for (let i = 0; i <= segments; i++) {
    const world = at + (i / segments) * length;
    const track = splitProfile(world, level, side);
    const point = roadPoint(world, reference, bend, level);
    const branch = splitRibbonGeometry(world, level, side, branchWidth);
    const center = branch.offset + offset * (branch.width / branchWidth);
    const ribbonWidth =
      width === branchWidth
        ? branch.width
        : width *
          (lane ? Math.min(1, track.blend / CONFIG.splitMarkingFade) : 1);
    const cosine = Math.cos(point.heading);
    const sine = Math.sin(point.heading);
    positions.setXYZ(
      i * 2,
      point.x - origin.x + (center - ribbonWidth / 2) * cosine,
      track.height + y,
      point.z - (center - ribbonWidth / 2) * sine,
    );
    positions.setXYZ(
      i * 2 + 1,
      point.x - origin.x + (center + ribbonWidth / 2) * cosine,
      track.height + y,
      point.z - (center + ribbonWidth / 2) * sine,
    );
    uv.setXY(i * 2, 0, world / 110);
    uv.setXY(i * 2 + 1, 1, world / 110);
  }
  positions.needsUpdate = true;
  uv.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
  mesh.geometry.computeBoundingSphere();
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
      vertices.push(x, mound * (0.85 + ridge), z);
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
): { center: number; depth: number } | undefined {
  const segment = roadSegment(world, depth, jumps);
  if (!segment) return undefined;
  let start = segment.center - segment.depth / 2;
  let end = segment.center + segment.depth / 2;
  for (const zone of splitSchedule(level)) {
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

export class Road {
  readonly group = new Group();
  private readonly strips: Strip[] = [];
  private readonly edges: Strip[] = [];
  private readonly verges: Strip[] = [];
  private readonly dashes: Strip[] = [];
  private readonly farDashes: Mesh[] = [];
  private readonly scenery: {
    mesh: Group;
    natural: Group;
    neon: Group;
    z: number;
    side: number;
    variant: number;
  }[] = [];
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
  private readonly gravelMap = surfaceTexture('gravel');
  private readonly waterMap = surfaceTexture('water');
  private readonly sandMap = surfaceTexture('sand');
  private readonly shadowMap = shadowTexture();
  private readonly shadowMaterial = new MeshBasicMaterial({
    map: this.shadowMap,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  private readonly shadowGeometry = new PlaneGeometry(1, 1);
  private readonly groundMaterial = new MeshStandardMaterial({
    color: 0x263f2b,
    roughness: 1,
    bumpScale: 0.05,
  });
  private readonly asphalt = new MeshStandardMaterial({
    color: 0x3b4654,
    roughness: 0.9,
    bumpScale: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  private readonly roadMaterial = this.asphalt.clone();
  private readonly roadPatchColors = [
    0x9b805c, 0xc8e6f5, 0x3b9fc8, 0xe4b777,
  ].map((color) => new Color().setHex(color));
  private readonly splitAsphalt = new MeshStandardMaterial({
    color: 0x3b4654,
    roughness: 0.9,
    bumpScale: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  private readonly verge = new MeshStandardMaterial({
    color: 0x5a5547,
    roughness: 1,
    bumpScale: 0.12,
  });
  private readonly white = new MeshStandardMaterial({
    color: 0xb9c2c8,
    roughness: 0.8,
    fog: false,
  });
  private readonly lane = new MeshStandardMaterial({
    color: 0xc7c7b8,
    roughness: 0.8,
    fog: false,
  });
  private readonly farLaneMaterial = new MeshStandardMaterial({
    color: 0xc7c7b8,
    roughness: 0.8,
    fog: false,
    transparent: true,
    depthWrite: false,
    alphaMap: dashMaskTexture(),
  });
  private readonly box = new BoxGeometry(1, 1, 1);
  private readonly edgeGlows: { mesh: Mesh; side: number }[] = [];
  private readonly edgeGlowMaterial = new MeshBasicMaterial({
    color: 0xffd27d,
    transparent: true,
    opacity: 0.2,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  private theme: LevelTheme = LEVEL_THEMES[0];
  private environment: Environment = 'real';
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
  });
  private readonly trunkMaterial = new MeshStandardMaterial({
    color: 0x59463c,
    roughness: 1,
  });
  private readonly bushMaterial = new MeshStandardMaterial({
    color: 0x3d8053,
    roughness: 1,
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
    lanes: Mesh[];
    rails: { wall: Mesh; cap: Mesh; edge: number }[];
  }[] = [];
  private readonly pillars: InstancedMesh;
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
  private readonly weatherGeometry = new BufferGeometry();
  private readonly weatherMaterial = new PointsMaterial({
    color: 0xffffff,
    size: 0.13,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  private readonly weather = new Points(
    this.weatherGeometry,
    this.weatherMaterial,
  );
  private readonly cone = new ConeGeometry(1, 1, 5);
  private readonly foliage = new ConeGeometry(1, 1.5, 20, 4);
  private readonly foliageCluster = new SphereGeometry(0.55, 8, 6);
  private readonly treeBranch = new CylinderGeometry(0.08, 0.14, 1.4, 6);
  private readonly rock = new IcosahedronGeometry(1, 2);
  private readonly trunk = new CylinderGeometry(0.18, 0.3, 2, 12);
  private readonly tower = new CylinderGeometry(0.72, 0.95, 4.5, 8);
  private readonly crystal = new OctahedronGeometry(1, 0);
  private readonly ring = new TorusGeometry(0.8, 0.06, 6, 20);
  private readonly junctions: {
    group: Group;
    gantry: Group;
    labels: Mesh[];
    at: number;
    side: number;
    branch: Environment;
    main: Environment;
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

  constructor() {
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
            float blend = entry * exit * roadEdge;
            diffuseColor.rgb = mix(diffuseColor.rgb, roadSurface(), blend);
          }`,
        );
    };
    this.roadMaterial.customProgramCacheKey = () => 'road-surfaces';
    this.river.name = 'real-water';
    this.beach.name = 'real-beach';
    this.extraTrees = new InstancedMesh(this.foliage, this.treeMaterial, 144);
    this.extraTrunks = new InstancedMesh(this.trunk, this.trunkMaterial, 48);
    this.extraBranches = new InstancedMesh(
      this.treeBranch,
      this.trunkMaterial,
      96,
    );
    this.grass = new InstancedMesh(
      new ConeGeometry(0.18, 0.7, 5),
      this.bushMaterial,
      120,
    );
    this.grass.name = 'roadside-grass';
    this.hills = new InstancedMesh(terrainHill(), this.hillMaterial, 12);
    this.hills.name = 'real-hills';
    this.pillars = new InstancedMesh(this.box, this.pillarMaterial, 180);
    for (const mesh of [
      this.extraTrees,
      this.extraTrunks,
      this.extraBranches,
      this.hills,
      this.pillars,
      this.grass,
    ]) {
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    for (let index = 0; index < this.extraTrees.count; index++)
      this.extraTrees.setColorAt(
        index,
        new Color().setScalar(0.7 + (index % 5) * 0.075),
      );
    for (let index = 0; index < 12; index++)
      this.hills.setColorAt(
        index,
        new Color().setScalar(0.75 + (index % 4) * 0.08),
      );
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
    const positions = new Float32Array(120 * 3);
    for (let i = 0; i < 120; i++) {
      positions[i * 3] = ((i * 17) % 61) - 30;
      positions[i * 3 + 1] = 3 + ((i * 11) % 23);
      positions[i * 3 + 2] = ((i * 19) % 180) - 150;
    }
    this.weatherGeometry.setAttribute(
      'position',
      new BufferAttribute(positions, 3),
    );
    this.weather.frustumCulled = false;
    this.group.add(this.weather);
    this.asphaltMap.repeat.set(2, 3);
    this.sciFiMap.repeat.set(2, 3);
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
    this.sandMaterial.map = this.sandMap;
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
      const lanes = [0, 1, 2].map(() => {
        const lane = new Mesh(ribbon(100), this.lane);
        lane.frustumCulled = false;
        return lane;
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
      group.add(road, ...edges, ...lanes);
      group.visible = false;
      this.group.add(group);
      this.splits.push({ group, road, material, edges, lanes, rails });
    }
    for (let i = 0; i < 40; i++) {
      for (const lane of [-1, 0, 1]) {
        const divider = this.add(this.lane, 0.11, 1.7);
        divider.name = 'lane-divider';
        this.dashes.push({
          mesh: divider,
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
    for (let i = 0; i < 20; i++) {
      for (const side of [-1, 1]) {
        const mesh = new Group();
        mesh.name = `road-scenery-${i}-${side < 0 ? 'left' : 'right'}`;
        const natural = new Group();
        const neon = new Group();
        const variant = (i + (side === 1 ? 1 : 0)) % 3;
        const shadow = new Mesh(this.shadowGeometry, this.shadowMaterial);
        shadow.name = 'scenery-shadow';
        shadow.rotation.x = -Math.PI / 2;
        shadow.position.set(0.65, 0.045, 0.55);
        shadow.scale.set(variant === 1 ? 3 : 4.2, variant === 1 ? 2.5 : 4.2, 1);
        mesh.add(shadow);
        natural.name = 'natural-scenery';
        neon.name = 'neon-scenery';
        neon.visible = false;
        const bark = new MeshStandardMaterial({ color: 0x715141 });
        const green = new MeshStandardMaterial({
          color: i % 2 ? 0x204b36 : 0x173c2a,
          roughness: 1,
        });
        const rock = new MeshStandardMaterial({
          color: 0x7e8a87,
          flatShading: true,
        });
        if (variant === 0) {
          const trunk = new Mesh(this.trunk, bark);
          trunk.position.y = 1;
          trunk.rotation.z = (i % 2 ? -1 : 1) * 0.08;
          trunk.castShadow = true;
          natural.add(trunk);
          for (let level = 0; level < 3; level++) {
            const leaves = new Mesh(this.foliage, green);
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
            cluster.scale.set(1.1, 0.8, 1);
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
            const shrub = new Mesh(
              new SphereGeometry(0.65, 10, 8),
              this.bushMaterial,
            );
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
          crown.scale.set(1.2, 0.7, 1);
          natural.add(crown);
        }
        const neonMaterial = new MeshStandardMaterial({
          color: variant === 1 ? 0x995dff : 0x2571c9,
          emissive: variant === 1 ? 0x5621aa : 0x0b547c,
          roughness: 0.3,
        });
        const glow = new MeshStandardMaterial({
          color: 0x7ef6ff,
          emissive: 0x32a8ff,
        });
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
        mesh.add(natural, neon);
        mesh.position.z = -75 + i * 5.5;
        this.group.add(mesh);
        this.scenery.push({ mesh, natural, neon, z: i * 5.5, side, variant });
      }
    }
    for (let i = 0; i < 12; i++) {
      const bush = new Group();
      bush.name = `roadside-bush-${i + 1}`;
      bush.visible = false;
      for (let clump = 0; clump < 4; clump++) {
        const leaf = new Mesh(
          new SphereGeometry(0.65, 10, 8),
          this.bushMaterial,
        );
        leaf.scale.set(1, 0.7, 0.85);
        leaf.position.set(
          Math.cos(clump * 1.7) * 0.65,
          0.45,
          Math.sin(clump * 1.7) * 0.5,
        );
        bush.add(leaf);
      }
      this.group.add(bush);
      this.roadside.push({
        group: bush,
        kind: 'bush',
        side: i % 2 === 0 ? 1 : -1,
        z: i * 15 + 8,
        offset: 4 + (i % 2) * 0.5,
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
      this.group.add(fence);
      this.roadside.push({
        group: fence,
        kind: 'fence',
        side: -1,
        z: i * 15 + 4,
        offset: 3.5,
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
        offset: 0.3 + (i % 8) * 0.21,
        z: i * 4.3,
        side: i % 2 ? -1 : 1,
      });
    }
    for (const junction of JUNCTIONS) {
      const group = new Group();
      group.name = `road-junction-${junction.at}`;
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
      beam.position.set(0, 5.8, -8);
      beam.scale.set(18, 0.3, 0.4);
      gantry.add(beam);
      for (const side of [-1, 1]) {
        const post = new Mesh(this.box, this.gantryMaterial);
        post.name = side < 0 ? 'gantry-left-post' : 'gantry-right-post';
        post.position.set(side * 9, 2.9, -8);
        post.scale.set(0.4, 5.8, 0.4);
        gantry.add(post);
      }
      const labels: Mesh[] = [];
      for (const target of ['real', 'sci-fi'] as const) {
        const label = worldSign(target);
        label.name = `transition-${target}`;
        label.position.set(0, 6.2, -8);
        label.visible = false;
        labels.push(label);
        gantry.add(label);
      }
      group.add(gantry);
      this.group.add(group);
      this.junctions.push({ group, gantry, labels, ...junction });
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
    this.asphalt.color.setHex(sciFi ? 0x1b2b45 : 0x3b4654);
    this.asphalt.roughness = sciFi ? 0.35 : 0.85;
    this.asphalt.metalness = sciFi ? 0.25 : 0.08;
    this.asphalt.map = sciFi ? this.sciFiMap : this.asphaltMap;
    this.asphalt.bumpMap = this.asphalt.map;
    this.asphalt.bumpScale = sciFi ? 0.03 : 0.05;
    this.asphalt.needsUpdate = true;
    this.asphalt.roughness = sciFi ? 0.3 : 0.95;
    this.roadMaterial.color.copy(this.asphalt.color);
    this.roadMaterial.roughness = this.asphalt.roughness;
    this.roadMaterial.metalness = this.asphalt.metalness;
    this.roadMaterial.map = this.asphalt.map;
    this.roadMaterial.bumpMap = this.asphalt.bumpMap;
    this.roadMaterial.bumpScale = this.asphalt.bumpScale;
    this.roadMaterial.needsUpdate = true;
    this.splitAsphalt.color.setHex(sciFi ? 0x1b2b45 : 0x3b4654);
    this.splitAsphalt.map = sciFi ? this.sciFiMap : this.asphaltMap;
    this.splitAsphalt.bumpMap = this.splitAsphalt.map;
    this.splitAsphalt.bumpScale = sciFi ? 0.03 : 0.05;
    this.splitAsphalt.roughness = sciFi ? 0.35 : 0.9;
    this.splitAsphalt.metalness = sciFi ? 0.25 : 0.08;
    this.splitAsphalt.needsUpdate = true;
    for (const item of this.splits) {
      item.material.color.copy(this.splitAsphalt.color);
      item.material.map = this.splitAsphalt.map;
      item.material.bumpMap = this.splitAsphalt.bumpMap;
      item.material.bumpScale = this.splitAsphalt.bumpScale;
      item.material.roughness = this.splitAsphalt.roughness;
      item.material.metalness = this.splitAsphalt.metalness;
      item.material.needsUpdate = true;
    }
    this.verge.color.setHex(sciFi ? 0x25345f : 0x9b805c);
    this.white.color.setHex(sciFi ? 0x52dfff : 0xffed9c);
    this.lane.color.setHex(sciFi ? 0x9668ff : 0xf2e9c0);
    this.farLaneMaterial.color.copy(this.lane.color);
    this.white.emissive.setHex(sciFi ? 0x168db8 : 0);
    this.lane.emissive.setHex(sciFi ? 0x5e30bd : 0);
    this.farLaneMaterial.emissive.copy(this.lane.emissive);
    this.gapMaterial.color.setHex(0x9b805c);
    this.edgeGlowMaterial.color.setHex(sciFi ? 0x62eaff : 0xffd27d);
    this.edgeGlowMaterial.opacity = sciFi ? 0.5 : 0.3;
    for (const item of this.scenery) {
      item.natural.visible = !sciFi;
      item.neon.visible = sciFi;
    }
    this.gravelMesh.visible = !sciFi;
    this.ground.visible = !sciFi;
    this.extraTrees.visible = !sciFi;
    this.extraTrunks.visible = !sciFi;
    this.extraBranches.visible = !sciFi;
    this.hills.visible = !sciFi;
    this.grass.visible = !sciFi && this.theme.terrain === 'grass';
    this.applyTheme();
  }

  setTheme(level: number): LevelTheme {
    this.theme = LEVEL_THEMES[level - 1] ?? LEVEL_THEMES[0];
    this.applyTheme();
    return this.theme;
  }

  setOcclusion(world: number, level: number, branch: number): void {
    const track = splitProfile(world, level, branch);
    const opposite = splitProfile(world, level, -branch);
    const overlap = Math.max(
      0,
      1 - Math.abs(track.offset) / Math.max(1, track.lanes * 2),
    );
    const gap = opposite.height - track.height;
    const strength =
      track.active && track.blend > 0.5 && gap > 0.1
        ? overlap *
          Math.min(1, gap / 2) *
          Math.min(1, (track.blend - 0.5) / 0.2)
        : 0;
    for (const [index, item] of this.splits.entries()) {
      const zone = splitSchedule(level)[Math.floor(index / 2)];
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
    const terrain = this.terrainMaps[this.theme.terrain];
    this.groundMaterial.map = terrain.ground;
    this.groundMaterial.bumpMap = terrain.ground;
    this.hillMaterial.map = terrain.hill;
    this.hillMaterial.bumpMap = terrain.hill;
    this.groundMaterial.color.setHex(this.theme.ground).multiplyScalar(0.9);
    this.hillMaterial.color.setHex(this.theme.hill).multiplyScalar(0.8);
    this.treeMaterial.color.setHex(this.theme.tree).multiplyScalar(0.75);
    this.bushMaterial.color.setHex(
      this.theme.terrain === 'snow'
        ? 0x6b9594
        : this.theme.terrain === 'sand'
          ? 0x73874f
          : this.theme.terrain === 'gravel'
            ? 0x5b7851
            : 0x3d8053,
    );
    this.grass.visible =
      this.environment === 'real' && this.theme.terrain === 'grass';
    this.riverMaterial.color.setHex(this.theme.water).multiplyScalar(0.75);
    this.beachMaterial.color.setHex(this.theme.sand).multiplyScalar(0.85);
    this.river.visible = this.environment === 'real' && this.theme.river;
    this.beach.visible = this.environment === 'real' && this.theme.river;
    this.weather.visible =
      this.environment === 'real' && this.theme.weather !== 'clear';
    this.weatherMaterial.color.setHex(
      this.theme.weather === 'heat' ? 0xffd27d : 0xe3f7ff,
    );
    this.weatherMaterial.size = this.theme.weather === 'snow' ? 0.18 : 0.1;
    this.weatherMaterial.opacity = this.theme.weather === 'mist' ? 0.25 : 0.6;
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
  ): void {
    this.asphaltMap.offset.y = 0;
    this.sciFiMap.offset.y = 0;
    this.waterMap.offset.x = distance / 180;
    this.waterMap.offset.y = distance / 140;
    const sceneryStart = distance - 28;
    const playerWorld = distance - CONFIG.playerZ;
    const groundAt = (world: number) => groundHeight(world, level) + 0.12;
    const point = (world: number, offset = 0) =>
      roadPoint(world, playerWorld, bend, level, offset);
    const center = (world: number) => point(world).x;
    const depth = (world: number) => point(world).z;
    const visiblePatches = patches.filter(
      (patch) =>
        splitProfile(patch.at, level, 1).blend === 0 &&
        splitProfile(patch.at + patch.length, level, 1).blend === 0,
    );
    if (this.groundMaterial.map) {
      this.groundMaterial.map.offset.x =
        center(playerWorld) / (GROUND_SIZE / 12);
      this.groundMaterial.map.offset.y = distance / (GROUND_SIZE / 12);
    }
    this.ground.position.x = center(playerWorld);
    const groundPositions = this.ground.geometry.getAttribute('position');
    for (let i = 0; i < groundPositions.count; i++) {
      const world = distance + 70 + groundPositions.getY(i);
      groundPositions.setZ(i, groundHeight(world, level));
    }
    groundPositions.needsUpdate = true;
    this.ground.geometry.computeVertexNormals();
    this.ground.geometry.computeBoundingSphere();
    this.river.position.set(center(sceneryStart), 0, depth(sceneryStart));
    this.beach.position.set(center(sceneryStart), 0, depth(sceneryStart));
    updateShoreRibbon(
      this.river,
      sceneryStart,
      190,
      bend,
      level,
      playerWorld,
      'water',
    );
    updateShoreRibbon(
      this.beach,
      sceneryStart,
      190,
      bend,
      level,
      playerWorld,
      'beach',
    );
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
    for (let index = 0; index < this.extraTrunks.count; index++) {
      const side = index % 2 === 0 ? -1 : 1;
      const z = ((index * 3.75 + distance) % 180) - 150;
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
    this.extraTrees.instanceMatrix.needsUpdate = true;
    this.extraTrunks.instanceMatrix.needsUpdate = true;
    this.extraBranches.instanceMatrix.needsUpdate = true;
    for (let index = 0; index < this.grass.count; index++) {
      const side = index % 2 === 0 ? -1 : 1;
      const z = ((index * 1.5 + distance) % 180) - 150;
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
    this.grass.instanceMatrix.needsUpdate = true;
    for (let index = 0; index < 12; index++) {
      const side = index % 2 === 0 ? -1 : 1;
      const z = ((index * 29 + distance) % 200) - 150;
      const world = distance - z;
      const location = point(
        world,
        side *
          (roadWidth(world) / 2 +
            42 +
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
        (5 + (index % 4) + 4 * splitProfile(world, level, 1).blend) * fade,
        (12 + (index % 3) * 3) * fade,
      );
      this.gravelDummy.rotation.set(0, index, 0);
      this.gravelDummy.updateMatrix();
      this.hills.setMatrixAt(index, this.gravelDummy.matrix);
    }
    this.hills.instanceMatrix.needsUpdate = true;
    const positions = this.weatherGeometry.getAttribute('position');
    for (let index = 0; index < positions.count; index++) {
      const x = ((index * 17) % 61) - 30;
      const z = ((index * 19) % 180) - 150;
      const speed =
        this.theme.weather === 'rain'
          ? 8
          : this.theme.weather === 'snow'
            ? 1.5
            : 0.6;
      positions.setXYZ(
        index,
        center(playerWorld) +
          x +
          (this.theme.weather === 'heat'
            ? Math.sin(time + index) * 0.5
            : Math.sin(time * 0.5 + index) * 0.7),
        3 +
          ((index * 11 +
            (this.theme.weather === 'heat' ? time * speed : -time * speed) +
            2300) %
            23),
        z,
      );
    }
    positions.needsUpdate = true;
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
    const zones = splitSchedule(level);
    let pillarIndex = 0;
    for (const [index, group] of this.splitSigns.entries()) {
      const zone = zones[index];
      group.visible =
        !!zone &&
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
      item.group.visible =
        !!zone &&
        distance - zone.at > -CONFIG.splitDrawDistance &&
        distance - zone.at - zone.length < SPLIT_TRANSITION + 35;
      if (!zone || !item.group.visible) continue;
      const start = zone.at - SPLIT_TRANSITION;
      const length = zone.length + SPLIT_TRANSITION * 2;
      const width = zone.lanes * 4;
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
        );
      for (const [laneIndex, lane] of item.lanes.entries()) {
        lane.visible = laneIndex < zone.lanes - 1;
        if (lane.visible)
          updateSplitRibbon(
            lane,
            start,
            length,
            level,
            bend,
            side,
            0.22,
            ((laneIndex + 1) / zone.lanes - 0.5) * width,
            0.08,
            playerWorld,
            width,
            true,
          );
      }
      for (const rail of item.rails) {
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
        );
      }
      for (let i = 0; i < 12; i++) {
        const world = zone.at - 20 + (i / 11) * (zone.length + 40);
        const track = splitProfile(world, level, side);
        if (track.blend < 0.02) continue;
        for (const support of [-1, 1]) {
          const ground = groundHeight(world, level);
          const height = Math.max(0.15, track.height - ground);
          const branch = splitRibbonGeometry(world, level, side, width);
          const location = point(
            world,
            branch.offset + support * (branch.width / 2 - 0.6),
          );
          this.gravelDummy.position.set(
            location.x,
            (ground + track.height) / 2,
            location.z,
          );
          const fade = Math.min(1, track.blend / 0.2);
          this.gravelDummy.scale.set(0.7 * fade, height, 0.7 * fade);
          this.gravelDummy.rotation.set(0, 0, 0);
          this.gravelDummy.updateMatrix();
          this.pillars.setMatrixAt(pillarIndex++, this.gravelDummy.matrix);
        }
      }
    }
    this.gravelDummy.scale.setScalar(0);
    this.gravelDummy.updateMatrix();
    for (let i = pillarIndex; i < this.pillars.count; i++)
      this.pillars.setMatrixAt(i, this.gravelDummy.matrix);
    this.pillars.instanceMatrix.needsUpdate = true;
    for (const strip of this.strips) {
      const segment = roadSurfaceSegment(
        distance - strip.z,
        strip.depth ?? 5,
        jumps,
        level,
      );
      strip.mesh.visible = !!segment;
      if (!segment) continue;
      const world = segment.center;
      const location = point(world);
      const start = world - segment.depth / 2;
      const end = world + segment.depth / 2;
      const patch = visiblePatches.find(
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
    for (const [index, strip] of this.dashes.entries()) {
      const lane = (index % 3) - 1;
      const z =
        ((Math.round(strip.z * 1000) / 1000 + distance) % 280) -
        CONFIG.roadMarkingDrawDistance;
      const segment = roadSurfaceSegment(distance - z, 1.7, jumps, level);
      const blend = splitProfile(distance - z, level, 1).blend;
      strip.mesh.visible = !!segment && blend < 0.15;
      if (!segment) continue;
      const world = segment.center;
      const location = point(world, (lane * roadWidth(world)) / 4);
      strip.mesh.position.set(location.x, 0.08, location.z);
      strip.mesh.scale.x = 0.13 * (1 - blend / 0.15);
      strip.mesh.scale.z = segment.depth;
      strip.mesh.rotation.y = location.heading;
    }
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
    for (const item of this.scenery) {
      const z = ((item.z + distance) % 180) - 150;
      const world = distance - z;
      const location = point(
        world,
        item.side * sceneryOffset(world, level, item.side, item.variant),
      );
      item.mesh.visible =
        this.environment === 'real' &&
        roadsideClear(world, item.side, level, obstacles, jumps);
      item.mesh.position.set(location.x, groundAt(world), location.z);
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
    }
    for (const item of this.roadside) {
      const z = ((item.z + distance) % 180) - 150;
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
    for (const [index, item] of this.gravel.entries()) {
      const z = ((item.z + distance) % 180) - 150;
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
    this.gravelMesh.instanceMatrix.needsUpdate = true;
    for (const item of this.junctions) {
      const z = distance - item.at;
      item.group.visible =
        junctionSchedule(level).some((junction) => junction.at === item.at) &&
        z > -160 &&
        z < 35;
      const location = point(item.at, item.side * (roadWidth(item.at) / 2));
      item.group.position.set(location.x, 0.02 + groundAt(item.at), location.z);
      item.group.rotation.y = location.heading;
      const width = roadWidth(item.at);
      item.gantry.position.x = (-item.side * width) / 2;
      const leftPost = item.gantry.getObjectByName('gantry-left-post');
      const rightPost = item.gantry.getObjectByName('gantry-right-post');
      const beam = item.gantry.getObjectByName('gantry-beam');
      if (leftPost) leftPost.position.x = -width / 2 - 1;
      if (rightPost) rightPost.position.x = width / 2 + 1;
      if (beam) beam.scale.x = width + 2;
      const transition = junctionTransition(
        item,
        this.environment,
        junctionRoute(item, playerX),
      );
      item.gantry.visible = !!transition && z < 0;
      for (const label of item.labels) {
        label.visible =
          !!transition &&
          z < 0 &&
          label.name === `transition-${transition.target}`;
        label.position.x =
          transition?.direction === 'straight' ? 0 : (item.side * width) / 4;
      }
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
          !splitSchedule(level).some(
            (zone) => Math.abs(zone.at - 120 - warningAt) < 12,
          );
        warning.group.name = `jump-warning-${jump.id}`;
        const location = point(warningAt, roadWidth(warningAt) / 2 + 2.5);
        warning.group.position.set(location.x, groundAt(warningAt), location.z);
        warning.group.rotation.y = location.heading;
      }
    }
  }

  private add(
    material: MeshStandardMaterial,
    height: number,
    depth: number,
  ): Mesh {
    const mesh = new Mesh(this.box, material);
    mesh.scale.set(1, height, depth);
    mesh.receiveShadow = true;
    this.group.add(mesh);
    return mesh;
  }
}
