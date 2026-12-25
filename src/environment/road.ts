import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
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
  Object3D,
  OctahedronGeometry,
  PlaneGeometry,
  TorusGeometry,
} from 'three';
import {
  JUMPS,
  JUNCTIONS,
  junctionAt,
  jumpAt,
  roadCenter,
  roadWidth,
  type Environment,
  type Jump,
  type RoadPatch,
} from '../config/game.ts';
import { shadowTexture, surfaceTexture } from './textures.ts';

interface Strip {
  mesh: Mesh;
  z: number;
}

function ribbon(): BufferGeometry {
  const segments = 20;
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

function updateRibbon(
  mesh: Mesh,
  at: number,
  length: number,
  bend: number,
  width: number,
  offset: number,
  y: number,
): void {
  const geometry = mesh.geometry;
  const positions = geometry.getAttribute('position');
  const origin = roadCenter(at, bend);
  for (let i = 0; i <= 20; i++) {
    const world = at + (i / 20) * length;
    const center =
      roadCenter(world, bend) - origin + (offset * roadWidth(world)) / 2;
    const half = (width * roadWidth(world)) / 2;
    positions.setXYZ(i * 2, center - half, y, -(i / 20) * length);
    positions.setXYZ(i * 2 + 1, center + half, y, -(i / 20) * length);
  }
  positions.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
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
      context.font = 'bold 34px sans-serif';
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
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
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
    color: 0x426b43,
    roughness: 1,
  });
  private readonly asphalt = new MeshStandardMaterial({
    color: 0x66778a,
    roughness: 0.95,
  });
  private readonly verge = new MeshStandardMaterial({
    color: 0x9b805c,
    roughness: 1,
  });
  private readonly white = new MeshStandardMaterial({
    color: 0xffed9c,
    roughness: 0.8,
  });
  private readonly lane = new MeshStandardMaterial({
    color: 0xf2e9c0,
    roughness: 0.8,
  });
  private readonly box = new BoxGeometry(1, 1, 1);
  private readonly cone = new ConeGeometry(1, 1, 5);
  private readonly foliage = new IcosahedronGeometry(1, 1);
  private readonly rock = new IcosahedronGeometry(1, 0);
  private readonly trunk = new CylinderGeometry(0.18, 0.3, 2, 8);
  private readonly tower = new CylinderGeometry(0.72, 0.95, 4.5, 8);
  private readonly crystal = new OctahedronGeometry(1, 0);
  private readonly ring = new TorusGeometry(0.8, 0.06, 6, 20);
  private readonly junctions: { group: Group; at: number; side: number }[] = [];
  private readonly jumps: {
    group: Group;
    gap: Mesh;
    rims: Mesh[];
    ramp: Mesh;
    landing: Mesh;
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

  constructor() {
    this.groundMap.repeat.set(12, 12);
    this.asphaltMap.repeat.set(2, 3);
    this.sciFiMap.repeat.set(2, 3);
    this.gravelMap.repeat.set(2, 1);
    this.waterMap.repeat.set(2, 2);
    this.sandMap.repeat.set(2, 2);
    this.groundMaterial.map = this.groundMap;
    this.asphalt.map = this.asphaltMap;
    this.verge.map = this.gravelMap;
    this.gapMaterial.map = this.gravelMap;
    this.rimMaterial.map = this.gravelMap;
    this.gravelPatchMaterial.map = this.gravelMap;
    this.snowPatchMaterial.map = this.gravelMap;
    this.waterMaterial.map = this.waterMap;
    this.sandMaterial.map = this.sandMap;
    this.waterRimMaterial.map = this.waterMap;
    this.sandRimMaterial.map = this.sandMap;
    this.ground = new Mesh(new PlaneGeometry(180, 180), this.groundMaterial);
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.set(0, -0.12, -25);
    this.ground.receiveShadow = true;
    this.group.add(this.ground);
    for (let i = 0; i < 50; i++) {
      const z = -80 + i * 2.2;
      const strip = this.add(this.asphalt, 0.06, 2.24);
      strip.geometry = this.box.clone();
      const uv = strip.geometry.getAttribute('uv');
      for (let vertex = 0; vertex < uv.count; vertex++)
        uv.setY(vertex, (uv.getY(vertex) + i) / 50);
      uv.needsUpdate = true;
      strip.name = 'road-strip';
      this.strips.push({ mesh: strip, z });
      for (const side of [-1, 1]) {
        this.verges.push({
          mesh: this.add(this.verge, 0.08, 2.24),
          z: z + side * 0.001,
        });
        this.edges.push({
          mesh: this.add(this.white, 0.09, 2.24),
          z: z + side * 0.001,
        });
      }
    }
    for (let i = 0; i < 26; i++) {
      for (const lane of [-1, 0, 1]) {
        const divider = this.add(this.lane, 0.11, 1.7);
        divider.name = 'lane-divider';
        this.dashes.push({
          mesh: divider,
          z: i * 4 + (lane + 1) * 0.001,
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
          color: i % 2 ? 0x42a76a : 0x277e63,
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
          for (let level = 0; level < 4; level++) {
            const leaves = new Mesh(this.foliage, green);
            const angle = level * 2.4;
            leaves.scale.set(
              1.15 - level * 0.12,
              0.9 - level * 0.08,
              1.15 - level * 0.12,
            );
            leaves.position.set(
              level === 3 ? 0 : Math.cos(angle) * 0.7,
              2.3 + (level === 3 ? 0.8 : level * 0.2),
              level === 3 ? 0 : Math.sin(angle) * 0.7,
            );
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
      const mainColor = junction.main === 'sci-fi' ? 0x59dfff : 0xffd54a;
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
      const junctionMaterial = new MeshStandardMaterial({
        color: branchColor,
        emissive: branchColor,
        emissiveIntensity: 0.35,
      });
      const marker = new Mesh(this.box, junctionMaterial);
      marker.scale.set(0.35, 2, 0.35);
      marker.position.set(junction.side * 5, 1, -7);
      group.add(marker);
      const arrow = new Mesh(this.cone, junctionMaterial);
      arrow.rotation.z = (-junction.side * Math.PI) / 2;
      arrow.scale.set(0.8, 1.2, 0.3);
      arrow.position.set(junction.side * 5, 2.4, -7);
      group.add(arrow);
      const branchLabel = sign(junction.branch.toUpperCase(), branchColor);
      branchLabel.name = 'junction-branch-label';
      branchLabel.position.set(junction.side * 4.5, 2.8, -8);
      const mainLabel = sign(junction.main.toUpperCase(), mainColor);
      mainLabel.name = 'junction-main-label';
      mainLabel.position.set(-junction.side * 2, 2.8, -8);
      group.add(branchLabel, mainLabel);
      this.group.add(group);
      this.junctions.push({ group, ...junction });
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
      for (let i = 0; i < 3; i++) {
        const warning = new Mesh(this.cone, this.jumpMaterial);
        warning.scale.set(0.5, 0.8, 0.3);
        warning.rotation.x = Math.PI / 2;
        warning.position.set((i - 1) * 2, 0.3, 0.8);
        group.add(warning);
      }
      group.visible = false;
      this.group.add(group);
      this.jumps.push({ group, gap, rims, ramp, landing });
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
    const sciFi = environment === 'sci-fi';
    this.groundMaterial.color.setHex(sciFi ? 0x172e50 : 0x426b43);
    this.asphalt.color.setHex(sciFi ? 0x253c66 : 0x66778a);
    this.asphalt.map = sciFi ? this.sciFiMap : this.asphaltMap;
    this.asphalt.needsUpdate = true;
    this.asphalt.roughness = sciFi ? 0.3 : 0.95;
    this.verge.color.setHex(sciFi ? 0x25345f : 0x9b805c);
    this.white.color.setHex(sciFi ? 0x52dfff : 0xffed9c);
    this.lane.color.setHex(sciFi ? 0x9668ff : 0xf2e9c0);
    this.white.emissive.setHex(sciFi ? 0x168db8 : 0);
    this.lane.emissive.setHex(sciFi ? 0x5e30bd : 0);
    this.gapMaterial.color.setHex(0x43372e);
    for (const item of this.scenery) {
      item.natural.visible = !sciFi;
      item.neon.visible = sciFi;
    }
    this.gravelMesh.visible = !sciFi;
  }

  update(
    distance: number,
    jumps: readonly Jump[] = JUMPS,
    bend = 1,
    patches: readonly RoadPatch[] = [],
  ): void {
    this.asphaltMap.offset.y = distance / 110;
    this.sciFiMap.offset.y = distance / 110;
    this.groundMap.offset.y = distance / 15;
    this.waterMap.offset.x = distance / 180;
    this.waterMap.offset.y = distance / 140;
    for (const strip of this.strips) {
      const world = distance - strip.z;
      const center = roadCenter(world, bend);
      strip.mesh.position.set(center, 0, strip.z);
      strip.mesh.scale.x = roadWidth(world);
      strip.mesh.visible = !jumpAt(world, jumps);
    }
    for (const [index, strip] of this.verges.entries()) {
      const side = index % 2 === 0 ? -1 : 1;
      const z = Math.round(strip.z * 10) / 10;
      const world = distance - z;
      strip.mesh.position.set(
        roadCenter(world, bend) + side * (roadWidth(world) / 2 + 1.1),
        -0.02,
        z,
      );
      strip.mesh.scale.x = 2.2;
      const junction = junctionAt(world);
      strip.mesh.visible = !jumpAt(world, jumps) && junction?.side !== side;
    }
    for (const [index, strip] of this.edges.entries()) {
      const side = index % 2 === 0 ? -1 : 1;
      const z = Math.round(strip.z * 10) / 10;
      const world = distance - z;
      strip.mesh.position.set(
        roadCenter(world, bend) + side * (roadWidth(world) / 2 - 0.17),
        0.08,
        z,
      );
      strip.mesh.scale.x = 0.16;
      const junction = junctionAt(world);
      strip.mesh.visible = !jumpAt(world, jumps) && junction?.side !== side;
    }
    for (const [index, strip] of this.dashes.entries()) {
      const lane = (index % 3) - 1;
      const z = ((Math.round(strip.z * 1000) / 1000 + distance) % 104) - 80;
      const world = distance - z;
      strip.mesh.position.set(
        roadCenter(world, bend) + (lane * roadWidth(world)) / 4,
        0.08,
        z,
      );
      strip.mesh.scale.x = 0.13;
      strip.mesh.visible = !jumpAt(world, jumps);
    }
    for (const item of this.scenery) {
      const z = ((item.z + distance) % 105) - 78;
      const world = distance - z;
      item.mesh.position.set(
        roadCenter(world, bend) +
          item.side * (roadWidth(world) / 2 + 3 + (item.variant % 2) * 2),
        0,
        z,
      );
    }
    for (const [index, item] of this.gravel.entries()) {
      const z = ((item.z + distance) % 105) - 78;
      const world = distance - z;
      this.gravelDummy.position.set(
        roadCenter(world, bend) +
          item.side * (roadWidth(world) / 2 + item.offset),
        0.07,
        z,
      );
      this.gravelDummy.rotation.set(index * 0.4, index * 1.7, index * 0.2);
      this.gravelDummy.scale.set(
        0.12 + (index % 3) * 0.06,
        0.08,
        0.12 + (index % 4) * 0.05,
      );
      this.gravelDummy.updateMatrix();
      this.gravelMesh.setMatrixAt(index, this.gravelDummy.matrix);
    }
    this.gravelMesh.instanceMatrix.needsUpdate = true;
    for (const item of this.junctions) {
      const z = distance - item.at;
      item.group.visible = z > -85 && z < 35;
      item.group.position.set(
        roadCenter(item.at, bend) + item.side * (roadWidth(item.at) / 2),
        0.02,
        z,
      );
    }
    for (const [index, item] of this.jumps.entries()) {
      const jump = jumps[index];
      item.group.visible =
        !!jump &&
        distance - jump.at > -85 &&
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
      item.group.position.set(roadCenter(jump.at, bend), 0, distance - jump.at);
      updateRibbon(item.gap, jump.at, jump.length, bend, 1, 0, 0.02);
      updateRibbon(
        item.rims[0]!,
        jump.at,
        jump.length,
        bend,
        0.08,
        -0.96,
        0.09,
      );
      updateRibbon(item.rims[1]!, jump.at, jump.length, bend, 0.08, 0.96, 0.09);
      item.ramp.scale.set(roadWidth(jump.at), 0.16, 3);
      item.ramp.position.x =
        roadCenter(jump.at - 1.5, bend) - roadCenter(jump.at, bend);
      item.landing.scale.set(roadWidth(jump.at + jump.length), 0.12, 2);
      item.landing.position.set(
        roadCenter(jump.at + jump.length + 1, bend) - roadCenter(jump.at, bend),
        0.15,
        -jump.length - 1,
      );
      if (warning) {
        const warningAt = jump.at - 150;
        const z = distance - warningAt;
        warning.group.visible = z > -85 && z < 35;
        warning.group.name = `jump-warning-${jump.id}`;
        warning.group.position.set(
          roadCenter(warningAt, bend) + roadWidth(warningAt) / 2 + 2.5,
          0,
          z,
        );
      }
    }
    for (const [index, item] of this.patches.entries()) {
      const patch = patches[index];
      item.group.visible =
        !!patch &&
        distance - patch.at > -85 &&
        distance - patch.at - patch.length < 35;
      if (!patch) continue;
      item.group.position.set(
        roadCenter(patch.at, bend),
        0,
        distance - patch.at,
      );
      item.mesh.material =
        patch.kind === 'snow'
          ? this.snowPatchMaterial
          : patch.kind === 'water'
            ? this.waterMaterial
            : patch.kind === 'sand'
              ? this.sandMaterial
              : this.gravelPatchMaterial;
      updateRibbon(item.mesh, patch.at, patch.length, bend, 0.92, 0, 0.085);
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
