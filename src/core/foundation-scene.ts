import {
  AmbientLight,
  DirectionalLight,
  IcosahedronGeometry,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
} from 'three';

export function createFoundationScene(): {
  scene: Scene;
  camera: PerspectiveCamera;
} {
  const scene = new Scene();
  const camera = new PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 0, 5);

  const geometry = new IcosahedronGeometry(1, 0);
  const material = new MeshStandardMaterial({
    color: 0x54f0d1,
    flatShading: true,
    roughness: 0.45,
  });
  const marker = new Mesh(geometry, material);
  marker.name = 'foundation-marker';
  marker.rotation.set(0.3, 0.5, 0.15);
  scene.add(marker);

  scene.add(new AmbientLight(0xffffff, 1.2));
  const light = new DirectionalLight(0xffffff, 3);
  light.position.set(3, 4, 5);
  scene.add(light);

  return { scene, camera };
}
