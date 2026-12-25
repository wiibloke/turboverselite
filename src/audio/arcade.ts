import type { GameEvent } from '../config/game.ts';

type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };

export class ArcadeAudio {
  private context: AudioContext | undefined;
  private engine: OscillatorNode | undefined;
  private engineGain: GainNode | undefined;

  unlock(): void {
    const Audio =
      window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
    if (!Audio) return;
    if (!this.context) {
      this.context = new Audio();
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
        .connect(this.context.destination);
      this.engine.start();
    }
    if (this.context.state === 'suspended') {
      void this.context.resume().catch((error: unknown) => {
        console.warn('Audio could not resume:', error);
      });
    }
  }

  update(speed: number, playing: boolean): void {
    if (!this.context || !this.engine || !this.engineGain) return;
    this.engine.frequency.setTargetAtTime(
      42 + speed * 1.4,
      this.context.currentTime,
      0.12,
    );
    this.engineGain.gain.setTargetAtTime(
      playing ? 0.045 : 0,
      this.context.currentTime,
      0.1,
    );
  }

  play(event: GameEvent): void {
    if (!this.context) return;
    const sounds: Record<GameEvent, [number, number, number, OscillatorType]> =
      {
        shoot: [760, 240, 0.08, 'square'],
        'enemy-shoot': [420, 160, 0.12, 'triangle'],
        enemy: [120, 35, 0.3, 'sawtooth'],
        pickup: [440, 1100, 0.24, 'sine'],
        collision: [140, 48, 0.22, 'triangle'],
        crash: [100, 20, 0.75, 'sawtooth'],
        landing: [220, 65, 0.28, 'triangle'],
        world: [320, 640, 0.3, 'sine'],
        over: [160, 28, 0.65, 'sawtooth'],
        complete: [520, 1250, 0.65, 'triangle'],
      };
    const [start, end, duration, type] = sounds[event];
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    const time = this.context.currentTime;
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(start, time);
    oscillator.frequency.exponentialRampToValueAtTime(end, time + duration);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(
      event === 'shoot' ? 0.045 : 0.12,
      time + 0.01,
    );
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    oscillator.connect(gain).connect(this.context.destination);
    oscillator.start(time);
    oscillator.stop(time + duration + 0.02);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
    if (event === 'crash') this.boom();
  }

  private boom(): void {
    if (!this.context) return;
    const buffer = this.context.createBuffer(
      1,
      this.context.sampleRate * 0.6,
      this.context.sampleRate,
    );
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++)
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const noise = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    noise.buffer = buffer;
    filter.type = 'lowpass';
    filter.frequency.value = 450;
    gain.gain.value = 0.3;
    noise.connect(filter).connect(gain).connect(this.context.destination);
    noise.start();
    noise.onended = () => {
      noise.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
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
