import type { EnemyAmmoKind } from '../config/game.ts';
import {
  DEFAULT_AUDIO_VOLUMES,
  volumeLevel,
  type AudioVolumes,
} from './settings.ts';

type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };
type Bus = 'music' | 'effects';
type MusicChannel = 'lead' | 'bass' | 'arp' | 'drums';
type Output = Bus | MusicChannel;

const MELODY = [
  76, 0, 79, 81, 76, 0, 79, 84, 83, 0, 81, 79, 76, 0, 74, 72, 76, 0, 79, 81, 84,
  0, 86, 84, 83, 0, 81, 79, 76, 0, 79, 84,
];
const BASS = [48, 53, 55, 50];
const ARP = [0, 7, 12, 15, 12, 7, 3, 7];
export const MUSIC_CHANNELS = ['lead', 'bass', 'arp', 'drums'] as const;

export function musicNote(step: number): number | undefined {
  return (
    MELODY[((step % MELODY.length) + MELODY.length) % MELODY.length] ||
    undefined
  );
}

export function musicChannels(step: number): {
  lead?: number | undefined;
  bass?: number | undefined;
  arp?: number | undefined;
  drums: ('kick' | 'snare' | 'hat')[];
} {
  const beat = ((step % 16) + 16) % 16;
  const bar = Math.floor(step / 16);
  const root = BASS[((bar % BASS.length) + BASS.length) % BASS.length] ?? 48;
  const lead = step % 2 === 0 ? musicNote(Math.floor(step / 2)) : undefined;
  const bass = [0, 6, 10, 14].includes(beat) ? root : undefined;
  const arp =
    beat === 7 || beat === 15
      ? undefined
      : root + 24 + (ARP[step % ARP.length] ?? 0);
  const drums: ('kick' | 'snare' | 'hat')[] = [];
  if (beat === 0 || beat === 8) drums.push('kick');
  if (beat === 4 || beat === 12) drums.push('snare');
  if (step % 2 === 0) drums.push('hat');
  return { lead, bass, arp, drums };
}

export function jingleNotes(
  campaign: boolean,
): { note: number; at: number; length: number }[] {
  const notes = campaign ? [60, 64, 67, 72, 74, 76, 79, 84] : [60, 64, 67, 72];
  const spacing = campaign ? 0.18 : 0.22;
  return notes.map((note, index) => ({
    note,
    at: index * spacing,
    length: index === notes.length - 1 ? (campaign ? 0.65 : 0.32) : 0.2,
  }));
}

export class ArcadeAudio {
  private context: AudioContext | undefined;
  private engine: OscillatorNode | undefined;
  private engineGain: GainNode | undefined;
  private musicGain: GainNode | undefined;
  private effectsGain: GainNode | undefined;
  private readonly channels: Partial<Record<MusicChannel, GainNode>> = {};
  private noise: AudioBuffer | undefined;
  private volumes: AudioVolumes = { ...DEFAULT_AUDIO_VOLUMES };
  private nextMusicTime = 0;
  private musicStep = 0;

  setVolumes(volumes: AudioVolumes): void {
    this.volumes = {
      music: volumeLevel(volumes.music),
      effects: volumeLevel(volumes.effects),
    };
    if (!this.context) return;
    this.musicGain?.gain.setTargetAtTime(
      this.volumes.music / 100,
      this.context.currentTime,
      0.04,
    );
    this.effectsGain?.gain.setTargetAtTime(
      this.volumes.effects / 100,
      this.context.currentTime,
      0.04,
    );
  }

  unlock(): void {
    const Audio =
      window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
    if (!Audio) return;
    if (!this.context) {
      this.context = new Audio();
      this.musicGain = this.context.createGain();
      this.effectsGain = this.context.createGain();
      this.musicGain.gain.value = this.volumes.music / 100;
      this.effectsGain.gain.value = this.volumes.effects / 100;
      this.musicGain.connect(this.context.destination);
      this.effectsGain.connect(this.context.destination);
      for (const channel of MUSIC_CHANNELS) {
        const gain = this.context.createGain();
        const filter = this.context.createBiquadFilter();
        const pan = this.context.createStereoPanner?.();
        gain.gain.value =
          channel === 'lead'
            ? 0.8
            : channel === 'bass'
              ? 0.85
              : channel === 'arp'
                ? 0.55
                : 0.8;
        filter.type = 'lowpass';
        filter.frequency.value =
          channel === 'lead'
            ? 2600
            : channel === 'bass'
              ? 520
              : channel === 'arp'
                ? 4200
                : 9000;
        filter.Q.value = 0.7;
        gain.connect(filter);
        if (pan) {
          pan.pan.value =
            channel === 'lead' ? -0.12 : channel === 'arp' ? 0.18 : 0;
          filter.connect(pan).connect(this.musicGain);
        } else filter.connect(this.musicGain);
        this.channels[channel] = gain;
      }
      this.engine = this.context.createOscillator();
      this.engine.type = 'sawtooth';
      this.engine.frequency.value = 55;
      const filter = this.context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 260;
      this.engineGain = this.context.createGain();
      this.engineGain.gain.value = 0;
      this.engine
        .connect(filter)
        .connect(this.engineGain)
        .connect(this.effectsGain);
      this.engine.start();
      this.noise = this.context.createBuffer(
        1,
        this.context.sampleRate,
        this.context.sampleRate,
      );
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.context.state === 'suspended') {
      void this.context.resume().catch((error: unknown) => {
        console.warn('Audio could not resume:', error);
      });
    }
  }

  update(speed: number, playing: boolean): void {
    if (!this.context || !this.engine || !this.engineGain) return;
    const now = this.context.currentTime;
    this.engine.frequency.setTargetAtTime(42 + speed * 1.4, now, 0.12);
    this.engineGain.gain.setTargetAtTime(playing ? 0.045 : 0, now, 0.1);
    if (!playing) {
      this.nextMusicTime = 0;
      return;
    }
    if (this.nextMusicTime < now) this.nextMusicTime = now + 0.04;
    while (this.nextMusicTime < now + 0.18) {
      const step = this.musicStep++;
      const channels = musicChannels(step);
      if (channels.lead !== undefined)
        this.tone(
          channels.lead,
          this.nextMusicTime,
          0.18,
          'sawtooth',
          0.065,
          'lead',
        );
      if (channels.bass !== undefined)
        this.tone(
          channels.bass,
          this.nextMusicTime,
          0.24,
          'sawtooth',
          0.12,
          'bass',
        );
      if (channels.arp !== undefined)
        this.tone(
          channels.arp,
          this.nextMusicTime,
          0.09,
          'square',
          0.035,
          'arp',
        );
      for (const drum of channels.drums) {
        if (drum === 'kick') this.kick(this.nextMusicTime);
        if (drum === 'snare') this.snare(this.nextMusicTime);
        if (drum === 'hat')
          this.hat(this.nextMusicTime, step % 4 === 0 ? 0.022 : 0.012);
      }
      this.nextMusicTime += 60 / 144 / 4;
    }
  }

  playerFire(): void {
    this.sweep(920, 240, 0.11, 'sawtooth', 0.08, 'effects');
  }

  enemyFire(kind: EnemyAmmoKind): void {
    if (kind === 'missile')
      this.sweep(180, 420, 0.28, 'sawtooth', 0.045, 'effects');
    else if (kind === 'mine')
      this.sweep(125, 45, 0.2, 'triangle', 0.11, 'effects');
    else this.sweep(520, 160, 0.12, 'square', 0.055, 'effects');
  }

  pickup(): void {
    const now = this.context?.currentTime;
    if (now === undefined) return;
    this.tone(72, now, 0.1, 'triangle', 0.08, 'effects');
    this.tone(79, now + 0.07, 0.14, 'triangle', 0.07, 'effects');
  }

  collision(): void {
    this.noiseBurst(0.18, 0.08, 700, 'effects');
  }

  jingle(campaign: boolean, delay = 0): void {
    const now = this.context?.currentTime;
    if (now === undefined) return;
    for (const note of jingleNotes(campaign)) {
      this.tone(
        note.note,
        now + delay + note.at,
        note.length,
        'triangle',
        campaign ? 0.13 : 0.1,
        'music',
      );
      if (campaign && note.note >= 72)
        this.tone(
          note.note + 12,
          now + delay + note.at,
          note.length * 0.7,
          'sine',
          0.045,
          'music',
        );
    }
    if (campaign)
      for (const at of [0.15, 0.55, 0.95, 1.35, 1.75])
        this.noiseBurst(0.3, 0.07, 1600, 'effects', now + delay + at);
  }

  preview(bus: Bus): void {
    const now = this.context?.currentTime;
    if (now === undefined) return;
    this.tone(72, now, 0.12, 'triangle', 0.1, bus);
    this.tone(79, now + 0.1, 0.18, 'triangle', 0.08, bus);
  }

  private tone(
    note: number,
    at: number,
    length: number,
    type: OscillatorType,
    volume: number,
    bus: Output,
  ): void {
    const context = this.context;
    const gain = this.bus(bus);
    if (!context || !gain) return;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = 440 * 2 ** ((note - 69) / 12);
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(volume, at + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.001, at + length);
    oscillator.connect(envelope).connect(gain);
    oscillator.start(at);
    oscillator.stop(at + length + 0.02);
  }

  private sweep(
    from: number,
    to: number,
    length: number,
    type: OscillatorType,
    volume: number,
    bus: Output,
  ): void {
    const context = this.context;
    const gain = this.bus(bus);
    if (!context || !gain) return;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, now);
    oscillator.frequency.exponentialRampToValueAtTime(to, now + length);
    envelope.gain.setValueAtTime(volume, now);
    envelope.gain.exponentialRampToValueAtTime(0.001, now + length);
    oscillator.connect(envelope).connect(gain);
    oscillator.start(now);
    oscillator.stop(now + length + 0.02);
  }

  private kick(at: number): void {
    const context = this.context;
    const gain = this.bus('drums');
    if (!context || !gain) return;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.frequency.setValueAtTime(125, at);
    oscillator.frequency.exponentialRampToValueAtTime(42, at + 0.14);
    envelope.gain.setValueAtTime(0.13, at);
    envelope.gain.exponentialRampToValueAtTime(0.001, at + 0.18);
    oscillator.connect(envelope).connect(gain);
    oscillator.start(at);
    oscillator.stop(at + 0.2);
  }

  private snare(at: number): void {
    this.noiseBurst(0.13, 0.07, 1400, 'drums', at);
  }

  private hat(at: number, volume: number): void {
    this.noiseBurst(0.045, volume, 6500, 'drums', at);
  }

  private noiseBurst(
    length: number,
    volume: number,
    frequency: number,
    bus: Output,
    at?: number,
  ): void {
    const context = this.context;
    const gain = this.bus(bus);
    if (!context || !gain || !this.noise) return;
    const start = at ?? context.currentTime;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const envelope = context.createGain();
    source.buffer = this.noise;
    filter.type = 'highpass';
    filter.frequency.value = frequency;
    envelope.gain.setValueAtTime(volume, start);
    envelope.gain.exponentialRampToValueAtTime(0.001, start + length);
    source.connect(filter).connect(envelope).connect(gain);
    source.start(start);
    source.stop(start + length);
  }

  private bus(bus: Output): GainNode | undefined {
    return bus === 'music'
      ? this.musicGain
      : bus === 'effects'
        ? this.effectsGain
        : this.channels[bus];
  }

  dispose(): void {
    if (this.context)
      void this.context
        .close()
        .catch((error: unknown) =>
          console.warn('Audio could not close:', error),
        );
  }
}
