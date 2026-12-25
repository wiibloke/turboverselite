import { WebGLRenderer } from 'three';
import { createFoundationScene } from './core/foundation-scene.ts';
import './style.css';

const viewport = document.querySelector<HTMLDivElement>('#viewport');
const status = document.querySelector<HTMLParagraphElement>('#status');

if (!viewport || !status) {
  throw new Error('The application markup is missing.');
}

function showError(message: string): void {
  if (status) {
    status.textContent = message;
  }
}

let renderer: WebGLRenderer | undefined;

try {
  renderer = new WebGLRenderer({ antialias: true });
} catch (error) {
  console.error('Unable to initialize the Three.js renderer:', error);
  showError(
    'WebGL 2 could not start. Enable hardware acceleration or try a supported browser.',
  );
}

if (renderer) {
  const { scene, camera } = createFoundationScene();

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x0b1020);
  renderer.domElement.setAttribute('aria-hidden', 'true');
  viewport.append(renderer.domElement);

  function render(): void {
    if (!viewport || !renderer) return;

    const { width, height } = viewport.getBoundingClientRect();
    if (width === 0 || height === 0) return;

    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }

  render();
  status.textContent =
    'Three.js is ready. No game systems are implemented yet.';

  if (typeof ResizeObserver === 'undefined') {
    window.addEventListener('resize', render);
  } else {
    const observer = new ResizeObserver(render);
    observer.observe(viewport);
  }
}
