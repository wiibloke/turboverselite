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
  RACE_DISTANCE,
  CONFIG,
  SPLIT_TRANSITION,
  splitSchedule,
  splitProfile,
  splitHeading,
  splitRibbonGeometry,
  splitClearance,
  roadsideClear,
  junctionAt,
  junctionSchedule,
  roadPoint,
  roadWidth,
  type Environment,
  type Jump,
  type RoadPatch,
  type LevelTheme,
  type RoadObstacle,
} from '../config/game.ts';
import { glowTexture, shadowTexture, surfaceTexture } from './textures.ts';

interface Strip {
  mesh: Mesh;
  z: number;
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
  }
  positions.needsUpdate = true;
  uv.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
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
  }

  positions.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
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
        : width * (lane ? Math.min(1, track.blend / 0.4) : 1);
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

function terrainHill(): BufferGeometry {
  const geometry = new PlaneGeometry(2, 2, 20, 20);
  const positions = geometry.getAttribute('position');
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const radius = Math.hypot(x, y);
    const mound = Math.max(0, 1 - radius * radius) ** 1.3;
    const ridge =
      Math.sin(x * 8 + y * 5) * 0.08 + Math.cos(y * 11 - x * 3) * 0.04;
    positions.setZ(i, mound * (0.85 + ridge));
  }
  geometry.rotateX(-Math.PI / 2);
  geometry.computeVertexNormals();
  return geometry;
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

export class Road {
  readonly group = new Group();
  private readonly strips: Strip[] = [];
  private readonly edges: Strip[] = [];
  private readonly verges: Strip[] = [];
  private readonly dashes: Strip[] = [];
  private readonly scenery: {
    mesh: Group;
    natural: Group;
    neon: Group;
    z: number;
    side: number;
    variant: number;
  }[] = [];
  private readonly gravel: {
    offset: number;
    z: number;
    side: number;
  }[] = [];
  private readonly gravelMesh: InstancedMesh;
  private readonly gravelDummy = new Object3D();
  private readonly ground: Mesh;
  private readonly groundMap = surfaceTexture('ground');
  private readonly hillMap = surfaceTexture('ground');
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
  });
  private readonly asphalt = new MeshStandardMaterial({
    color: 0x3b4654,
    roughness: 0.9,
  });
  private readonly splitAsphalt = new MeshStandardMaterial({
    color: 0x3b4654,
    roughness: 0.9,
  });
  private readonly verge = new MeshStandardMaterial({
    color: 0x5a5547,
    roughness: 1,
  });
  private readonly white = new MeshStandardMaterial({
    color: 0xb9c2c8,
    roughness: 0.8,
  });
  private readonly lane = new MeshStandardMaterial({
    color: 0xc7c7b8,
    roughness: 0.8,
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
  });
  private readonly treeMaterial = new MeshStandardMaterial({
    color: 0x356b72,
    roughness: 0.9,
  });
  private readonly trunkMaterial = new MeshStandardMaterial({
    color: 0x59463c,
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
  private readonly crossings: Mesh[] = [];
  private readonly obstacles: {
    group: Group;
    hay: Group;
    signal: Group;
    sign: Group;
  }[] = [];
  private readonly splits: {
    group: Group;
    road: Mesh;
    edges: Mesh[];
    lanes: Mesh[];
  }[] = [];
  private readonly pillars: InstancedMesh;
  private readonly barriers: InstancedMesh;
  private readonly pillarMaterial = new MeshStandardMaterial({
    color: 0x697985,
    roughness: 0.95,
  });
  private readonly barrierMaterial = new MeshStandardMaterial({
    color: 0x9baab4,
    roughness: 0.55,
    metalness: 0.2,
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
  private readonly foliage = new ConeGeometry(1, 1.5, 16, 3);
  private readonly rock = new IcosahedronGeometry(1, 1);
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
    landing: Mesh;
    glows: Mesh[];
  }[] = [];
  private readonly jumpWarnings: { group: Group; at: number }[] = [];
  private readonly patches: { group: Group; mesh: Mesh }[] = [];
  private readonly gapMaterial = new MeshStandardMaterial({
    color: 0x43372e,
    roughness: 1,
  });
  private readonly rimMaterial = new MeshStandardMaterial({
    color: 0xb48b61,
    roughness: 1,
  });
  private readonly gravelPatchMaterial = new MeshStandardMaterial({
    color: 0x9b805c,
    roughness: 1,
  });
  private readonly snowPatchMaterial = new MeshStandardMaterial({
    color: 0xc8e6f5,
    roughness: 0.85,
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
    this.extraTrees = new InstancedMesh(this.foliage, this.treeMaterial, 144);
    this.extraTrunks = new InstancedMesh(this.trunk, this.trunkMaterial, 48);
    this.extraBranches = new InstancedMesh(
      new CylinderGeometry(0.08, 0.14, 1.4, 6),
      this.trunkMaterial,
      96,
    );
    this.hills = new InstancedMesh(terrainHill(), this.hillMaterial, 12);
    this.pillars = new InstancedMesh(this.box, this.pillarMaterial, 180);
    this.barriers = new InstancedMesh(this.box, this.barrierMaterial, 240);
    for (const mesh of [
      this.extraTrees,
      this.extraTrunks,
      this.extraBranches,
      this.hills,
      this.pillars,
      this.barriers,
    ]) {
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    for (let index = 0; index < 144; index++)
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
    for (let i = 0; i < 3; i++) {
      const crossing = new Mesh(new PlaneGeometry(65, 9), this.riverMaterial);
      crossing.rotation.x = -Math.PI / 2;
      crossing.position.y = -0.08;
      this.group.add(crossing);
      this.crossings.push(crossing);
    }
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
    this.groundMap.repeat.set(12, 12);
    this.hillMap.repeat.set(3, 3);
    this.hillMaterial.map = this.hillMap;
    this.asphaltMap.repeat.set(2, 3);
    this.sciFiMap.repeat.set(2, 3);
    this.gravelMap.repeat.set(2, 1);
    this.waterMap.repeat.set(2, 2);
    this.sandMap.repeat.set(2, 2);
    this.groundMaterial.map = this.groundMap;
    this.asphalt.map = this.asphaltMap;
    this.splitAsphalt.map = this.asphaltMap;
    this.verge.map = this.gravelMap;
    this.gapMaterial.map = this.gravelMap;
    this.rimMaterial.map = this.gravelMap;
    this.gravelPatchMaterial.map = this.gravelMap;
    this.snowPatchMaterial.map = this.gravelMap;
    this.waterMaterial.map = this.waterMap;
    this.sandMaterial.map = this.sandMap;
    this.waterRimMaterial.map = this.waterMap;
    this.sandRimMaterial.map = this.sandMap;
    this.ground = new Mesh(new PlaneGeometry(320, 320), this.groundMaterial);
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.set(0, -6.5, -70);
    this.ground.receiveShadow = true;
    this.group.add(this.ground);
    for (const side of [-1, 1]) {
      const mesh = new Mesh(ribbon(120), this.edgeGlowMaterial);
      mesh.frustumCulled = false;
      mesh.name = 'road-edge-glow';
      this.group.add(mesh);
      this.edgeGlows.push({ mesh, side });
    }
    for (let i = 0; i < 50; i++) {
      const z = -160 + i * 4.4;
      const strip = new Mesh(ribbon(4), this.asphalt);
      strip.receiveShadow = true;
      strip.frustumCulled = false;
      this.group.add(strip);
      strip.name = 'road-strip';
      this.strips.push({ mesh: strip, z });
      for (const side of [-1, 1]) {
        const verge = new Mesh(ribbon(4), this.verge);
        verge.receiveShadow = true;
        verge.frustumCulled = false;
        verge.name = 'road-verge';
        this.group.add(verge);
        this.verges.push({
          mesh: verge,
          z: z + side * 0.001,
        });
        const edge = new Mesh(ribbon(4), this.white);
        edge.frustumCulled = false;
        edge.name = 'road-edge';
        this.group.add(edge);
        this.edges.push({
          mesh: edge,
          z: z + side * 0.001,
        });
      }
    }
    for (let i = 0; i < 6; i++) {
      const group = new Group();
      group.name = `split-road-${i + 1}`;
      const road = new Mesh(ribbon(100), this.splitAsphalt);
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
      group.add(road, ...edges, ...lanes);
      group.visible = false;
      this.group.add(group);
      this.splits.push({ group, road, edges, lanes });
    }
    for (let i = 0; i < 26; i++) {
      for (const lane of [-1, 0, 1]) {
        const divider = this.add(this.lane, 0.11, 1.7);
        divider.name = 'lane-divider';
        this.dashes.push({
          mesh: divider,
          z: i * 7 + (lane + 1) * 0.001,
        });
      }
    }
    for (let i = 0; i < 15; i++) {
      for (const side of [-1, 1]) {
        const mesh = new Group();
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
        } else if (variant === 1) {
          const stone = new Mesh(this.rock, rock);
          stone.scale.set(1.4, 0.8, 1.1);
          stone.position.y = 0.5;
          stone.rotation.set(0.2, i * 0.8, 0.25);
          stone.castShadow = true;
          natural.add(stone);
        } else {
          for (let clump = 0; clump < 3; clump++) {
            const shrub = new Mesh(this.foliage, green);
            shrub.scale.set(0.75, 0.65, 0.75);
            shrub.position.set(
              Math.cos(clump * 2.1) * 0.55,
              0.5,
              Math.sin(clump * 2.1) * 0.55,
            );
            natural.add(shrub);
          }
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
        mesh.position.z = -75 + i * 7;
        this.group.add(mesh);
        this.scenery.push({ mesh, natural, neon, z: i * 7, side, variant });
      }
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
      const beam = new Mesh(this.box, this.pillarMaterial);
      beam.name = 'gantry-beam';
      beam.position.set(0, 5.8, -8);
      beam.scale.set(18, 0.25, 0.35);
      gantry.add(beam);
      for (const side of [-1, 1]) {
        const post = new Mesh(this.box, this.pillarMaterial);
        post.name = side < 0 ? 'gantry-left-post' : 'gantry-right-post';
        post.position.set(side * 9, 2.9, -8);
        post.scale.set(0.3, 5.8, 0.3);
        gantry.add(post);
      }
      const labels: Mesh[] = [];
      for (const target of ['real', 'sci-fi'] as const) {
        for (const direction of ['straight', 'left', 'right'] as const) {
          const label = sign(
            `${direction.toUpperCase()} ${target.toUpperCase()}`,
            target === 'sci-fi' ? 0x59dfff : 0xffd54a,
          );
          label.name = `transition-${target}-${direction}`;
          label.position.set(0, 6.2, -8);
          label.scale.set(1.7, 1.2, 1);
          label.visible = false;
          labels.push(label);
          gantry.add(label);
        }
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
      const ramp = new Mesh(this.box, this.rimMaterial);
      ramp.name = 'jump-ramp';
      ramp.rotation.x = 0.22;
      ramp.position.set(0, 0.22, 1.5);
      group.add(ramp);
      const landing = new Mesh(this.box, this.rimMaterial);
      landing.rotation.x = -0.18;
      group.add(landing);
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
      this.jumps.push({ group, gap, rims, ramp, landing, glows });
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
    for (let index = 0; index < 14; index++) {
      const group = new Group();
      group.name = `road-patch-${index + 1}`;
      const mesh = new Mesh(ribbon(), this.gravelPatchMaterial);
      mesh.frustumCulled = false;
      group.add(mesh);
      group.visible = false;
      this.group.add(group);
      this.patches.push({ group, mesh });
    }
  }

  setEnvironment(environment: Environment): void {
    this.environment = environment;
    const sciFi = environment === 'sci-fi';
    this.groundMaterial.color.setHex(sciFi ? 0x172e50 : 0x263f2b);
    this.asphalt.color.setHex(sciFi ? 0x1b2b45 : 0x3b4654);
    this.asphalt.roughness = sciFi ? 0.35 : 0.85;
    this.asphalt.metalness = sciFi ? 0.25 : 0.08;
    this.asphalt.map = sciFi ? this.sciFiMap : this.asphaltMap;
    this.asphalt.needsUpdate = true;
    this.asphalt.roughness = sciFi ? 0.3 : 0.95;
    this.splitAsphalt.color.setHex(sciFi ? 0x1b2b45 : 0x3b4654);
    this.splitAsphalt.map = sciFi ? this.sciFiMap : this.asphaltMap;
    this.splitAsphalt.roughness = sciFi ? 0.35 : 0.9;
    this.splitAsphalt.metalness = sciFi ? 0.25 : 0.08;
    this.splitAsphalt.needsUpdate = true;
    this.verge.color.setHex(sciFi ? 0x25345f : 0x9b805c);
    this.white.color.setHex(sciFi ? 0x52dfff : 0xffed9c);
    this.lane.color.setHex(sciFi ? 0x9668ff : 0xf2e9c0);
    this.white.emissive.setHex(sciFi ? 0x168db8 : 0);
    this.lane.emissive.setHex(sciFi ? 0x5e30bd : 0);
    this.gapMaterial.color.setHex(0x43372e);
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
    this.applyTheme();
  }

  setTheme(level: number): LevelTheme {
    this.theme = LEVEL_THEMES[level - 1] ?? LEVEL_THEMES[0];
    this.applyTheme();
    return this.theme;
  }

  private applyTheme(): void {
    this.groundMaterial.color.setHex(this.theme.ground).multiplyScalar(0.75);
    this.hillMaterial.color.setHex(this.theme.hill).multiplyScalar(0.65);
    this.treeMaterial.color.setHex(this.theme.tree).multiplyScalar(0.75);
    this.riverMaterial.color.setHex(this.theme.water).multiplyScalar(0.75);
    this.beachMaterial.color.setHex(this.theme.sand).multiplyScalar(0.85);
    this.river.visible = this.environment === 'real' && this.theme.river;
    this.beach.visible = this.environment === 'real' && this.theme.beach;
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
  ): void {
    this.asphaltMap.offset.y = 0;
    this.sciFiMap.offset.y = 0;
    this.groundMap.offset.y = distance / 15;
    this.waterMap.offset.x = distance / 180;
    this.waterMap.offset.y = distance / 140;
    const sceneryStart = distance - 28;
    const playerWorld = distance - CONFIG.playerZ;
    const point = (world: number, offset = 0) =>
      roadPoint(world, playerWorld, bend, level, offset);
    const center = (world: number) => point(world).x;
    const heading = (world: number) => point(world).heading;
    const depth = (world: number) => point(world).z;
    const groundBlend = splitProfile(playerWorld, level, 1).blend;
    this.ground.position.y = -0.12 - 6.38 * groundBlend;
    this.ground.position.x = center(playerWorld);
    const groundOffset = this.ground.position.y + 0.12;
    this.river.position.set(
      center(sceneryStart),
      -0.06 + groundOffset,
      depth(sceneryStart),
    );
    this.beach.position.set(
      center(sceneryStart),
      -0.04 + groundOffset,
      depth(sceneryStart),
    );
    updateRibbon(
      this.river,
      sceneryStart,
      190,
      bend,
      0.7,
      -1.8,
      0,
      level,
      playerWorld,
    );
    updateRibbon(
      this.beach,
      sceneryStart,
      190,
      bend,
      0.23,
      -1.2,
      0,
      level,
      playerWorld,
    );
    for (const [index, crossing] of this.crossings.entries()) {
      const at = RACE_DISTANCE * [0.28, 0.62, 0.84][index]!;
      crossing.visible =
        this.environment === 'real' &&
        this.theme.river &&
        distance - at > -160 &&
        distance - at < 35;
      crossing.position.set(center(at), -0.08 + groundOffset, depth(at));
      crossing.rotation.z = -heading(at);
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
      item.group.position.set(location.x, groundOffset, location.z);
      item.group.rotation.y = location.heading;
    }
    for (let index = 0; index < 48; index++) {
      const side = index % 2 === 0 ? -1 : 1;
      const z = ((index * 17.7 + distance) % 180) - 150;
      const world = distance - z;
      const offset =
        side < 0 && this.theme.river
          ? 20 + (index % 5) * 1.2
          : 3 + (index % 5) * 1.2;
      const clear = roadsideClear(world, side, level, obstacles, jumps);
      const location = point(
        world,
        side * (roadWidth(world) / 2 + offset + splitClearance(world, level)),
      );
      const x = location.x;
      const scale = clear ? 0.8 + (index % 4) * 0.15 : 0;
      this.gravelDummy.position.set(x, 0.9 + groundOffset, location.z);
      this.gravelDummy.scale.set(scale, scale, scale);
      this.gravelDummy.rotation.set(0, index * 0.7, 0);
      this.gravelDummy.updateMatrix();
      this.extraTrunks.setMatrixAt(index, this.gravelDummy.matrix);
      for (let crown = 0; crown < 3; crown++) {
        this.gravelDummy.position.set(
          x,
          (1.8 + crown * 0.65) * scale + groundOffset,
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
          (branch === 0 ? 1.5 : 2.1) * scale + groundOffset,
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
    for (let index = 0; index < 12; index++) {
      const side = index % 2 === 0 ? -1 : 1;
      const z = ((index * 29 + distance * 0.75) % 200) - 150;
      const world = distance - z;
      const location = point(
        world,
        side *
          (roadWidth(world) / 2 +
            20 +
            (index % 3) * 5 +
            splitClearance(world, level)),
      );
      this.gravelDummy.position.set(
        location.x,
        this.ground.position.y,
        location.z,
      );
      this.gravelDummy.scale.set(
        8 + (index % 3) * 2,
        4 + (index % 4) + 4 * splitProfile(world, level, 1).blend,
        10 + (index % 3) * 3,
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
      glow.mesh.position.set(center(distance - 28), 0, depth(distance - 28));
      updateRibbon(
        glow.mesh,
        distance - 28,
        190,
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
    let barrierIndex = 0;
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
        group.position.y = groundOffset;
        group.rotation.y = location.heading;
      }
    }
    for (const [index, item] of this.splits.entries()) {
      const zone = zones[Math.floor(index / 2)];
      const side = index % 2 === 0 ? -1 : 1;
      item.group.visible =
        !!zone &&
        distance - zone.at > -160 &&
        distance - zone.at - zone.length < 35;
      if (!zone) continue;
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
            0.13,
            ((laneIndex + 1) / zone.lanes - 0.5) * width,
            0.08,
            playerWorld,
            width,
            true,
          );
      }
      for (let i = 0; i < 12; i++) {
        const world = zone.at - 20 + (i / 11) * (zone.length + 40);
        const track = splitProfile(world, level, side);
        if (track.blend < 0.1) continue;
        for (const support of [-1, 1]) {
          const ground = this.ground.position.y;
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
          this.gravelDummy.scale.set(0.7, height, 0.7);
          this.gravelDummy.rotation.set(0, 0, 0);
          this.gravelDummy.updateMatrix();
          this.pillars.setMatrixAt(pillarIndex++, this.gravelDummy.matrix);
        }
      }
      for (let i = 0; i < 20; i++) {
        const world = start + (i / 19) * length;
        const track = splitProfile(world, level, side);
        if (track.blend < 0.1) continue;
        for (const edge of [-1, 1]) {
          const branch = splitRibbonGeometry(world, level, side, width);
          const location = point(
            world,
            branch.offset + edge * (branch.width / 2 - 0.1),
          );
          this.gravelDummy.position.set(
            location.x,
            track.height + 0.35,
            location.z,
          );
          this.gravelDummy.scale.set(0.18, 0.7, 3);
          this.gravelDummy.rotation.set(
            0,
            location.heading + splitHeading(world, level, side),
            0,
          );
          this.gravelDummy.updateMatrix();
          this.barriers.setMatrixAt(barrierIndex++, this.gravelDummy.matrix);
        }
      }
    }
    this.gravelDummy.scale.setScalar(0);
    this.gravelDummy.updateMatrix();
    for (let i = pillarIndex; i < this.pillars.count; i++)
      this.pillars.setMatrixAt(i, this.gravelDummy.matrix);
    for (let i = barrierIndex; i < this.barriers.count; i++)
      this.barriers.setMatrixAt(i, this.gravelDummy.matrix);
    this.pillars.instanceMatrix.needsUpdate = true;
    this.barriers.instanceMatrix.needsUpdate = true;
    for (const strip of this.strips) {
      const segment = roadSegment(distance - strip.z, 4.4, jumps);
      const split = splitProfile(distance - strip.z, level, 1);
      strip.mesh.visible = !!segment && split.blend < 0.8;
      if (!segment) continue;
      const world = segment.center;
      const location = point(world);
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
        roadWidth,
        0,
      );
    }
    for (const [index, strip] of this.verges.entries()) {
      const side = index % 2 === 0 ? -1 : 1;
      const z = Math.round(strip.z * 10) / 10;
      const segment = roadSegment(distance - z, 4.4, jumps);
      strip.mesh.visible =
        !!segment && splitProfile(distance - z, level, 1).blend < 0.8;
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
        (at) => side * (roadWidth(at) / 2 + 1.1),
        () => 2.2,
        -0.02,
      );
      const junction = junctionAt(world, level);
      strip.mesh.visible = strip.mesh.visible && junction?.side !== side;
    }
    for (const [index, strip] of this.edges.entries()) {
      const side = index % 2 === 0 ? -1 : 1;
      const z = Math.round(strip.z * 10) / 10;
      const segment = roadSegment(distance - z, 4.4, jumps);
      strip.mesh.visible =
        !!segment && splitProfile(distance - z, level, 1).blend < 0.8;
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
        (at) => side * (roadWidth(at) / 2 - 0.17),
        () => 0.16,
        0.08,
      );
      const junction = junctionAt(world, level);
      strip.mesh.visible = strip.mesh.visible && junction?.side !== side;
    }
    for (const [index, strip] of this.dashes.entries()) {
      const lane = (index % 3) - 1;
      const z = ((Math.round(strip.z * 1000) / 1000 + distance) % 182) - 160;
      const segment = roadSegment(distance - z, 1.7, jumps);
      strip.mesh.visible =
        !!segment && splitProfile(distance - z, level, 1).blend < 0.15;
      if (!segment) continue;
      const world = segment.center;
      const location = point(world, (lane * roadWidth(world)) / 4);
      strip.mesh.position.set(location.x, 0.08, location.z);
      strip.mesh.scale.x = 0.13;
      strip.mesh.scale.z = segment.depth;
      strip.mesh.rotation.y = location.heading;
    }
    for (const item of this.scenery) {
      const z = ((item.z + distance) % 180) - 150;
      const world = distance - z;
      const location = point(
        world,
        item.side *
          (roadWidth(world) / 2 +
            (item.side < 0 && this.theme.river ? 18 : 3) +
            (item.variant % 2) * 2 +
            splitClearance(world, level)),
      );
      item.mesh.visible =
        this.environment === 'real' &&
        roadsideClear(world, item.side, level, obstacles, jumps);
      item.mesh.position.set(location.x, groundOffset, location.z);
    }
    for (const [index, item] of this.gravel.entries()) {
      const z = ((item.z + distance) % 180) - 150;
      const world = distance - z;
      const location = point(
        world,
        item.side * (roadWidth(world) / 2 + item.offset),
      );
      this.gravelDummy.position.set(location.x, 0.07, location.z);
      this.gravelDummy.rotation.set(index * 0.4, index * 1.7, index * 0.2);
      const clear =
        !splitProfile(world, level, 1).active &&
        roadsideClear(world, item.side, level, obstacles, jumps);
      this.gravelDummy.scale.set(
        clear ? 0.12 + (index % 3) * 0.06 : 0,
        clear ? 0.08 : 0,
        clear ? 0.12 + (index % 4) * 0.05 : 0,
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
      item.group.position.set(location.x, 0.02 + groundOffset, location.z);
      item.group.rotation.y = location.heading;
      const width = roadWidth(item.at);
      item.gantry.position.x = (-item.side * width) / 2;
      const leftPost = item.gantry.getObjectByName('gantry-left-post');
      const rightPost = item.gantry.getObjectByName('gantry-right-post');
      const beam = item.gantry.getObjectByName('gantry-beam');
      if (leftPost) leftPost.position.x = -width / 2 - 1;
      if (rightPost) rightPost.position.x = width / 2 + 1;
      if (beam) beam.scale.x = width + 2;
      const branchChanges = item.branch !== this.environment;
      const mainChanges = item.main !== this.environment;
      const direction = branchChanges
        ? item.side < 0
          ? 'left'
          : 'right'
        : 'straight';
      const target = branchChanges ? item.branch : item.main;
      item.gantry.visible = branchChanges || mainChanges;
      for (const label of item.labels) {
        label.visible =
          (branchChanges || mainChanges) &&
          label.name === `transition-${target}-${direction}`;
        label.position.x = branchChanges ? (item.side * width) / 4 : 0;
      }
    }
    for (const [index, item] of this.jumps.entries()) {
      const jump = jumps[index];
      item.group.visible =
        !!jump &&
        distance - jump.at > -160 &&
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
        0.02,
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
      item.ramp.scale.set(roadWidth(jump.at), 0.16, 3);
      item.ramp.position.x = center(jump.at - 1.5) - center(jump.at);
      item.ramp.position.z = depth(jump.at - 1.5) - depth(jump.at);
      item.ramp.rotation.y = heading(jump.at);
      item.landing.scale.set(roadWidth(jump.at + jump.length), 0.12, 2);
      item.landing.position.set(
        center(jump.at + jump.length + 1) - center(jump.at),
        0.15,
        depth(jump.at + jump.length + 1) - depth(jump.at),
      );
      item.landing.rotation.y = heading(jump.at + jump.length);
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
        warning.group.position.set(location.x, groundOffset, location.z);
        warning.group.rotation.y = location.heading;
      }
    }
    for (const [index, item] of this.patches.entries()) {
      const patch = patches[index];
      item.group.visible =
        !!patch &&
        distance - patch.at > -160 &&
        distance - patch.at - patch.length < 35 &&
        !splitProfile(patch.at, level, 1).active &&
        !splitProfile(patch.at + patch.length, level, 1).active;
      if (!patch) continue;
      item.group.position.set(center(patch.at), 0, depth(patch.at));
      item.mesh.material =
        patch.kind === 'snow'
          ? this.snowPatchMaterial
          : patch.kind === 'water'
            ? this.waterMaterial
            : patch.kind === 'sand'
              ? this.sandMaterial
              : this.gravelPatchMaterial;
      updateRibbon(
        item.mesh,
        patch.at,
        patch.length,
        bend,
        0.92,
        0,
        0.085,
        level,
        playerWorld,
      );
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
