import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { preloadRaceTrack, raceTrack, RaceMusic } from '../src/audio/tracks.ts';
import { soundLayers } from '../src/audio/arcade.ts';
import { HomeMusic } from '../src/audio/home.ts';

test('combat sounds have distinct layered attacks, bodies and tails', () => {
  for (const kind of [
    'player',
    'bullet',
    'missile',
    'mine',
    'collision',
    'destroyed',
  ] as const) {
    const layers = soundLayers(kind);
    assert.ok(layers.length >= 3);
    assert.ok(layers.some((layer) => layer.type === 'sweep'));
    assert.ok(layers.some((layer) => layer.type === 'noise'));
  }
  assert.ok(soundLayers('collision').length > soundLayers('bullet').length);
  assert.ok(
    soundLayers('missile').some(
      (layer) => layer.type === 'sweep' && layer.to > layer.from,
    ),
  );
  assert.ok(
    soundLayers('player').some(
      (layer) => layer.type === 'noise' && layer.frequency >= 5000,
    ),
  );
});

test('each level uses the named music stage and alternates supplied tracks', () => {
  for (let level = 1; level <= 20; level++) {
    const track = decodeURIComponent(raceTrack(level));
    assert.match(
      track,
      level <= 5
        ? /First Tracks/
        : level <= 10
          ? /Middle Tracks/
          : level <= 15
            ? /Nearing End Tracks/
            : /Final Tracks/,
    );
    assert.equal(track.endsWith('-2.mp3'), level % 2 === 0);
    const data = readFileSync(new URL(raceTrack(level)));
    assert.ok(data.length > 100000);
    let maximum = 0;
    const bitrates = [
      0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320,
    ];
    const rates = [44100, 48000, 32000];
    for (let index = 0; index < data.length - 4;) {
      if (data[index] === 255 && (data[index + 1]! & 0xe6) === 0xe2) {
        const bitrate = (data[index + 2]! >> 4) & 15;
        const sample = (data[index + 2]! >> 2) & 3;
        if (bitrate > 0 && bitrate < 15 && sample < 3) {
          maximum = Math.max(maximum, bitrates[bitrate]!);
          assert.equal(rates[sample], 32000);
          index +=
            Math.floor((144000 * bitrates[bitrate]!) / rates[sample]!) +
            ((data[index + 2]! >> 1) & 1);
          continue;
        }
      }
      index++;
    }
    assert.equal(maximum, 256);
  }
  assert.equal(
    new Set(Array.from({ length: 20 }, (_, index) => raceTrack(index + 1)))
      .size,
    8,
  );
});

test('race music preloads once and starts after decoding when the race is active', async (t) => {
  let requests = 0;
  let decodes = 0;
  let starts = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    requests++;
    return new Response(new Uint8Array([1, 2, 3]));
  });
  const source = {
    buffer: undefined as AudioBuffer | undefined,
    loop: false,
    connect: () => {},
    disconnect: () => {},
    start: () => {
      starts++;
    },
    stop: () => {},
  };
  const context = {
    currentTime: 0,
    createBufferSource: () => source,
    decodeAudioData: async (data: ArrayBuffer) => {
      decodes++;
      assert.equal(data.byteLength, 3);
      return { duration: 10 } as AudioBuffer;
    },
  } as unknown as AudioContext;
  preloadRaceTrack(1);
  const music = new RaceMusic(context, {} as AudioNode);
  music.setLevel(1);
  music.setPlaying(true);
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(requests, 1);
  assert.equal(decodes, 1);
  assert.equal(starts, 1);
  assert.equal(source.loop, true);
  music.dispose();
});

test('intro music recovers from a blocked autoplay on the first gesture', async () => {
  let attempts = 0;
  const audio = {
    volume: 0.45,
    currentTime: 0,
    preload: '' as const,
    paused: true,
    ended: false,
    muted: false,
    play: async () => {
      attempts++;
      if (attempts === 1)
        throw Object.assign(new Error('blocked'), { name: 'NotAllowedError' });
      audio.paused = false;
    },
    pause: () => {
      audio.paused = true;
    },
  };
  const music = new HomeMusic(audio);
  music.play();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(audio.muted, true);
  assert.equal(music.needsGesture, true);
  music.enable();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(audio.muted, false);
  assert.equal(audio.paused, false);
  assert.equal(music.needsGesture, false);
});
