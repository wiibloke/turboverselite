import { GameModel } from './game/model.ts';
import { Keyboard } from './input/keyboard.ts';
import { GameView } from './core/view.ts';
import { ArcadeAudio } from './audio/arcade.ts';
import { CONFIG, LEVELS } from './config/game.ts';
import { getHazard } from './ui/hazard.ts';
import {
  Leaderboard,
  browserCookieStore,
  qualifies,
} from './ui/leaderboard.ts';
import { Notifications } from './ui/notifications.ts';
import './style.css';

const viewport = document.querySelector<HTMLDivElement>('#viewport');
const game = document.querySelector<HTMLElement>('#game');
const logo = document.querySelector<HTMLElement>('#game-logo');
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
const leaderboardButton = document.querySelector<HTMLButtonElement>(
  '#leaderboard-button',
);
const leaderboardPanel =
  document.querySelector<HTMLElement>('#leaderboard-panel');
const leaderboardClose =
  document.querySelector<HTMLButtonElement>('#leaderboard-close');
const leaderboardList =
  document.querySelector<HTMLOListElement>('#leaderboard-list');
const leaderboardConsent = document.querySelector<HTMLElement>(
  '#leaderboard-consent',
);
const leaderboardAllow =
  document.querySelector<HTMLButtonElement>('#leaderboard-allow');
const leaderboardDeny =
  document.querySelector<HTMLButtonElement>('#leaderboard-deny');
const leaderboardClear =
  document.querySelector<HTMLButtonElement>('#leaderboard-clear');
const leaderboardForm =
  document.querySelector<HTMLFormElement>('#leaderboard-form');
const leaderboardInitials = document.querySelector<HTMLInputElement>(
  '#leaderboard-initials',
);
const leaderboardScore = document.querySelector('#leaderboard-score');
const leaderboardMessage = document.querySelector('#leaderboard-message');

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
  const leaderboard = new Leaderboard(browserCookieStore());
  const notifications = new Notifications(hazard!);
  leaderboard.load();
  let previous = performance.now();
  let frame = 0;
  let previousFire = 1;
  let previousLocked = false;
  let previousCollected = 0;
  let previousHazard = '';
  let offered = false;
  let submittedScore: number | undefined;

  function renderLeaderboard(): void {
    if (
      !leaderboardList ||
      !leaderboardConsent ||
      !leaderboardForm ||
      !leaderboardClear ||
      !leaderboardMessage
    )
      return;
    leaderboardList.replaceChildren();
    if (!leaderboard.entries.length) {
      const empty = document.createElement('li');
      empty.textContent = 'No scores yet.';
      leaderboardList.append(empty);
    }
    for (const entry of leaderboard.entries) {
      const row = document.createElement('li');
      row.textContent = entry.initials;
      const score = document.createElement('span');
      score.textContent = String(entry.score).padStart(6, '0');
      row.append(score);
      leaderboardList.append(row);
    }
    leaderboardConsent.hidden = leaderboard.consent === 'allowed';
    leaderboardClear.hidden = leaderboard.consent !== 'allowed';
    const eligible =
      (model.showGameOver ||
        (model.status === 'complete' && model.level === LEVELS.length)) &&
      qualifies(leaderboard.entries, model.score) &&
      submittedScore !== model.score;
    leaderboardForm.hidden = leaderboard.consent !== 'allowed' || !eligible;
    if (leaderboardScore)
      leaderboardScore.textContent = `SCORE ${String(model.score).padStart(6, '0')}`;
    leaderboardMessage.textContent =
      leaderboard.message ||
      (leaderboard.consent === 'allowed' && !eligible
        ? 'Finish a run to submit a qualifying score.'
        : '');
  }

  function openLeaderboard(): void {
    if (!leaderboardPanel) return;
    keyboard.clear();
    leaderboardPanel.hidden = false;
    renderLeaderboard();
  }

  leaderboardButton?.addEventListener('click', openLeaderboard);
  leaderboardClose?.addEventListener('click', () => {
    if (leaderboardPanel) leaderboardPanel.hidden = true;
  });
  leaderboardAllow?.addEventListener('click', () => {
    leaderboard.allow();
    renderLeaderboard();
  });
  leaderboardDeny?.addEventListener('click', () => {
    leaderboard.deny();
    renderLeaderboard();
  });
  leaderboardClear?.addEventListener('click', () => {
    leaderboard.deny();
    renderLeaderboard();
  });
  leaderboardForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!leaderboardInitials) return;
    if (leaderboard.save(leaderboardInitials.value, model.score)) {
      submittedScore = model.score;
      leaderboardInitials.value = '';
    }
    renderLeaderboard();
  });

  play.addEventListener('click', () => {
    if (model.status === 'complete' && model.level < LEVELS.length)
      model.nextLevel();
    else if (model.status === 'over') model.retryLevel();
    else model.start();
    offered = false;
    notifications.clear();
    keyboard.clear();
    audio.unlock();
    play.blur();
    overlay.hidden = true;
    if (logo) logo.hidden = true;
    if (game) game.dataset.menu = 'false';
    previousFire = model.fireMultiplier;
    previousLocked = model.firePowerLocked;
    previousCollected = model.fireCollected;
    if (model.level === 1) submittedScore = undefined;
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
    if (leaderboardPanel && !leaderboardPanel.hidden) {
      gameView.update(model, 0);
      audio.update(model.speed * model.speedMultiplier, false);
      frame = requestAnimationFrame(tick);
      return;
    }
    model.step(dt, keyboard.controls);
    const menuVisible =
      model.status === 'ready' ||
      model.status === 'complete' ||
      model.showGameOver;
    if (logo) logo.hidden = !menuVisible;
    if (game) game.dataset.menu = String(menuVisible);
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
    const changed = model.fireMultiplier !== previousFire;
    const collected = model.fireCollected !== previousCollected;
    const locked = model.firePowerLocked && !previousLocked;
    if (changed || collected || locked) {
      const delta = model.fireMultiplier - previousFire;
      const label =
        delta > 0
          ? `FIRE +${delta}×`
          : delta < 0
            ? `FIRE −${Math.abs(delta)}×`
            : `FIRE ×${model.fireMultiplier}`;
      notifications.push({
        key: `fire:${model.fireCollected}:${model.fireMultiplier}`,
        kind: 'fire',
        icon: 'M13 2 4 14h7l-1 8 10-12h-7l1-8Z',
        label: locked ? `${label} • LOCKED` : label,
      });
    }
    previousFire = model.fireMultiplier;
    previousLocked = model.firePowerLocked;
    previousCollected = model.fireCollected;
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
      if (warning && (model.status === 'playing' || model.fallTimer > 0)) {
        const key = `${warning.kind}:${warning.title}`;
        if (key !== previousHazard)
          notifications.push({
            key: `${key}:${now}`,
            kind: warning.kind,
            icon: warning.icon,
            label: `${warning.title} • ${warning.detail}`,
          });
        previousHazard = key;
      } else {
        previousHazard = '';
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
      if (
        !offered &&
        (model.showGameOver || model.level === LEVELS.length) &&
        leaderboard.consent !== 'denied' &&
        qualifies(leaderboard.entries, model.score)
      ) {
        offered = true;
        openLeaderboard();
      }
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
