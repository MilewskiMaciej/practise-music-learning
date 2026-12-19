import * as Tone from 'tone';

class PianoSoundEngine {
  constructor() {
    this.isReady = false;
    this.initPromise = null;
    this.synth = null;
    this.gainNode = null;
    this.analyser = null;
    this.currentVolume = 0.8;
  }

  _volumeToGain(normalizedValue) {
    const clamped = Math.max(0, Math.min(1, Number(normalizedValue) || 0));
    if (clamped <= 0.005) return 0;
    return clamped * clamped;
  }

  async init() {
    if (this.isReady) {
      if (Tone.context.state !== 'running') {
        await Tone.start();
      }
      return;
    }

    if (this.initPromise) {
      await this.initPromise;
      return;
    }

    this.initPromise = (async () => {
      if (Tone.context.state !== 'running') {
        await Tone.start();
      }

      // Live analyser connected to destination (post-gain so volume affects both sound and oscilloscope)
      this.analyser = new Tone.Analyser('waveform', 512).toDestination();

      // Master gain (0.0 = complete silence, 1.0 = full volume)
      const initialGain = this._volumeToGain(this.currentVolume);
      this.gainNode = new Tone.Gain(initialGain).connect(this.analyser);

      // Warm, realistic acoustic piano synthesis
      this.synth = new Tone.PolySynth(Tone.Synth, {
        oscillator: {
          type: 'triangle8',
        },
        envelope: {
          attack: 0.005,
          decay: 1.6,
          sustain: 0.2,
          release: 0.8,
        },
      });

      // Gentle acoustic lowpass filter
      const acousticFilter = new Tone.Filter({
        frequency: 4500,
        type: 'lowpass',
        rolloff: -12,
      });

      // Chain: synth -> filter -> gainNode -> analyser -> speakers
      this.synth.chain(acousticFilter, this.gainNode);
      this.isReady = true;
    })();

    try {
      await this.initPromise;
    } finally {
      this.initPromise = null;
    }
  }

  async playNote(note, velocity = 0.85) {
    try {
      if (!this.isReady || Tone.context.state !== 'running') {
        await this.init();
      }
      if (!this.synth) return;
      this.synth.triggerAttack(note, Tone.now(), velocity);
    } catch (err) {
      console.warn('Error playing note:', err);
    }
  }

  releaseNote(note) {
    if (!this.synth) return;
    try {
      this.synth.triggerRelease(note, Tone.now());
    } catch (err) {
      console.warn('Error releasing note:', err);
    }
  }

  setVolume(normalizedValue) {
    this.currentVolume = Math.max(0, Math.min(1, Number(normalizedValue) || 0));
    if (!this.gainNode) return;
    const targetGain = this._volumeToGain(this.currentVolume);
    this.gainNode.gain.rampTo(targetGain, 0.03);
  }

  getWaveform() {
    if (!this.analyser || this._volumeToGain(this.currentVolume) === 0) {
      return new Float32Array(512);
    }
    try {
      return this.analyser.getValue();
    } catch {
      return new Float32Array(512);
    }
  }

  getWaveformData() {
    return this.getWaveform();
  }
}

export const soundEngine = new PianoSoundEngine();
