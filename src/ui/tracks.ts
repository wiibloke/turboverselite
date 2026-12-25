import { LEVEL_THEMES, splitSchedule } from '../config/game.ts';

export function trackPath(level: number): string {
  const points: string[] = [];
  const lobes = 2 + Math.floor(level / 3);
  for (let i = 0; i <= 48; i++) {
    const angle = (i / 48) * Math.PI * 2;
    const radius =
      24 +
      Math.sin(angle * lobes) * (1 + (level - 1) * 0.65) +
      Math.sin(angle * 2 + level) * 1.5;
    const x = 32 + Math.cos(angle) * radius;
    const y = 32 + Math.sin(angle) * radius * 0.72;
    points.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return `${points.join(' ')} Z`;
}

export function trackNote(level: number): string {
  const split = splitSchedule(level)[0];
  const track = !split
    ? 'open loop'
    : split.lanes === 1
      ? 'single wrap'
      : `${split.lanes}-lane ${split.wrap ? 'wrap' : 'split'}`;
  return `${track} • ${LEVEL_THEMES[level - 1]?.weather ?? 'clear'}`;
}
