export type SteerAssist = 'off' | 'low' | 'medium' | 'high';

export const STEER_ASSIST_COOKIE = 'turboVerseLiteSteerAssist';
export const DEFAULT_STEER_ASSIST: SteerAssist = 'off';

export function readSteerAssist(value: string | undefined): SteerAssist {
  return value === 'low' || value === 'medium' || value === 'high'
    ? value
    : DEFAULT_STEER_ASSIST;
}

const settings = {
  off: { drift: 1, edge: 1, recovery: 0 },
  low: { drift: 0.95, edge: 0.9, recovery: 0.55 },
  medium: { drift: 0.9, edge: 0.9, recovery: 1.1 },
  high: { drift: 0.8, edge: 0.9, recovery: 2.2 },
} satisfies Record<
  SteerAssist,
  { drift: number; edge: number; recovery: number }
>;

export function steerAssistDrift(assist: SteerAssist): number {
  return settings[assist].drift;
}

export function steerAssistAmount(assist: SteerAssist): number {
  return 1 - settings[assist].drift;
}

export function steerAssistCorrection(
  assist: SteerAssist,
  x: number,
  boundary: number,
  direction: number,
  enabled = true,
): number {
  const { edge, recovery } = settings[assist];
  if (!enabled || recovery === 0 || boundary <= 0 || x === 0) return 0;
  const outward = Math.sign(x);
  if (direction === outward) return 0;
  const proximity = Math.min(1, Math.abs(x) / boundary);
  const strength = Math.max(0, (proximity - edge) / (1 - edge));
  return -outward * strength * recovery * (direction === 0 ? 1 : 0.4);
}
