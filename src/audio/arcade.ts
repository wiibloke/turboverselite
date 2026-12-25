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

  dispose(): void {
    if (this.context)
      void this.context
        .close()
        .catch((error: unknown) =>
          console.warn('Audio could not close:', error),
        );
  }
}
