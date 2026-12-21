import type { ThemeId } from '../themes';

export type QualityPreset = 'default' | 'cheaper';

export interface WaveformPeaks {
  /** High-resolution peaks (min/max interleaved or max amplitudes per bucket) */
  high: Float32Array;
  highBucketsPerSec: number;
  /** Low-resolution peaks for zoomed-out rendering */
  low: Float32Array;
  lowBucketsPerSec: number;
  duration: number;
}

export interface TrackItem {
  id: string;
  name: string;
  size: number;
  type: string;
  duration?: number;
  addedAt: number;
}

export interface TrackSettings {
  tempo: number; // 0.2 to 2.0 (1.0 = 100%)
  pitch: number; // -12 to +12 semitones
  loopA: number | null;
  loopB: number | null;
  position: number;
}

export interface AppPreferences {
  qualityPreset: QualityPreset;
  formantCompensation: boolean;
  pitchSnap: boolean;
  skipSeconds: number;
  theme: ThemeId;
}

export interface PlaybackState {
  isPlaying: boolean;
  isLoading: boolean;
  duration: number;
  tempo: number;
  pitch: number;
  loopA: number | null;
  loopB: number | null;
  repeatTrack: boolean;
  error: string | null;
}
