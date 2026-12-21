declare module 'signalsmith-stretch' {
  export interface StretchScheduleOptions {
    output?: number;
    outputTime?: number;
    active?: boolean;
    input?: number;
    rate?: number;
    semitones?: number;
    tonalityHz?: number;
    formantSemitones?: number;
    formantCompensation?: boolean;
    formantBaseHz?: number;
    loopStart?: number;
    loopEnd?: number;
  }

  export interface StretchConfigureOptions {
    blockMs?: number | null;
    intervalMs?: number;
    splitComputation?: boolean;
    preset?: 'default' | 'cheaper';
  }

  export interface SignalsmithStretchNode extends AudioWorkletNode {
    inputTime: number;
    setUpdateInterval(seconds: number, callback?: (time: number) => void): Promise<void>;
    schedule(options: StretchScheduleOptions, adjustPrevious?: boolean): Promise<unknown>;
    start(
      when?: number | StretchScheduleOptions,
      offset?: number,
      duration?: number,
      rate?: number,
      semitones?: number
    ): Promise<unknown>;
    stop(when?: number): Promise<unknown>;
    addBuffers(sampleBuffers: Float32Array[], transfer?: ArrayBuffer[]): Promise<number>;
    dropBuffers(toSeconds?: number): Promise<{ start: number; end: number }>;
    latency(): Promise<number>;
    configure(options: StretchConfigureOptions): Promise<void>;
  }

  export default function SignalsmithStretch(
    audioContext: AudioContext,
    channelOptions?: AudioWorkletNodeOptions
  ): Promise<SignalsmithStretchNode>;
}
