import SignalsmithStretch, {
  type SignalsmithStretchNode,
  type StretchScheduleOptions,
} from 'signalsmith-stretch';
import type { QualityPreset } from '../types/audio';

export interface AudioEngineCallbacks {
  onEnded?: () => void;
  onPlayStateChange?: (isPlaying: boolean) => void;
}

/**
 * Noise-free Web Audio engine powered by Signalsmith Stretch (WASM + AudioWorklet).
 *
 * Key design points for mobile reliability & zero clicks:
 * - Audio DSP runs off the main thread in an AudioWorklet.
 * - Decoded Float32Array channel buffers are transferred zero-copy to the worklet,
 *   avoiding duplicate RAM usage on iOS Safari.
 * - GainNode micro-ramps (de-click) wrap play/pause/seek transitions.
 * - Sample-accurate AB loop executes natively inside the worklet.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private stretch: SignalsmithStretchNode | null = null;
  private gain: GainNode | null = null;

  private isPlaying = false;
  private duration = 0;
  private tempo = 1.0;
  private pitch = 0.0;
  private formantCompensation = false;
  private qualityPreset: QualityPreset = 'default';
  private loopA: number | null = null;
  private loopB: number | null = null;
  private repeatTrack = false;

  // High-precision client-side clock anchor synced with worklet
  private anchorInputTime = 0;
  private anchorContextTime = 0;
  private workletLatency = 0;
  private endCheckTimer: number | null = null;
  private callbacks: AudioEngineCallbacks;

  // Throttle parameter updates to ~60Hz during rapid slider drags
  private pendingParamRaf: number | null = null;

  constructor(callbacks: AudioEngineCallbacks = {}) {
    this.callbacks = callbacks;
  }

  private enableIOSPlaybackSession(): void {
    try {
      const nav = navigator as Navigator & {
        audioSession?: { type: string };
      };
      if (nav.audioSession && nav.audioSession.type !== 'playback') {
        nav.audioSession.type = 'playback';
      }
    } catch {
      // Ignore if AudioSession API is unsupported or read-only
    }
  }

  private async ensureContext(requireRunning = false): Promise<AudioContext> {
    this.enableIOSPlaybackSession();

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });
    }

    if (requireRunning && this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    if (!this.stretch) {
      this.stretch = await SignalsmithStretch(this.ctx, {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        outputChannelCount: [2],
      });

      this.gain = this.ctx.createGain();
      this.gain.gain.value = 0;

      this.stretch.connect(this.gain);
      this.gain.connect(this.ctx.destination);

      await this.applyQualityPreset(this.qualityPreset);
      this.workletLatency = await this.stretch.latency();

      // Receive periodic sync ticks from worklet
      await this.stretch.setUpdateInterval(0.05, (reportedTime: number) => {
        if (!this.ctx || !this.isPlaying) return;
        // reportedTime includes inputLatency; subtract half total latency to align with speaker output
        const aligned = Math.max(0, reportedTime - this.workletLatency * 0.5);
        const predicted = this.computeCurrentTime();
        // Gently re-sync if drifted more than 40ms (e.g. after AB loop wrap)
        if (Math.abs(aligned - predicted) > 0.04) {
          this.anchorInputTime = aligned;
          this.anchorContextTime = this.ctx.currentTime;
        }
      });
    }

    return this.ctx;
  }

  async applyQualityPreset(preset: QualityPreset): Promise<void> {
    this.qualityPreset = preset;
    if (!this.stretch) return;
    if (preset === 'cheaper') {
      await this.stretch.configure({
        blockMs: null,
        preset: 'cheaper',
        splitComputation: true,
      });
    } else {
      await this.stretch.configure({
        blockMs: null,
        preset: 'default',
        splitComputation: true,
      });
    }
    this.workletLatency = await this.stretch.latency();
  }

  /**
   * Decode an audio File/Blob and load it into the AudioWorklet.
   * Returns a cloned channel array for off-thread waveform peak computation
   * BEFORE transferring the main buffers zero-copy into the AudioWorklet.
   */
  async loadFile(
    file: Blob,
    initialSettings?: {
      tempo?: number;
      pitch?: number;
      loopA?: number | null;
      loopB?: number | null;
      position?: number;
    }
  ): Promise<{
    duration: number;
    sampleRate: number;
    monoForWaveform: Float32Array;
  }> {
    const ctx = await this.ensureContext();

    // Stop current playback cleanly before swapping track
    await this.pauseImmediate();
    if (this.stretch) {
      await this.stretch.dropBuffers();
    }

    const arrayBuffer = await file.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);

    const numChannels = Math.min(2, audioBuffer.numberOfChannels);
    const length = audioBuffer.length;
    const sampleRate = audioBuffer.sampleRate;
    const duration = audioBuffer.duration;

    // Build mono downmix for waveform worker (much smaller memory footprint)
    const monoForWaveform = new Float32Array(length);
    const ch0 = audioBuffer.getChannelData(0);
    if (numChannels === 1) {
      monoForWaveform.set(ch0);
    } else {
      const ch1 = audioBuffer.getChannelData(1);
      for (let i = 0; i < length; i++) {
        monoForWaveform[i] = (ch0[i] + ch1[i]) * 0.5;
      }
    }

    // Prepare owned Float32Arrays to transfer zero-copy to the AudioWorklet
    const channelBuffers: Float32Array[] = [];
    for (let c = 0; c < 2; c++) {
      const src = audioBuffer.getChannelData(Math.min(c, audioBuffer.numberOfChannels - 1));
      const copy = new Float32Array(length);
      copy.set(src);
      channelBuffers.push(copy);
    }

    // Transfer buffers to worklet (main thread immediately releases these ArrayBuffers)
    await this.stretch!.addBuffers(
      channelBuffers,
      channelBuffers.map((b) => b.buffer as ArrayBuffer)
    );

    this.duration = duration;
    this.tempo = initialSettings?.tempo ?? 1.0;
    this.pitch = initialSettings?.pitch ?? 0.0;
    this.loopA = initialSettings?.loopA ?? null;
    this.loopB = initialSettings?.loopB ?? null;

    const startPos = Math.max(0, Math.min(duration, initialSettings?.position ?? 0));
    this.anchorInputTime = startPos;
    this.anchorContextTime = ctx.currentTime;

    await this.stretch!.schedule({
      active: false,
      input: startPos,
      rate: this.tempo,
      semitones: this.pitch,
      formantCompensation: this.formantCompensation,
      ...this.getLoopScheduleFields(),
    });

    return { duration, sampleRate, monoForWaveform };
  }

  private getLoopScheduleFields(): Pick<StretchScheduleOptions, 'loopStart' | 'loopEnd'> {
    if (
      this.loopA !== null &&
      this.loopB !== null &&
      this.loopB - this.loopA >= 0.05
    ) {
      return { loopStart: this.loopA, loopEnd: this.loopB };
    }
    if (this.repeatTrack && this.duration > 0) {
      return { loopStart: 0, loopEnd: this.duration };
    }
    return { loopStart: 0, loopEnd: 0 };
  }

  private hasActiveABLoop(): boolean {
    return this.loopA !== null && this.loopB !== null && this.loopB - this.loopA >= 0.05;
  }

  private computeCurrentTime(): number {
    if (!this.ctx || !this.isPlaying) {
      return this.anchorInputTime;
    }
    const elapsed = Math.max(0, this.ctx.currentTime - this.anchorContextTime);
    let pos = this.anchorInputTime + elapsed * this.tempo;

    if (this.hasActiveABLoop()) {
      const a = this.loopA!;
      const b = this.loopB!;
      const len = b - a;
      if (pos >= b && len > 0) {
        pos = a + ((pos - a) % len);
      }
    } else if (this.repeatTrack && this.duration > 0) {
      if (pos >= this.duration) {
        pos = pos % this.duration;
      }
    } else if (pos > this.duration) {
      pos = this.duration;
    }

    return Math.max(0, Math.min(this.duration, pos));
  }

  /**
   * Returns smooth 60fps interpolated current playback time in seconds.
   */
  getCurrentTime(): number {
    return this.computeCurrentTime();
  }

  getDuration(): number {
    return this.duration;
  }

  getIsPlaying(): boolean {
    return this.isPlaying;
  }

  private startEndWatcher(): void {
    this.stopEndWatcher();
    this.endCheckTimer = window.setInterval(() => {
      if (!this.isPlaying || this.duration <= 0) return;
      if (this.hasActiveABLoop() || this.repeatTrack) return;

      const now = this.computeCurrentTime();
      if (now >= this.duration - 0.02) {
        this.anchorInputTime = this.duration;
        void this.pause().then(() => {
          this.callbacks.onEnded?.();
        });
      }
    }, 100);
  }

  private stopEndWatcher(): void {
    if (this.endCheckTimer !== null) {
      clearInterval(this.endCheckTimer);
      this.endCheckTimer = null;
    }
  }

  async play(): Promise<void> {
    if (this.duration <= 0) return;
    const ctx = await this.ensureContext(true);
    if (!this.stretch || !this.gain) return;

    // If at end of track, restart from 0 (or loopA if AB loop is active)
    let startPos = this.anchorInputTime;
    if (this.hasActiveABLoop()) {
      if (startPos < this.loopA! || startPos >= this.loopB!) {
        startPos = this.loopA!;
      }
    } else if (startPos >= this.duration - 0.05) {
      startPos = 0;
    }

    const now = ctx.currentTime;
    this.gain.gain.cancelScheduledValues(now);
    this.gain.gain.setValueAtTime(0, now);

    this.anchorInputTime = startPos;
    this.anchorContextTime = now;
    this.isPlaying = true;

    await this.stretch.schedule({
      active: true,
      input: startPos,
      rate: this.tempo,
      semitones: this.pitch,
      formantCompensation: this.formantCompensation,
      ...this.getLoopScheduleFields(),
    });

    // Smooth 12ms fade-in to prevent click
    const fadeStart = ctx.currentTime;
    this.gain.gain.setValueAtTime(0, fadeStart);
    this.gain.gain.linearRampToValueAtTime(1, fadeStart + 0.012);

    this.startEndWatcher();
    this.callbacks.onPlayStateChange?.(true);
  }

  async pause(): Promise<void> {
    if (!this.ctx || !this.stretch || !this.gain) {
      this.isPlaying = false;
      return;
    }
    this.stopEndWatcher();
    if (!this.isPlaying) return;

    const currentPos = this.computeCurrentTime();
    this.anchorInputTime = currentPos;
    this.anchorContextTime = this.ctx.currentTime;
    this.isPlaying = false;
    this.callbacks.onPlayStateChange?.(false);

    // Smooth 12ms fade-out before halting worklet processing
    const now = this.ctx.currentTime;
    this.gain.gain.cancelScheduledValues(now);
    this.gain.gain.setValueAtTime(this.gain.gain.value, now);
    this.gain.gain.linearRampToValueAtTime(0, now + 0.012);

    await new Promise<void>((r) => setTimeout(r, 15));
    // Re-check in case user immediately hit play during the 15ms fade
    if (!this.isPlaying && this.stretch) {
      await this.stretch.schedule({
        active: false,
        input: this.anchorInputTime,
      });
    }
  }

  private async pauseImmediate(): Promise<void> {
    this.stopEndWatcher();
    this.isPlaying = false;
    if (this.ctx && this.gain) {
      const now = this.ctx.currentTime;
      this.gain.gain.cancelScheduledValues(now);
      this.gain.gain.setValueAtTime(0, now);
    }
    if (this.stretch) {
      await this.stretch.schedule({ active: false });
    }
    this.callbacks.onPlayStateChange?.(false);
  }

  async togglePlay(): Promise<void> {
    if (this.isPlaying) {
      await this.pause();
    } else {
      await this.play();
    }
  }

  /**
   * Seek to a target time in seconds with de-click gain envelope if currently playing.
   */
  async seek(targetSeconds: number): Promise<void> {
    if (this.duration <= 0) return;
    const clamped = Math.max(0, Math.min(this.duration, targetSeconds));

    if (!this.ctx || !this.stretch || !this.gain) {
      this.anchorInputTime = clamped;
      return;
    }

    this.anchorInputTime = clamped;
    this.anchorContextTime = this.ctx.currentTime;

    if (this.isPlaying) {
      const now = this.ctx.currentTime;
      this.gain.gain.cancelScheduledValues(now);
      this.gain.gain.setValueAtTime(this.gain.gain.value, now);
      this.gain.gain.linearRampToValueAtTime(0, now + 0.006);

      await this.stretch.schedule({
        active: true,
        input: clamped,
        rate: this.tempo,
        semitones: this.pitch,
        formantCompensation: this.formantCompensation,
        ...this.getLoopScheduleFields(),
      });

      const resumeNow = this.ctx.currentTime;
      this.anchorContextTime = resumeNow;
      this.gain.gain.setValueAtTime(0, resumeNow);
      this.gain.gain.linearRampToValueAtTime(1, resumeNow + 0.008);
    } else {
      await this.stretch.schedule({
        active: false,
        input: clamped,
      });
    }
  }

  /**
   * Update tempo (rate) seamlessly in real time without stopping or clicking.
   */
  setTempo(tempo: number): void {
    const clamped = Math.max(0.2, Math.min(2.0, tempo));
    if (this.ctx && this.isPlaying) {
      // Re-anchor clock at current position BEFORE changing tempo so UI playhead doesn't jump
      this.anchorInputTime = this.computeCurrentTime();
      this.anchorContextTime = this.ctx.currentTime;
    }
    this.tempo = clamped;
    this.flushParams();
  }

  /**
   * Update pitch (semitones) seamlessly in real time without stopping or clicking.
   */
  setPitch(semitones: number): void {
    const clamped = Math.max(-12, Math.min(12, semitones));
    this.pitch = clamped;
    this.flushParams();
  }

  setFormantCompensation(enabled: boolean): void {
    this.formantCompensation = enabled;
    this.flushParams();
  }

  setRepeatTrack(enabled: boolean): void {
    this.repeatTrack = enabled;
    this.flushParams();
  }

  /**
   * Set or clear AB loop bounds.
   * When jumpToA is true and playback is active, immediately loops to A (matching video UX).
   */
  async setLoop(loopA: number | null, loopB: number | null, jumpToA = false): Promise<void> {
    this.loopA = loopA;
    this.loopB = loopB;

    if (!this.ctx || !this.stretch) return;

    if (jumpToA && this.hasActiveABLoop()) {
      await this.seek(this.loopA!);
      return;
    }

    if (this.isPlaying) {
      this.anchorInputTime = this.computeCurrentTime();
      this.anchorContextTime = this.ctx.currentTime;
    }

    await this.stretch.schedule({
      rate: this.tempo,
      semitones: this.pitch,
      formantCompensation: this.formantCompensation,
      ...this.getLoopScheduleFields(),
    });
  }

  private flushParams(): void {
    if (!this.stretch || !this.ctx) return;
    if (this.pendingParamRaf !== null) return;

    this.pendingParamRaf = requestAnimationFrame(() => {
      this.pendingParamRaf = null;
      if (!this.stretch || !this.ctx) return;
      void this.stretch.schedule({
        rate: this.tempo,
        semitones: this.pitch,
        formantCompensation: this.formantCompensation,
        ...this.getLoopScheduleFields(),
      });
    });
  }

  dispose(): void {
    this.stopEndWatcher();
    if (this.pendingParamRaf !== null) {
      cancelAnimationFrame(this.pendingParamRaf);
      this.pendingParamRaf = null;
    }
    if (this.stretch) {
      void this.stretch.dropBuffers();
      this.stretch.disconnect();
      this.stretch = null;
    }
    if (this.gain) {
      this.gain.disconnect();
      this.gain = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
