import {
  BoxGeometry,
  ConeGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
} from 'three';
import { roadCenter, roadWidth, type Environment } from '../config/game.ts';

interface Strip {
  mesh: Mesh;
  z: number;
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

  constructor() {
    this.ground = new Mesh(new PlaneGeometry(180, 180), this.groundMaterial);
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.set(0, -0.12, -25);
    this.ground.receiveShadow = true;
    this.group.add(this.ground);
    for (let i = 0; i < 50; i++) {
      const z = -80 + i * 2.2;
      this.strips.push({ mesh: this.add(this.asphalt, 0.06, 2.24), z });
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
    for (const item of this.scenery) {
      item.natural.visible = !sciFi;
      item.neon.visible = sciFi;
    }
    for (const item of this.gravel) item.mesh.visible = !sciFi;
  }

  update(distance: number): void {
    for (const strip of this.strips) {
      const center = roadCenter(distance - strip.z);
      strip.mesh.position.set(center, 0, strip.z);
      strip.mesh.scale.x = roadWidth(distance - strip.z);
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
