/**
 * Format seconds as m:ss (e.g. 1:04, 0:00)
 */
export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const totalSec = Math.floor(seconds);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Format seconds with tenths for precise loop editing (e.g. 1:04.2)
 */
export function formatPreciseTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00.0';
  const mins = Math.floor(seconds / 60);
  const rem = seconds - mins * 60;
  const whole = Math.floor(rem);
  const tenths = Math.floor((rem - whole) * 10);
  return `${mins}:${whole.toString().padStart(2, '0')}.${tenths}`;
}

/**
 * Format pitch in semitones with sign and 2 decimals (e.g. +0.00, -2.50, +1.00)
 */
export function formatPitch(semitones: number): string {
  const rounded = Math.round(semitones * 100) / 100;
  if (Math.abs(rounded) < 0.005) return '+0.00';
  const sign = rounded >= 0 ? '+' : '';
  return `${sign}${rounded.toFixed(2)}`;
}

/**
 * Non-linear tempo mapping so 100% sits cleanly at 0.5 (center) of slider [0..1]:
 *   [0.0 .. 0.5] -> [0.20 .. 1.00] (20% .. 100%)
 *   [0.5 .. 1.0] -> [1.00 .. 2.00] (100% .. 200%)
 */
export const MIN_TEMPO = 0.2;
export const MAX_TEMPO = 2.0;

export function tempoToSlider(tempo: number): number {
  const clamped = Math.max(MIN_TEMPO, Math.min(MAX_TEMPO, tempo));
  if (clamped <= 1.0) {
    return ((clamped - MIN_TEMPO) / (1.0 - MIN_TEMPO)) * 0.5;
  }
  return 0.5 + ((clamped - 1.0) / (MAX_TEMPO - 1.0)) * 0.5;
}

export function sliderToTempo(sliderVal: number): number {
  const clamped = Math.max(0, Math.min(1, sliderVal));
  let tempo: number;
  if (clamped <= 0.5) {
    tempo = MIN_TEMPO + (clamped / 0.5) * (1.0 - MIN_TEMPO);
  } else {
    tempo = 1.0 + ((clamped - 0.5) / 0.5) * (MAX_TEMPO - 1.0);
  }
  // Round to 1% increments (0.01) for crisp display like "53%", "41%", "100%"
  return Math.round(tempo * 100) / 100;
}

/**
 * Pitch slider mapping [-12..+12] <-> [0..1]
 */
export const MIN_PITCH = -12;
export const MAX_PITCH = 12;

export function pitchToSlider(semitones: number): number {
  const clamped = Math.max(MIN_PITCH, Math.min(MAX_PITCH, semitones));
  return (clamped - MIN_PITCH) / (MAX_PITCH - MIN_PITCH);
}

export function sliderToPitch(sliderVal: number, snapSemitones: boolean): number {
  const clamped = Math.max(0, Math.min(1, sliderVal));
  const raw = MIN_PITCH + clamped * (MAX_PITCH - MIN_PITCH);
  if (snapSemitones) {
    return Math.round(raw);
  }
  // Fine mode with gentle magnetic snap within ±0.08 of integer semitones
  const nearestInt = Math.round(raw);
  if (Math.abs(raw - nearestInt) < 0.08) {
    return nearestInt;
  }
  return Math.round(raw * 20) / 20; // 0.05 semitone steps (5 cents)
}

/**
 * Strip file extension for clean display title
 */
export function stripExtension(filename: string): string {
  return filename.replace(/\.[^/.]+$/, '');
}
