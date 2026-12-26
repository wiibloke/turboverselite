export type DeviceKind = 'desktop' | 'mobile' | 'fire-tv' | 'apple-tv';

export interface DeviceInfo {
  userAgent: string;
  platform?: string;
  maxTouchPoints?: number;
  coarse?: boolean;
  width?: number;
}

export function detectDevice(info: DeviceInfo): DeviceKind {
  const agent = `${info.userAgent} ${info.platform ?? ''}`;
  if (/fire\s?tv|aft[a-z0-9]+|amazonwebappplatform/i.test(agent))
    return 'fire-tv';
  if (/apple\s?tv|tvos|\batv\b/i.test(agent)) return 'apple-tv';
  if (
    /android.*mobile|iphone|ipod|ipad|windows phone|mobile safari/i.test(
      agent,
    ) ||
    (info.platform === 'MacIntel' && (info.maxTouchPoints ?? 0) > 1) ||
    info.coarse ||
    ((info.width ?? Infinity) <= 700 && (info.maxTouchPoints ?? 0) > 0)
  )
    return 'mobile';
  return 'desktop';
}

export function preferredControlMode(
  device: DeviceKind,
): 'keyboard' | 'touch' | 'remote' {
  return device === 'mobile'
    ? 'touch'
    : device === 'desktop'
      ? 'keyboard'
      : 'remote';
}
