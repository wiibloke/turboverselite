export function renderQuality(
  width: number,
  deviceRatio: number,
  coarse: boolean,
) {
  const mobile = coarse || width <= 700;
  return {
    pixelRatio: Math.min(mobile ? 1.5 : 2, Math.max(1, deviceRatio)),
    shadowSize: mobile ? 1024 : 2048,
    reflectionIntensity: mobile ? 0.35 : 0.5,
  };
}
