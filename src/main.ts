import { GameModel } from './game/model.ts';
import { Keyboard } from './input/keyboard.ts';
import { GameView } from './core/view.ts';
import { ArcadeAudio } from './audio/arcade.ts';
import { CONFIG, LEVELS } from './config/game.ts';
import { getHazard } from './ui/hazard.ts';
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
const level = document.querySelector('#level');
const progress = document.querySelector('#progress');
const powerIndicator = document.querySelector<HTMLElement>('#power-indicator');
const powerValue = document.querySelector('#power-value');
const powerTime = document.querySelector('#power-time');
const hazardTitle = document.querySelector('#hazard-title');
const hazardDetail = document.querySelector('#hazard-detail');
const hazardIcon = document.querySelector('#hazard-icon');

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
  let previousFire = 1;
  let previousLocked = false;
  let previousCollected = 0;
  let powerPopupUntil = 0;

  play.addEventListener('click', () => {
    if (model.status === 'complete' && model.level < LEVELS.length)
      model.nextLevel();
    else if (model.status === 'over') model.retryLevel();
    else model.start();
    keyboard.clear();
    audio.unlock();
    play.blur();
    overlay.hidden = true;
    previousFire = model.fireMultiplier;
    previousLocked = model.firePowerLocked;
    previousCollected = model.fireCollected;
    powerPopupUntil = 0;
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
    if (level) level.textContent = `LEVEL ${model.level}/${LEVELS.length}`;
    if (powerIndicator) {
      const changed = model.fireMultiplier !== previousFire;
      const collected = model.fireCollected !== previousCollected;
      const locked = model.firePowerLocked && !previousLocked;
      if (changed || collected || locked) {
        powerPopupUntil = now + 1600;
        if (powerValue) {
          const delta = model.fireMultiplier - previousFire;
          powerValue.textContent =
            delta > 0
              ? `+${delta}×`
              : delta < 0
                ? `−${Math.abs(delta)}×`
                : `×${model.fireMultiplier}`;
        }
      }
      powerIndicator.hidden = now > powerPopupUntil;
      powerIndicator.dataset.locked = String(model.firePowerLocked);
      if (powerTime)
        powerTime.textContent = model.firePowerLocked
          ? 'LOCKED'
          : model.fireBoostRemaining > 0
            ? `${Math.ceil(model.fireBoostRemaining)}s`
            : 'FIRE';
      previousFire = model.fireMultiplier;
      previousLocked = model.firePowerLocked;
      previousCollected = model.fireCollected;
    }
    if (shield) shield.hidden = model.shield <= 0;
    if (shieldTime) shieldTime.textContent = `${Math.ceil(model.shield)}s`;
    const remaining = Math.ceil(CONFIG.duration - model.elapsed);
    if (timer)
      timer.textContent = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
    environment!.textContent =
      model.environment === 'real' ? 'WORLD: REAL' : 'WORLD: SCI-FI';
    environment!.dataset.world = model.environment;
    if (hazard) {
      const warning = getHazard(model);
      hazard.hidden =
        (model.status !== 'playing' && model.fallTimer <= 0) || !warning;
      if (warning) {
        if (hazardTitle && hazardTitle.textContent !== warning.title)
          hazardTitle.textContent = warning.title;
        if (hazardDetail && hazardDetail.textContent !== warning.detail)
          hazardDetail.textContent = warning.detail;
        hazardIcon?.setAttribute('d', warning.icon);
        hazard.dataset.kind = warning.kind;
      }
    }
    if (model.showGameOver || model.status === 'complete') {
      overlay!.hidden = false;
      title!.textContent =
        model.status === 'over'
          ? 'GAME OVER'
          : model.level === LEVELS.length
            ? 'CAMPAIGN COMPLETE'
            : 'LEVEL COMPLETE';
      summary!.textContent = `${model.crashReason === 'jump' ? 'JUMP FAILED • ' : ''}LEVEL SCORE: ${String(model.levelScore).padStart(6, '0')} • TOTAL: ${String(model.score).padStart(6, '0')}`;
      if (progress)
        progress.textContent = `LEVEL ${model.level}/${LEVELS.length} • ${model.levelConfig.name}`;
      play!.textContent =
        model.status === 'over'
          ? 'RETRY LEVEL'
          : model.level < LEVELS.length
            ? 'NEXT LEVEL'
            : 'RESTART CAMPAIGN';
    } else if (model.status === 'ready') {
      if (progress)
        progress.textContent = `LEVEL 1/${LEVELS.length} • ${LEVELS[0]!.name}`;
      summary!.textContent = '90 seconds. Ten levels. Make it count.';
    }
    status!.textContent =
      model.status === 'ready'
        ? 'PRESS PLAY • 90 SECONDS • ARROWS / QAOP • SPACE TO FIRE'
        : model.status === 'playing'
          ? `${keyboard.layout === 'arrows' ? '← → STEER • ↑ GAS • ↓ BRAKE' : 'A / O STEER • Q GAS • P BRAKE'} • SPACE FIRE • ${Math.floor(Math.ceil(CONFIG.duration - model.elapsed) / 60)}:${String(Math.ceil(CONFIG.duration - model.elapsed) % 60).padStart(2, '0')}`
          : model.status === 'complete' && model.level < LEVELS.length
            ? 'PRESS NEXT LEVEL TO CONTINUE'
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
