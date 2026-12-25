import {
  BoxGeometry,
  CanvasTexture,
  ConeGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
} from 'three';
import {
  JUMPS,
  JUNCTIONS,
  junctionAt,
  jumpAt,
  roadCenter,
  roadWidth,
  type Environment,
} from '../config/game.ts';

interface Strip {
  mesh: Mesh;
  z: number;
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
    mesh: Mesh;
    offset: number;
    z: number;
    side: number;
  }[] = [];
  private readonly ground: Mesh;
  private readonly groundMaterial = new MeshStandardMaterial({
    color: 0x305b48,
    roughness: 1,
  });
  private readonly asphalt = new MeshStandardMaterial({
    color: 0x303c53,
    roughness: 0.95,
  });
  private readonly verge = new MeshStandardMaterial({
    color: 0x8d6d48,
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
  private readonly junctions: { group: Group; at: number; side: number }[] = [];
  private readonly jumps: {
    group: Group;
    at: number;
    required: number;
    length: number;
  }[] = [];
  private readonly jumpWarnings: { group: Group; at: number }[] = [];
  private readonly gapMaterial = new MeshStandardMaterial({
    color: 0x081424,
    roughness: 0.2,
    emissive: 0x08192c,
  });
  private readonly jumpMaterial = new MeshStandardMaterial({
    color: 0xffd54a,
    emissive: 0x9b470c,
  });
  private readonly hardJumpMaterial = new MeshStandardMaterial({
    color: 0xff684e,
    emissive: 0x9b281f,
  });

  constructor() {
    this.ground = new Mesh(new PlaneGeometry(180, 180), this.groundMaterial);
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.set(0, -0.12, -25);
    this.ground.receiveShadow = true;
    this.group.add(this.ground);
    for (let i = 0; i < 50; i++) {
      const z = -80 + i * 2.2;
      const strip = this.add(this.asphalt, 0.06, 2.24);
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
      for (const side of [-1, 1]) {
        this.dashes.push({
          mesh: this.add(this.lane, 0.11, 1.7),
          z: i * 4 + side * 0.001,
        });
      }
    }
    for (let i = 0; i < 15; i++) {
      for (const side of [-1, 1]) {
        const mesh = new Group();
        const natural = new Group();
        const neon = new Group();
        natural.name = 'natural-scenery';
        neon.name = 'neon-scenery';
        neon.visible = false;
        const variant = (i + (side === 1 ? 1 : 0)) % 3;
        const bark = new MeshStandardMaterial({ color: 0x715141 });
        const green = new MeshStandardMaterial({
          color: i % 2 ? 0x42a76a : 0x277e63,
        });
        const rock = new MeshStandardMaterial({
          color: 0x7e8a87,
          flatShading: true,
        });
        if (variant === 0) {
          const trunk = new Mesh(this.box, bark);
          trunk.scale.set(0.45, 2, 0.45);
          trunk.position.y = 1;
          natural.add(trunk);
          for (let level = 0; level < 3; level++) {
            const leaves = new Mesh(this.cone, green);
            leaves.scale.set(1.8 - level * 0.35, 2.1, 1.8 - level * 0.35);
            leaves.position.y = 2.2 + level * 0.7;
            leaves.castShadow = true;
            natural.add(leaves);
          }
        } else if (variant === 1) {
          const stone = new Mesh(this.cone, rock);
          stone.scale.set(1.3, 1.3, 1.2);
          stone.position.y = 0.5;
          stone.rotation.z = 0.25;
          natural.add(stone);
        } else {
          const shrub = new Mesh(this.cone, green);
          shrub.scale.set(1.3, 1.2, 1.3);
          shrub.position.y = 0.5;
          natural.add(shrub);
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
          const tower = new Mesh(this.box, neonMaterial);
          tower.scale.set(1.4, 4.5, 1.4);
          tower.position.y = 2.25;
          neon.add(tower);
          for (const y of [1, 2.4, 3.8]) {
            const light = new Mesh(this.box, glow);
            light.scale.set(1.6, 0.18, 1.6);
            light.position.y = y;
            neon.add(light);
          }
        } else if (variant === 1) {
          const crystal = new Mesh(this.cone, neonMaterial);
          crystal.scale.set(1.3, 3.5, 1.3);
          crystal.position.y = 1.7;
          neon.add(crystal);
          const tip = new Mesh(this.cone, glow);
          tip.scale.set(0.45, 0.7, 0.45);
          tip.position.y = 3.7;
          neon.add(tip);
        } else {
          const base = new Mesh(this.box, neonMaterial);
          base.scale.set(2, 0.6, 2);
          base.position.y = 0.3;
          neon.add(base);
          const pole = new Mesh(this.box, glow);
          pole.scale.set(0.18, 3.3, 0.18);
          pole.position.y = 1.9;
          neon.add(pole);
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
    });
    for (let i = 0; i < 70; i++) {
      const mesh = new Mesh(this.box, gravelMaterial);
      mesh.scale.set(0.15 + (i % 3) * 0.08, 0.07, 0.15 + (i % 4) * 0.07);
      mesh.rotation.y = i * 1.7;
      this.group.add(mesh);
      this.gravel.push({
        mesh,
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
    for (const jump of JUMPS) {
      const group = new Group();
      group.name = `bridge-jump-${jump.id}`;
      const gap = new Mesh(this.box, this.gapMaterial);
      gap.scale.set(18, 0.08, jump.length);
      gap.position.y = 0.02;
      group.add(gap);
      const material =
        jump.required === 3 ? this.jumpMaterial : this.hardJumpMaterial;
      for (const side of [-1, 1]) {
        const rail = new Mesh(this.box, material);
        rail.scale.set(0.2, 0.18, jump.length);
        rail.position.set(side * 6.5, 0.13, 0);
        group.add(rail);
        const ramp = new Mesh(this.box, material);
        ramp.scale.set(3, 0.18, 0.6);
        ramp.position.set(side * 3.5, 0.15, -jump.length / 2 - 1);
        ramp.rotation.y = side * 0.45;
        group.add(ramp);
      }
      for (let i = 0; i < 3; i++) {
        const warning = new Mesh(this.cone, material);
        warning.scale.set(0.5, 0.8, 0.3);
        warning.rotation.x = Math.PI / 2;
        warning.position.set((i - 1) * 2, 0.18, -jump.length / 2 - 2);
        group.add(warning);
      }
      this.group.add(group);
      this.jumps.push({ group, ...jump });
      const warningGroup = new Group();
      warningGroup.name = `jump-warning-${jump.id}`;
      const warningSign = sign(`JUMP ${jump.required}x`, 0xffd54a);
      warningSign.position.set(0, 2.5, 0);
      const holdSign = sign('HOLD GAS', 0xffd54a);
      holdSign.position.set(0, 1.1, 0);
      const post = new Mesh(this.box, this.jumpMaterial);
      post.scale.set(0.25, 2.5, 0.25);
      post.position.set(-2.1, 1.25, 0);
      warningGroup.add(warningSign, holdSign, post);
      this.group.add(warningGroup);
      this.jumpWarnings.push({ group: warningGroup, at: jump.at - 150 });
    }
  }

  setEnvironment(environment: Environment): void {
    const sciFi = environment === 'sci-fi';
    this.groundMaterial.color.setHex(sciFi ? 0x10233e : 0x305b48);
    this.asphalt.color.setHex(sciFi ? 0x142441 : 0x303c53);
    this.asphalt.roughness = sciFi ? 0.3 : 0.95;
    this.verge.color.setHex(sciFi ? 0x25345f : 0x8d6d48);
    this.white.color.setHex(sciFi ? 0x52dfff : 0xffed9c);
    this.lane.color.setHex(sciFi ? 0x9668ff : 0xf2e9c0);
    this.white.emissive.setHex(sciFi ? 0x168db8 : 0);
    this.lane.emissive.setHex(sciFi ? 0x5e30bd : 0);
    this.gapMaterial.color.setHex(sciFi ? 0x070e2b : 0x081424);
    this.gapMaterial.emissive.setHex(sciFi ? 0x092d62 : 0x08192c);
    for (const item of this.scenery) {
      item.natural.visible = !sciFi;
      item.neon.visible = sciFi;
    }
    for (const item of this.gravel) item.mesh.visible = !sciFi;
  }

  update(distance: number): void {
    for (const strip of this.strips) {
      const world = distance - strip.z;
      const center = roadCenter(world);
      strip.mesh.position.set(center, 0, strip.z);
      strip.mesh.scale.x = roadWidth(world);
      strip.mesh.visible = !jumpAt(world);
    }
    for (const [index, strip] of this.verges.entries()) {
      const side = index % 2 === 0 ? -1 : 1;
      const z = Math.round(strip.z * 10) / 10;
      const world = distance - z;
      strip.mesh.position.set(
        roadCenter(world) + side * (roadWidth(world) / 2 + 1.1),
        -0.02,
        z,
      );
      strip.mesh.scale.x = 2.2;
      const junction = junctionAt(world);
      strip.mesh.visible = !jumpAt(world) && junction?.side !== side;
    }
    for (const [index, strip] of this.edges.entries()) {
      const side = index % 2 === 0 ? -1 : 1;
      const z = Math.round(strip.z * 10) / 10;
      const world = distance - z;
      strip.mesh.position.set(
        roadCenter(world) + side * (roadWidth(world) / 2 - 0.17),
        0.08,
        z,
      );
      strip.mesh.scale.x = 0.16;
      const junction = junctionAt(world);
      strip.mesh.visible = !jumpAt(world) && junction?.side !== side;
    }
    for (const [index, strip] of this.dashes.entries()) {
      const side = index % 2 === 0 ? -1 : 1;
      const z = ((strip.z + distance) % 104) - 80;
      const world = distance - z;
      strip.mesh.position.set(
        roadCenter(world) + (side * roadWidth(world)) / 6,
        0.08,
        z,
      );
      strip.mesh.scale.x = 0.13;
      strip.mesh.visible = !jumpAt(world);
    }
    for (const item of this.scenery) {
      const z = ((item.z + distance) % 105) - 78;
      const world = distance - z;
      item.mesh.position.set(
        roadCenter(world) +
          item.side * (roadWidth(world) / 2 + 3 + (item.variant % 2) * 2),
        0,
        z,
      );
    }
    for (const item of this.gravel) {
      const z = ((item.z + distance) % 105) - 78;
      const world = distance - z;
      item.mesh.position.set(
        roadCenter(world) + item.side * (roadWidth(world) / 2 + item.offset),
        0.07,
        z,
      );
    }
    for (const item of this.junctions) {
      const z = distance - item.at;
      item.group.visible = z > -85 && z < 35;
      item.group.position.set(
        roadCenter(item.at) + item.side * (roadWidth(item.at) / 2),
        0.02,
        z,
      );
    }
    for (const item of this.jumps) {
      const z = distance - item.at - item.length / 2;
      item.group.visible = z > -85 && z < 35;
      item.group.position.set(roadCenter(item.at + item.length / 2), 0, z);
    }
    for (const item of this.jumpWarnings) {
      const z = distance - item.at;
      item.group.visible = z > -85 && z < 35;
      item.group.position.set(
        roadCenter(item.at) + roadWidth(item.at) / 2 + 2.5,
        0,
        z,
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
