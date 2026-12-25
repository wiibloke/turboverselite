import { GameModel } from './game/model.ts';
import { Keyboard } from './input/keyboard.ts';
import { GameView } from './core/view.ts';
import './style.css';

const viewport = document.querySelector<HTMLDivElement>('#viewport');
const status = document.querySelector<HTMLParagraphElement>('#status');
const play = document.querySelector<HTMLButtonElement>('#play');
const layout = document.querySelector<HTMLButtonElement>('#layout');
const environment = document.querySelector<HTMLButtonElement>('#environment');
const overlay = document.querySelector<HTMLElement>('#overlay');
const title = document.querySelector<HTMLElement>('#overlay-title');
const summary = document.querySelector<HTMLElement>('#overlay-summary');

if (
  !viewport ||
  !status ||
  !play ||
  !layout ||
  !environment ||
  !overlay ||
  !title ||
  !summary
) {
  throw new Error('The application markup is missing.');
}

let view: GameView | undefined;
try {
  view = new GameView(viewport);
} catch (error) {
  console.error('Unable to initialize the Three.js renderer:', error);
  status.textContent =
    'WebGL 2 could not start. Enable hardware acceleration or try a supported browser.';
  play.disabled = true;
}

if (view) {
  const gameView = view;
  const model = new GameModel();
  const keyboard = new Keyboard();
  let previous = performance.now();
  let frame = 0;

  play.addEventListener('click', () => {
    model.start();
    keyboard.clear();
    play.blur();
    overlay.hidden = true;
  });
  layout.addEventListener('click', () => {
    keyboard.layout = keyboard.layout === 'arrows' ? 'qaop' : 'arrows';
    keyboard.clear();
    layout.textContent =
      keyboard.layout === 'arrows' ? 'CONTROLS: ARROWS' : 'CONTROLS: QAOP';
    layout.setAttribute('aria-pressed', String(keyboard.layout === 'qaop'));
    layout.blur();
  });
  environment.addEventListener('click', () => {
    gameView.environment = gameView.environment === 'real' ? 'sci-fi' : 'real';
    environment.textContent =
      gameView.environment === 'real' ? 'WORLD: REAL' : 'WORLD: SCI-FI';
    environment.setAttribute(
      'aria-pressed',
      String(gameView.environment === 'sci-fi'),
    );
    environment.blur();
  });

  function tick(now: number): void {
    const dt = Math.min((now - previous) / 1000, 0.05);
    previous = now;
    model.step(dt, keyboard.controls);
    gameView.update(model);
    const damage = document.querySelector('#damage');
    const score = document.querySelector('#score');
    const speed = document.querySelector('#speed');
    const fire = document.querySelector('#fire');
    const shield = document.querySelector<HTMLElement>('#shield');
    const shieldTime = document.querySelector('#shield-time');
    if (damage) damage.textContent = `${model.damage}%`;
    if (score) score.textContent = String(model.score).padStart(6, '0');
    if (speed) speed.textContent = `×${model.speedMultiplier}`;
    if (fire) fire.textContent = `×${model.fireMultiplier}`;
    if (shield) shield.hidden = model.shield <= 0;
    if (shieldTime) shieldTime.textContent = `${Math.ceil(model.shield)}s`;
    if (model.status === 'over' || model.status === 'complete') {
      overlay!.hidden = false;
      title!.textContent =
        model.status === 'over' ? 'GAME OVER' : 'LEVEL COMPLETE';
      summary!.textContent = `FINAL SCORE: ${String(model.score).padStart(6, '0')}`;
      play!.textContent = 'RESTART';
    }
    status!.textContent =
      model.status === 'ready'
        ? 'PRESS PLAY • 60 SECONDS • ORIGINAL ARCADE RACING'
        : model.status === 'playing'
          ? 'ARROWS / QAOP TO DRIVE • SPACE TO FIRE'
          : 'PRESS RESTART TO RACE AGAIN';
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
  window.addEventListener(
    'pagehide',
    () => {
      cancelAnimationFrame(frame);
      keyboard.dispose();
      gameView.dispose();
    },
    { once: true },
  );
}
