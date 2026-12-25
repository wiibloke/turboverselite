import { GameModel } from './game/model.ts';
import { Keyboard } from './input/keyboard.ts';
import { GameView } from './core/view.ts';
import { ArcadeAudio } from './audio/arcade.ts';
import { CONFIG } from './config/game.ts';
import './style.css';

const viewport = document.querySelector<HTMLDivElement>('#viewport');
const status = document.querySelector<HTMLParagraphElement>('#status');
const play = document.querySelector<HTMLButtonElement>('#play');
const layout = document.querySelector<HTMLButtonElement>('#layout');
const environment = document.querySelector<HTMLElement>('#environment');
const overlay = document.querySelector<HTMLElement>('#overlay');
const title = document.querySelector<HTMLElement>('#overlay-title');
const summary = document.querySelector<HTMLElement>('#overlay-summary');
const damage = document.querySelector('#damage');
const score = document.querySelector('#score');
const speed = document.querySelector('#speed');
const fire = document.querySelector('#fire');
const shield = document.querySelector<HTMLElement>('#shield');
const shieldTime = document.querySelector('#shield-time');
const hazard = document.querySelector<HTMLElement>('#hazard');
const timer = document.querySelector('#timer');
const powerIndicator = document.querySelector<HTMLElement>('#power-indicator');
const powerValue = document.querySelector('#power-value');
const powerFill = document.querySelector<HTMLElement>('#power-fill');
const powerRate = document.querySelector('#power-rate');
const powerTime = document.querySelector('#power-time');
const powerSpeed = document.querySelector('#power-speed');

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
  title.textContent = 'WEBGL UNAVAILABLE';
  summary.textContent = status.textContent;
  play.disabled = true;
}

if (view) {
  const gameView = view;
  const model = new GameModel();
  const keyboard = new Keyboard();
  const audio = new ArcadeAudio();
  let previous = performance.now();
  let frame = 0;

  play.addEventListener('click', () => {
    model.start();
    keyboard.clear();
    audio.unlock();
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
  function tick(now: number): void {
    const wallDt = (now - previous) / 1000;
    const dt = Math.min(wallDt, 0.05);
    previous = now;
    model.step(dt, keyboard.controls);
    if (gameView.environment !== model.environment)
      gameView.setEnvironment(model.environment);
    gameView.update(model, wallDt);
    for (const event of model.events) audio.play(event);
    model.events = [];
    audio.update(
      model.speed * model.speedMultiplier,
      model.status === 'playing',
    );
    if (damage) damage.textContent = `${model.damage}%`;
    if (score) score.textContent = String(model.score).padStart(6, '0');
    if (speed) speed.textContent = `×${model.speedMultiplier}`;
    if (fire) fire.textContent = `×${model.fireMultiplier}`;
    if (powerIndicator)
      powerIndicator.dataset.locked = String(model.firePowerLocked);
    if (powerValue) powerValue.textContent = `×${model.fireMultiplier}`;
    if (powerSpeed) powerSpeed.textContent = `SPD ×${model.speedMultiplier}`;
    if (powerFill)
      powerFill.style.width = `${(model.fireMultiplier / 8) * 100}%`;
    if (powerRate)
      powerRate.textContent = `${model.fireCollected}/${model.fireEncountered} • ${Math.round(model.firePickupRate * 100)}%`;
    if (powerTime)
      powerTime.textContent = model.firePowerLocked
        ? 'LOCKED'
        : model.fireBoostRemaining > 0
          ? `${Math.ceil(model.fireBoostRemaining)}s`
          : '80% TO LOCK';
    if (shield) shield.hidden = model.shield <= 0;
    if (shieldTime) shieldTime.textContent = `${Math.ceil(model.shield)}s`;
    const remaining = Math.ceil(CONFIG.duration - model.elapsed);
    if (timer)
      timer.textContent = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
    environment!.textContent =
      model.environment === 'real' ? 'WORLD: REAL' : 'WORLD: SCI-FI';
    environment!.dataset.world = model.environment;
    if (hazard) {
      const jump = model.upcomingJump;
      const junction = model.upcomingJunction;
      const message =
        model.fallTimer > 0
          ? 'JUMP FAILED • FALLING!'
          : model.respawnTimer > 0
            ? 'CRASH • RECOVERING • POWER HALVED'
            : model.jump
              ? 'AIRBORNE • HOLD ACCELERATE'
              : jump
                ? `${model.offRoad ? 'OFF ROAD • ' : ''}${model.slowMotion ? 'SLOW-MO • ' : ''}JUMP AHEAD • ${jump.required}×+ SPEED • HOLD GAS • ${Math.ceil(jump.at - (model.distance - CONFIG.playerZ))}m`
                : model.offRoad
                  ? 'OFF ROAD • STEER BACK!'
                  : junction
                    ? `JUNCTION • ${junction.side < 0 ? 'LEFT' : 'RIGHT'} ${junction.branch.toUpperCase()} / STRAIGHT ${junction.main.toUpperCase()}`
                    : model.bonusTimer > 0
                      ? `BONUS • +${CONFIG.bonusPickupScore}`
                      : model.roadHint;
      hazard.hidden =
        (model.status !== 'playing' && model.fallTimer <= 0) || !message;
      hazard.textContent = message;
      hazard.dataset.kind =
        model.fallTimer > 0 ? 'danger' : jump || model.jump ? 'jump' : '';
    }
    if (model.showGameOver || model.status === 'complete') {
      overlay!.hidden = false;
      title!.textContent =
        model.status === 'over' ? 'GAME OVER' : 'LEVEL COMPLETE';
      summary!.textContent = `${model.crashReason === 'jump' ? 'JUMP FAILED • ' : ''}FINAL SCORE: ${String(model.score).padStart(6, '0')}`;
      play!.textContent = 'RESTART';
    }
    status!.textContent =
      model.status === 'ready'
        ? 'PRESS PLAY • 3 MINUTES • ARROWS / QAOP • SPACE TO FIRE'
        : model.status === 'playing'
          ? `${keyboard.layout === 'arrows' ? '← → STEER • ↑ GAS • ↓ BRAKE' : 'A / O STEER • Q GAS • P BRAKE'} • SPACE FIRE • ${Math.floor(Math.ceil(CONFIG.duration - model.elapsed) / 60)}:${String(Math.ceil(CONFIG.duration - model.elapsed) % 60).padStart(2, '0')}`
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
      audio.dispose();
    },
    { once: true },
  );
}
