export interface AudioVolumes {
  music: number;
  effects: number;
}

export const AUDIO_COOKIE = 'turboVerseLiteAudio';
export const DEFAULT_AUDIO_VOLUMES: AudioVolumes = { music: 45, effects: 70 };

export function volumeLevel(value: number): number {
  return Number.isFinite(value)
    ? Math.round(Math.min(100, Math.max(0, value)))
    : 0;
}

export function readAudioVolumes(value: string | undefined): AudioVolumes {
  const parts = value?.split(',');
  if (
    !parts ||
    parts.length !== 2 ||
    parts.some((part) => !/^\d{1,3}$/.test(part))
  )
    return { ...DEFAULT_AUDIO_VOLUMES };
  const music = Number(parts[0]);
  const effects = Number(parts[1]);
  if (music > 100 || effects > 100) return { ...DEFAULT_AUDIO_VOLUMES };
  return { music, effects };
}

export function serializeAudioVolumes(volumes: AudioVolumes): string {
  return `${volumeLevel(volumes.music)},${volumeLevel(volumes.effects)}`;
}
