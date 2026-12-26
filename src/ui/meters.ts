import { CONFIG } from '../config/game.ts';

export function speedProgress(multiplier: number, boost = 0): number {
  const tier = Math.min(CONFIG.maxSpeedMultiplier, Math.max(1, multiplier));
  const extra = Math.min(1, Math.max(0, boost)) * CONFIG.speedStep;
  return (
    ((Math.min(CONFIG.maxSpeedMultiplier, tier + extra) - 1) /
      (CONFIG.maxSpeedMultiplier - 1)) *
    100
  );
}

export function fireProgress(
  multiplier: number,
  boosts?: readonly number[],
  locked = false,
): number {
  if (locked) return 100;
  if (boosts)
    return (
      (boosts
        .slice(-3)
        .reduce(
          (total, remaining) =>
            total + Math.min(CONFIG.fireBoostDuration, Math.max(0, remaining)),
          0,
        ) *
        100) /
      (CONFIG.fireBoostDuration * 3)
    );
  return (Math.log2(Math.min(8, Math.max(1, multiplier))) * 100) / 3;
}

export function turboProgress(remaining: number): number {
  return (
    (Math.min(CONFIG.turboDuration, Math.max(0, remaining)) * 100) /
    CONFIG.turboDuration
  );
}
