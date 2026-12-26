import {
  AdditiveBlending,
  BoxGeometry,
  CatmullRomCurve3,
  ConeGeometry,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import { CONFIG, roadPoint, roadWidth } from '../config/game.ts';
import { nebulaTexture } from './textures.ts';

const cyan = 0x5cecff;
const violet = 0xb478ff;

export class SciFiLandscape {
  readonly group = new Group();
  readonly nebula = nebulaTexture();
  private readonly islands: {
    group: Group;
    side: number;
    z: number;
    y: number;
    offset: number;
  }[] = [];
  private readonly buildings: {
    group: Group;
    side: number;
    z: number;
    y: number;
    offset: number;
  }[] = [];
  private readonly rockMaterial = new MeshStandardMaterial({
    color: 0x26334f,
    roughness: 0.95,
    emissive: 0x102344,
    emissiveIntensity: 0.35,
  });
  private readonly landMaterial = new MeshStandardMaterial({
    color: 0x246b64,
    roughness: 0.9,
    emissive: 0x123d46,
    emissiveIntensity: 0.3,
  });
  private readonly treeMaterial = new MeshStandardMaterial({
    color: 0x43b6a0,
    roughness: 0.8,
    emissive: 0x174d58,
    emissiveIntensity: 0.25,
  });
  private readonly buildingMaterial = new MeshStandardMaterial({
    color: 0x172b55,
    roughness: 0.35,
    metalness: 0.35,
    emissive: 0x14264a,
    emissiveIntensity: 0.35,
  });
  private readonly neon = [cyan, violet].map(
    (color) =>
      new MeshBasicMaterial({
        color,
        toneMapped: false,
        blending: AdditiveBlending,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      }),
  );

  constructor() {
    this.group.name = 'sci-fi-landscape';
    this.group.visible = false;
    for (let index = 0; index < 8; index++) {
      const side = index % 2 === 0 ? -1 : 1;
      const island = new Group();
      island.name = `sci-fi-island-${index + 1}`;
      const rock = new Mesh(new IcosahedronGeometry(1, 1), this.rockMaterial);
      rock.scale.set(3.2 + (index % 3) * 0.4, 3.5, 2.6);
      rock.position.y = -1.3;
      island.add(rock);
      const land = new Mesh(
        new CylinderGeometry(3.1, 2.6, 0.7, 12),
        this.landMaterial,
      );
      land.position.y = 1.8;
      island.add(land);
      for (let tree = 0; tree < 4; tree++) {
        const trunk = new Mesh(
          new CylinderGeometry(0.12, 0.2, 1.4, 8),
          this.rockMaterial,
        );
        trunk.position.set(
          Math.cos(tree * 2.1) * 1.6,
          2.8,
          Math.sin(tree * 2.1) * 1.2,
        );
        island.add(trunk);
        for (let crown = 0; crown < 2; crown++) {
          const leaves = new Mesh(
            new ConeGeometry(0.8 - crown * 0.2, 1.2, 10),
            this.treeMaterial,
          );
          leaves.position.set(
            trunk.position.x,
            3.3 + crown * 0.6,
            trunk.position.z,
          );
          island.add(leaves);
        }
      }
      for (let strip = 0; strip < 4; strip++) {
        const angle = (strip / 4) * Math.PI * 2 + index * 0.4;
        const curve = new CatmullRomCurve3([
          new Vector3(Math.cos(angle) * 0.7, -4.3, Math.sin(angle) * 0.7),
          new Vector3(
            Math.cos(angle + 0.2) * 2.1,
            -1.8,
            Math.sin(angle + 0.2) * 1.8,
          ),
          new Vector3(
            Math.cos(angle - 0.15) * 2.8,
            0.7,
            Math.sin(angle - 0.15) * 2.1,
          ),
          new Vector3(Math.cos(angle) * 2.4, 2.1, Math.sin(angle) * 1.8),
        ]);
        const neon = new Mesh(
          new TubeGeometry(curve, 18, 0.065, 6, false),
          this.neon[index % 2]!,
        );
        neon.name = 'island-neon-strip';
        island.add(neon);
      }
      this.group.add(island);
      this.islands.push({
        group: island,
        side,
        z: -35 - index * 19,
        y: 8 + (index % 3) * 5,
        offset: 22 + (index % 3) * 8,
      });
    }
    for (let index = 0; index < 10; index++) {
      const side = index % 2 === 0 ? -1 : 1;
      const building = new Group();
      building.name = `sci-fi-building-${index + 1}`;
      const height = 5 + (index % 4) * 2.5;
      const tower = new Mesh(
        new BoxGeometry(2.2, height, 2.2),
        this.buildingMaterial,
      );
      building.add(tower);
      const crown = new Mesh(
        new CylinderGeometry(0.7, 1.4, 2.2, 6),
        this.buildingMaterial,
      );
      crown.position.y = height / 2 + 0.8;
      building.add(crown);
      for (const edge of [-1, 1]) {
        const fin = new Mesh(
          new BoxGeometry(0.22, height * 0.85, 0.4),
          this.neon[index % 2]!,
        );
        fin.position.set(edge * 1.25, 0, 1.2);
        fin.rotation.z = edge * 0.12;
        building.add(fin);
      }
      const ring = new Mesh(
        new TorusGeometry(1.6, 0.08, 6, 24),
        this.neon[(index + 1) % 2]!,
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = height / 2 - 0.4;
      building.add(ring);
      this.group.add(building);
      this.buildings.push({
        group: building,
        side,
        z: -22 - index * 15,
        y: 3 + (index % 3) * 3,
        offset: 20 + (index % 5) * 6,
      });
    }
  }

  update(distance: number, time: number, bend: number, level: number): void {
    if (!this.group.visible) return;
    const reference = distance - CONFIG.playerZ;
    for (const [index, item] of this.islands.entries()) {
      const z = ((item.z + distance * 0.6) % 180) - 150;
      const world = distance - z;
      const point = roadPoint(
        world,
        reference,
        bend,
        level,
        item.side * (roadWidth(world) / 2 + item.offset),
      );
      item.group.position.set(
        point.x,
        item.y + Math.sin(time * 0.65 + index) * 0.7,
        point.z,
      );
      item.group.rotation.y = Math.sin(time * 0.2 + index) * 0.18;
    }
    for (const [index, item] of this.buildings.entries()) {
      const z = ((item.z + distance * 0.45) % 180) - 150;
      const world = distance - z;
      const point = roadPoint(
        world,
        reference,
        bend,
        level,
        item.side * (roadWidth(world) / 2 + item.offset),
      );
      item.group.position.set(
        point.x,
        item.y + Math.sin(time * 0.45 + index) * 0.4,
        point.z,
      );
      item.group.rotation.y = point.heading + (index % 2 === 0 ? 0.2 : -0.2);
    }
  }
}
