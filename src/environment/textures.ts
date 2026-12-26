import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
  SRGBColorSpace,
} from 'three';

export type Surface =
  | 'asphalt'
  | 'ground'
  | 'grass'
  | 'gravel'
  | 'sci-fi'
  | 'water'
  | 'sand'
  | 'snow';

function random(x: number, y: number, seed: number): number {
  let value =
    Math.imul(x + seed * 71, 374761393) + Math.imul(y + seed * 137, 668265263);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967295;
}

export function surfaceTexture(surface: Surface): DataTexture {
  const size = 512;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const index = (y * size + x) * 4;
      const noise = random(
        x,
        y,
        surface === 'asphalt' ? 3 : surface === 'ground' ? 7 : 11,
      );
      const broad = Math.sin(x * 0.13 + Math.sin(y * 0.09)) * 0.5 + 0.5;
      let shade = 190 + noise * 48;
      if (surface === 'asphalt') {
        const wear =
          Math.exp(-(((x - size * 0.29) / 22) ** 2)) +
          Math.exp(-(((x - size * 0.71) / 22) ** 2));
        const crack =
          random(Math.floor(x / 64), Math.floor(y / 64), 61) > 0.7 &&
          Math.abs(Math.sin(x * 0.035 + y * 0.02 + Math.sin(y * 0.08) * 2)) <
            0.015;
        shade =
          145 +
          noise * 42 +
          broad * 5 +
          wear * 9 -
          (crack ? 25 : 0) +
          (noise > 0.92 ? 12 : noise < 0.08 ? -10 : 0);
      }
      if (surface === 'ground') shade = 140 + noise * 35 + broad * 15;
      if (surface === 'grass') {
        const clump = random(Math.floor(x / 18), Math.floor(y / 18), 17);
        const blade =
          random(Math.floor(x / 6), Math.floor(y / 6), 19) > 0.8 ? 9 : 0;
        shade = 125 + noise * 22 + broad * 12 + clump * 25 + blade;
      }
      if (surface === 'gravel') {
        const cellX = Math.floor(x / 12);
        const cellY = Math.floor(y / 12);
        const pebble = random(cellX, cellY, 23);
        const dx = (x % 12) - (3 + random(cellX, cellY, 31) * 6);
        const dy = (y % 12) - (3 + random(cellX, cellY, 47) * 6);
        const radius = 2 + pebble * 3;
        const edge = Math.hypot(dx, dy);
        shade =
          135 +
          noise * 45 +
          (edge < radius ? 35 : 0) -
          (Math.abs(edge - radius) < 0.8 ? 25 : 0);
      }
      if (surface === 'sci-fi')
        shade =
          145 +
          noise * 35 +
          (x % 64 === 0 || y % 64 === 0 ? 48 : 0) +
          (x % 64 > 3 && x % 64 < 7 && y % 32 < 18 ? 16 : 0);
      if (surface === 'water') {
        const wave = Math.sin(y * 0.18 + Math.sin(x * 0.05) * 2);
        shade = 170 + noise * 20 + wave * 30 + Math.max(0, wave) ** 8 * 22;
      }
      if (surface === 'sand')
        shade =
          185 +
          noise * 28 +
          Math.sin(y * 0.12 + x * 0.035 + Math.sin(x * 0.02) * 2) * 14 +
          Math.sin(y * 0.025 + x * 0.008) * 8;
      if (surface === 'snow') {
        const patch = random(Math.floor(x / 28), Math.floor(y / 28), 41);
        shade = 185 + noise * 18 + patch * 30 + broad * 12;
      }
      data[index] = shade;
      data[index + 1] = shade;
      data[index + 2] = shade;
      data[index + 3] = 255;
    }
  }
  const texture = new DataTexture(data, size, size, RGBAFormat);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 8;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export function dashMaskTexture(): DataTexture {
  const width = 8;
  const height = 64;
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const visible = y / height < 0.25 ? 255 : 0;
    for (let x = 0; x < width; x++) {
      const index = (y * width + x) * 4;
      data[index] = visible;
      data[index + 1] = visible;
      data[index + 2] = visible;
      data[index + 3] = 255;
    }
  }
  const texture = new DataTexture(data, width, height, RGBAFormat);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(1, 110 / 7);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export function shadowTexture(): DataTexture {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const distance = Math.hypot(
        (x - size / 2) / (size / 2),
        (y - size / 2) / (size / 2),
      );
      const alpha = Math.max(0, 1 - distance);
      const index = (y * size + x) * 4;
      data[index] = 8;
      data[index + 1] = 15;
      data[index + 2] = 24;
      data[index + 3] = Math.round(alpha * alpha * 160);
    }
  }
  const texture = new DataTexture(data, size, size, RGBAFormat);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export function glowTexture(): DataTexture {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const distance = Math.hypot(
        (x - size / 2) / (size / 2),
        (y - size / 2) / (size / 2),
      );
      const alpha = Math.max(0, 1 - distance) ** 2;
      const index = (y * size + x) * 4;
      data[index] = 255;
      data[index + 1] = 255;
      data[index + 2] = 255;
      data[index + 3] = Math.round(alpha * 255);
    }
  }
  const texture = new DataTexture(data, size, size, RGBAFormat);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export function headlightTexture(): DataTexture {
  const width = 64;
  const height = 128;
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const v = y / (height - 1);
    const spread = 0.12 + v * 0.8;
    for (let x = 0; x < width; x++) {
      const u = x / (width - 1);
      const edge = Math.max(0, 1 - (Math.abs(u - 0.5) * 2) / spread);
      const start = Math.min(1, v / 0.12);
      const alpha = edge * edge * start * (1 - v) ** 0.8;
      const index = (y * width + x) * 4;
      data[index] = 255;
      data[index + 1] = 255;
      data[index + 2] = 255;
      data[index + 3] = Math.round(alpha * 255);
    }
  }
  const texture = new DataTexture(data, width, height, RGBAFormat);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export function sunTexture(): DataTexture {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const radius = Math.hypot(
        (x - size / 2) / (size / 2),
        (y - size / 2) / (size / 2),
      );
      const alpha =
        radius <= 0.68 ? 1 : Math.max(0, 1 - (radius - 0.68) / 0.32);
      const index = (y * size + x) * 4;
      data[index] = 255;
      data[index + 1] = 255;
      data[index + 2] = 255;
      data[index + 3] = Math.round(alpha * 255);
    }
  }
  const texture = new DataTexture(data, size, size, RGBAFormat);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export function cloudTexture(): DataTexture {
  const width = 128;
  const height = 64;
  const data = new Uint8Array(width * height * 4);
  const blobs = [
    [0.25, 0.55, 0.18],
    [0.45, 0.42, 0.23],
    [0.65, 0.52, 0.2],
    [0.8, 0.6, 0.13],
  ] as const;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let alpha = 0;
      for (const [cx, cy, radius] of blobs) {
        const dx = (x / width - cx) / radius;
        const dy = (y / height - cy) / (radius * 0.65);
        alpha = Math.max(alpha, Math.exp(-(dx * dx + dy * dy) * 2));
      }

      const index = (y * width + x) * 4;
      data[index] = 255;
      data[index + 1] = 255;
      data[index + 2] = 255;
      data[index + 3] = Math.round(Math.max(0, alpha - 0.08) * 180);
    }
  }
  const texture = new DataTexture(data, width, height, RGBAFormat);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export function nebulaTexture(): DataTexture {
  const width = 512;
  const height = 256;
  const data = new Uint8Array(width * height * 4);
  const noise = (x: number, y: number) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const a = random(ix, iy, 29);
    const b = random(ix + 1, iy, 29);
    const c = random(ix, iy + 1, 29);
    const d = random(ix + 1, iy + 1, 29);
    return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const v = y / height;
      let cloud = 0;
      let amplitude = 0.55;
      let frequency = 3;
      for (let octave = 0; octave < 5; octave++) {
        cloud += noise(u * frequency, v * frequency * 2) * amplitude;
        frequency *= 2;
        amplitude *= 0.5;
      }
      const ribbon = Math.exp(
        -((v - (0.48 + Math.sin(u * 8) * 0.12)) ** 2) * 35,
      );
      const dark = Math.exp(
        -((v - (0.62 + Math.sin(u * 6 + 1) * 0.13)) ** 2) * 90,
      );
      const bright = Math.max(0, cloud - 0.28) * ribbon * 2.2;
      const violet = Math.max(0, Math.sin(u * 7 + v * 4));
      const star = random(x, y, 73) > 0.9988 ? 1 : 0;
      const i = (y * width + x) * 4;
      data[i] = Math.min(
        255,
        8 + bright * 115 + violet * bright * 95 + star * 180 - dark * 8,
      );
      data[i + 1] = Math.min(255, 11 + bright * 100 + star * 210 - dark * 8);
      data[i + 2] = Math.min(255, 28 + bright * 190 + star * 230 - dark * 16);
      data[i + 3] = 255;
    }
  }
  const texture = new DataTexture(data, width, height, RGBAFormat);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
