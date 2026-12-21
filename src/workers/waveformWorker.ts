/// <reference lib="webworker" />

interface WaveformRequest {
  pcm: Float32Array;
  sampleRate: number;
  duration: number;
}

function computePeaks(pcm: Float32Array, sampleRate: number, bucketsPerSec: number): Float32Array {
  const samplesPerBucket = Math.max(1, Math.floor(sampleRate / bucketsPerSec));
  const numBuckets = Math.ceil(pcm.length / samplesPerBucket);
  const peaks = new Float32Array(numBuckets);

  let globalMax = 0.001;

  for (let b = 0; b < numBuckets; b++) {
    const start = b * samplesPerBucket;
    const end = Math.min(pcm.length, start + samplesPerBucket);
    let maxAbs = 0;
    // Stride slightly on very wide buckets for ultra-fast mobile processing
    const stride = samplesPerBucket > 512 ? 2 : 1;
    for (let i = start; i < end; i += stride) {
      const v = Math.abs(pcm[i]);
      if (v > maxAbs) maxAbs = v;
    }
    peaks[b] = maxAbs;
    if (maxAbs > globalMax) globalMax = maxAbs;
  }

  // Soft-normalize so quiet tracks remain visually clear and readable
  const norm = globalMax > 0.01 ? 1 / globalMax : 1;
  for (let b = 0; b < numBuckets; b++) {
    // Mild power curve gives nicer musical dynamics like native audio apps
    peaks[b] = Math.pow(Math.min(1, peaks[b] * norm), 0.85);
  }

  return peaks;
}

self.onmessage = (event: MessageEvent<WaveformRequest>) => {
  const { pcm, sampleRate, duration } = event.data;

  const highBucketsPerSec = 200;
  const lowBucketsPerSec = 40;

  const high = computePeaks(pcm, sampleRate, highBucketsPerSec);
  const low = computePeaks(pcm, sampleRate, lowBucketsPerSec);

  self.postMessage(
    {
      high,
      highBucketsPerSec,
      low,
      lowBucketsPerSec,
      duration,
    },
    [high.buffer, low.buffer]
  );
};
