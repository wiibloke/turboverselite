export type QualitySetting = 'auto' | 'low' | 'medium' | 'high';

export const QUALITY_COOKIE = 'turboVerseLiteQuality';

export function readQuality(value: string | undefined): QualitySetting {
  return value === 'low' || value === 'medium' || value === 'high'
    ? value
    : 'auto';
}

export function isLowPower(info: {
  fireTv: boolean;
  cores?: number | undefined;
  memory?: number | undefined;
}): boolean {
  return (
    info.fireTv ||
    (info.memory !== undefined && info.memory <= 2) ||
    (info.cores !== undefined && info.cores <= 2)
  );
}

// scale (0.5-1) is the automatic downscale applied after sustained slow frames.
export function renderQuality(
  width: number,
  deviceRatio: number,
  coarse: boolean,
  setting: QualitySetting = 'auto',
  lowPower = false,
  scale = 1,
) {
  const level: Exclude<QualitySetting, 'auto'> =
    setting !== 'auto'
      ? setting
      : lowPower
        ? 'low'
        : coarse || width <= 700
          ? 'medium'
          : 'high';
  if (level === 'low')
    return {
      pixelRatio: Math.max(0.5, Math.min(1, deviceRatio) * scale),
      shadowSize: 512,
      shadows: false,
      reflectionIntensity: 0.25,
    };
  const mobile = level === 'medium';
  return {
    pixelRatio: Math.max(
      0.5,
      Math.min(mobile ? 1.5 : 2, Math.max(mobile ? 1 : 1.25, deviceRatio)) *
        scale,
    ),
    shadowSize: mobile ? 1024 : 2048,
    shadows: true,
    reflectionIntensity: mobile ? 0.35 : 0.5,
  };
}
