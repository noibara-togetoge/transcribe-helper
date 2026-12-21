import React, { useEffect, useRef, useState } from 'react';
import { ZoomIn, ZoomOut, Upload } from 'lucide-react';
import type { WaveformPeaks } from '../types/audio';
import type { WaveformThemeColors } from '../themes';

interface WaveformViewProps {
  peaks: WaveformPeaks | null;
  duration: number;
  isLoading: boolean;
  getCurrentTime: () => number;
  loopA: number | null;
  loopB: number | null;
  colors: WaveformThemeColors;
  onSeek: (seconds: number) => void;
  onLoopChange: (a: number | null, b: number | null) => void;
  onOpenFile: () => void;
}

const ZOOM_LEVELS = [1, 2, 4, 8] as const;
const BASE_PIXELS_PER_SEC = 28;
const BAR_STEP = 5;
const BAR_WIDTH = 2.2;
const HANDLE_HIT_RADIUS = 24;

type DragMode = 'none' | 'scrub' | 'loopA' | 'loopB';

export const WaveformView: React.FC<WaveformViewProps> = ({
  peaks,
  duration,
  isLoading,
  getCurrentTime,
  loopA,
  loopB,
  colors,
  onSeek,
  onLoopChange,
  onOpenFile,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [zoomIndex, setZoomIndex] = useState(0);
  const zoom = ZOOM_LEVELS[zoomIndex];

  const propsRef = useRef({
    peaks,
    duration,
    getCurrentTime,
    loopA,
    loopB,
    zoom,
    colors,
    onSeek,
    onLoopChange,
  });
  propsRef.current = {
    peaks,
    duration,
    getCurrentTime,
    loopA,
    loopB,
    zoom,
    colors,
    onSeek,
    onLoopChange,
  };

  const dragRef = useRef<{
    mode: DragMode;
    pointerId: number | null;
    startX: number;
    startTime: number;
    previewTime: number | null;
    activePointers: Map<number, number>;
    pinchStartDist: number;
    pinchStartZoomIdx: number;
  }>({
    mode: 'none',
    pointerId: null,
    startX: 0,
    startTime: 0,
    previewTime: null,
    activePointers: new Map(),
    pinchStartDist: 0,
    pinchStartZoomIdx: 0,
  });

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    let width = container.clientWidth;
    let height = container.clientHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = container.clientWidth;
      height = container.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let rafId = 0;

    const draw = () => {
      rafId = requestAnimationFrame(draw);

      const {
        peaks: curPeaks,
        duration: curDuration,
        getCurrentTime: getTime,
        loopA: curA,
        loopB: curB,
        zoom: curZoom,
        colors: c,
      } = propsRef.current;

      ctx.save();
      ctx.scale(dpr, dpr);

      // Theme-aware background
      ctx.fillStyle = c.bg;
      ctx.fillRect(0, 0, width, height);

      if (!curPeaks || curDuration <= 0) {
        ctx.restore();
        return;
      }

      const playTime =
        dragRef.current.mode === 'scrub' && dragRef.current.previewTime !== null
          ? dragRef.current.previewTime
          : getTime();

      const pxPerSec = BASE_PIXELS_PER_SEC * curZoom;
      const centerX = width * 0.5;
      const centerY = height * 0.5;
      const maxBarHeight = Math.max(40, height * 0.68);

      const hasLoop = curA !== null && curB !== null && curB > curA;

      const useHigh = pxPerSec > 45;
      const data = useHigh ? curPeaks.high : curPeaks.low;
      const bucketsPerSec = useHigh ? curPeaks.highBucketsPerSec : curPeaks.lowBucketsPerSec;

      const visibleStartSec = playTime - centerX / pxPerSec;
      const visibleEndSec = playTime + centerX / pxPerSec;

      const secPerBar = BAR_STEP / pxPerSec;
      const firstBarIdx = Math.max(0, Math.floor(visibleStartSec / secPerBar));
      const lastBarIdx = Math.min(
        Math.ceil(curDuration / secPerBar),
        Math.ceil(visibleEndSec / secPerBar)
      );

      for (let barIdx = firstBarIdx; barIdx <= lastBarIdx; barIdx++) {
        const t = barIdx * secPerBar;
        if (t > curDuration) break;

        const x = centerX + (t - playTime) * pxPerSec;
        if (x < -BAR_WIDTH || x > width + BAR_WIDTH) continue;

        const bStart = Math.floor(t * bucketsPerSec);
        const bEnd = Math.max(bStart + 1, Math.ceil((t + secPerBar) * bucketsPerSec));
        let amp = 0;
        const clampedEnd = Math.min(data.length, bEnd);
        for (let b = Math.max(0, bStart); b < clampedEnd; b++) {
          if (data[b] > amp) amp = data[b];
        }

        const barH = Math.max(3, amp * maxBarHeight);
        const y = centerY - barH * 0.5;

        const isPlayed = t <= playTime;
        const inLoop = !hasLoop || (t >= curA! && t <= curB!);

        if (hasLoop) {
          if (inLoop) {
            ctx.fillStyle = isPlayed ? c.loopPlayed : c.loopUnplayed;
          } else {
            ctx.fillStyle = isPlayed ? c.outLoopPlayed : c.outLoopUnplayed;
          }
        } else {
          ctx.fillStyle = isPlayed ? c.played : c.unplayed;
        }

        ctx.fillRect(x - BAR_WIDTH * 0.5, y, BAR_WIDTH, barH);
      }

      // Center playhead indicator
      ctx.fillStyle = c.playhead;
      ctx.fillRect(centerX - 0.75, height * 0.08, 1.5, height * 0.84);

      // A and B markers
      const drawMarker = (time: number, label: 'A' | 'B') => {
        const x = centerX + (time - playTime) * pxPerSec;
        if (x < -40 || x > width + 40) return;

        ctx.fillStyle = c.markerLine;
        ctx.fillRect(x - 1.5, height * 0.06, 3, height * 0.88);

        const badgeW = 24;
        const badgeH = 26;
        const bx = x - badgeW * 0.5;
        const by = centerY - badgeH * 0.5;

        ctx.fillStyle = c.markerBg;
        ctx.beginPath();
        ctx.roundRect(bx, by, badgeW, badgeH, 6);
        ctx.fill();

        ctx.fillStyle = c.markerText;
        ctx.font = '700 13px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x, centerY + 0.5);
      };

      if (curA !== null) drawMarker(curA, 'A');
      if (curB !== null) drawMarker(curB, 'B');

      ctx.restore();
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const getMarkerScreenX = (markerTime: number | null, playTime: number, width: number): number | null => {
    if (markerTime === null) return null;
    const pxPerSec = BASE_PIXELS_PER_SEC * propsRef.current.zoom;
    return width * 0.5 + (markerTime - playTime) * pxPerSec;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!peaks || duration <= 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    canvas.setPointerCapture(e.pointerId);
    const rect = canvas.getBoundingClientRect();
    const localX = e.clientX - rect.left;

    const drag = dragRef.current;
    drag.activePointers.set(e.pointerId, localX);

    if (drag.activePointers.size === 2) {
      const xs = Array.from(drag.activePointers.values());
      drag.pinchStartDist = Math.max(10, Math.abs(xs[1] - xs[0]));
      drag.pinchStartZoomIdx = zoomIndex;
      drag.mode = 'none';
      drag.pointerId = null;
      return;
    }

    const playTime = getCurrentTime();
    const ax = getMarkerScreenX(loopA, playTime, rect.width);
    const bx = getMarkerScreenX(loopB, playTime, rect.width);

    const distA = ax !== null ? Math.abs(localX - ax) : Infinity;
    const distB = bx !== null ? Math.abs(localX - bx) : Infinity;

    if (distA <= HANDLE_HIT_RADIUS && distA <= distB) {
      drag.mode = 'loopA';
      drag.pointerId = e.pointerId;
      drag.startX = localX;
      drag.startTime = loopA!;
      return;
    }

    if (distB <= HANDLE_HIT_RADIUS) {
      drag.mode = 'loopB';
      drag.pointerId = e.pointerId;
      drag.startX = localX;
      drag.startTime = loopB!;
      return;
    }

    drag.mode = 'scrub';
    drag.pointerId = e.pointerId;
    drag.startX = localX;
    drag.startTime = playTime;
    drag.previewTime = playTime;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !peaks || duration <= 0) return;
    const rect = canvas.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const drag = dragRef.current;

    if (drag.activePointers.has(e.pointerId)) {
      drag.activePointers.set(e.pointerId, localX);
    }

    if (drag.activePointers.size === 2) {
      const xs = Array.from(drag.activePointers.values());
      const dist = Math.abs(xs[1] - xs[0]);
      const ratio = dist / drag.pinchStartDist;
      let deltaIdx = 0;
      if (ratio > 1.45) deltaIdx = 1;
      else if (ratio > 2.2) deltaIdx = 2;
      else if (ratio < 0.7) deltaIdx = -1;
      else if (ratio < 0.45) deltaIdx = -2;
      const nextIdx = Math.max(
        0,
        Math.min(ZOOM_LEVELS.length - 1, drag.pinchStartZoomIdx + deltaIdx)
      );
      if (nextIdx !== zoomIndex) {
        setZoomIndex(nextIdx);
      }
      return;
    }

    if (drag.pointerId !== e.pointerId || drag.mode === 'none') return;

    const pxPerSec = BASE_PIXELS_PER_SEC * zoom;
    const dx = localX - drag.startX;

    if (drag.mode === 'scrub') {
      const nextTime = Math.max(0, Math.min(duration, drag.startTime - dx / pxPerSec));
      drag.previewTime = nextTime;
      onSeek(nextTime);
    } else if (drag.mode === 'loopA') {
      const nextA = Math.max(0, Math.min(duration, drag.startTime + dx / pxPerSec));
      const maxA = loopB !== null ? Math.max(0, loopB - 0.1) : duration;
      onLoopChange(Math.min(nextA, maxA), loopB);
    } else if (drag.mode === 'loopB') {
      const nextB = Math.max(0, Math.min(duration, drag.startTime + dx / pxPerSec));
      const minB = loopA !== null ? Math.min(duration, loopA + 0.1) : 0;
      onLoopChange(loopA, Math.max(nextB, minB));
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    drag.activePointers.delete(e.pointerId);
    if (drag.pointerId === e.pointerId) {
      if (drag.mode === 'scrub' && drag.previewTime !== null) {
        onSeek(drag.previewTime);
      }
      drag.mode = 'none';
      drag.pointerId = null;
      drag.previewTime = null;
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (!peaks || duration <= 0) return;
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      if (e.deltaY < 0) {
        setZoomIndex((i) => Math.min(ZOOM_LEVELS.length - 1, i + 1));
      } else {
        setZoomIndex((i) => Math.max(0, i - 1));
      }
    } else {
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      const pxPerSec = BASE_PIXELS_PER_SEC * zoom;
      const next = Math.max(0, Math.min(duration, getCurrentTime() + delta / (pxPerSec * 3)));
      onSeek(next);
    }
  };

  const cycleZoom = () => {
    setZoomIndex((i) => (i + 1) % ZOOM_LEVELS.length);
  };

  return (
    <div
      ref={containerRef}
      className="relative flex-1 min-h-[180px] w-full bg-[var(--bg-app)] select-none overflow-hidden"
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUpOrCancel}
        onPointerCancel={handlePointerUpOrCancel}
        onWheel={handleWheel}
        className="block w-full h-full touch-none cursor-grab active:cursor-grabbing"
      />

      {/* Zoom control */}
      {peaks && (
        <button
          type="button"
          onClick={cycleZoom}
          title={`波形ズーム (${zoom}x)`}
          className="absolute top-3 right-4 z-10 flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-overlay)] active:scale-95 transition"
        >
          {zoomIndex === ZOOM_LEVELS.length - 1 ? (
            <ZoomOut className="w-5 h-5" />
          ) : (
            <ZoomIn className="w-5 h-5" />
          )}
          {zoom > 1 && <span className="text-[var(--accent)] font-semibold">{zoom}x</span>}
        </button>
      )}

      {/* Loading overlay */}
      {isLoading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[var(--bg-app)]/85 backdrop-blur-[2px] z-20 gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-[var(--accent-soft)] border-t-[var(--accent)] animate-spin" />
          <p className="text-sm text-[var(--text-secondary)]">音声を解析中...</p>
        </div>
      )}

      {/* Empty state */}
      {!peaks && !isLoading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center z-10 px-6 text-center">
          <button
            type="button"
            onClick={onOpenFile}
            className="group flex flex-col items-center gap-3 px-7 py-6 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/80 hover:border-[var(--accent)] active:scale-[0.98] transition"
          >
            <div className="w-12 h-12 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center group-hover:scale-105 transition">
              <Upload className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-[var(--text-primary)]">
                音楽ファイルを選択（またはドロップ）
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                MP3 / WAV / M4A / FLAC / OGG 対応・完全ローカル処理
              </p>
            </div>
          </button>
        </div>
      )}
    </div>
  );
};
