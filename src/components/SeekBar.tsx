import React, { useEffect, useRef, useState } from 'react';
import { formatTime } from '../utils/format';

interface SeekBarProps {
  duration: number;
  getCurrentTime: () => number;
  onSeek: (seconds: number) => void;
  disabled?: boolean;
}

export const SeekBar: React.FC<SeekBarProps> = ({
  duration,
  getCurrentTime,
  onSeek,
  disabled = false,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const timeTextRef = useRef<HTMLSpanElement>(null);

  const [isDragging, setIsDragging] = useState(false);
  const dragStateRef = useRef<{ active: boolean; previewTime: number }>({
    active: false,
    previewTime: 0,
  });

  const propsRef = useRef({ duration, getCurrentTime });
  propsRef.current = { duration, getCurrentTime };

  useEffect(() => {
    let rafId = 0;
    let lastFormatted = '';

    const tick = () => {
      rafId = requestAnimationFrame(tick);
      const { duration: dur, getCurrentTime: getTime } = propsRef.current;
      const t = dragStateRef.current.active ? dragStateRef.current.previewTime : getTime();
      const ratio = dur > 0 ? Math.max(0, Math.min(1, t / dur)) : 0;
      const pct = `${ratio * 100}%`;

      if (fillRef.current) {
        fillRef.current.style.width = pct;
      }
      if (thumbRef.current) {
        thumbRef.current.style.left = pct;
      }

      const formatted = formatTime(t);
      if (formatted !== lastFormatted && timeTextRef.current) {
        lastFormatted = formatted;
        timeTextRef.current.textContent = formatted;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const calcTimeFromClientX = (clientX: number): number => {
    const el = trackRef.current;
    if (!el || duration <= 0) return 0;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return ratio * duration;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || duration <= 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const t = calcTimeFromClientX(e.clientX);
    dragStateRef.current.active = true;
    dragStateRef.current.previewTime = t;
    setIsDragging(true);
    onSeek(t);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active || disabled) return;
    const t = calcTimeFromClientX(e.clientX);
    dragStateRef.current.previewTime = t;
    onSeek(t);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (dragStateRef.current.active) {
      onSeek(dragStateRef.current.previewTime);
    }
    dragStateRef.current.active = false;
    setIsDragging(false);
  };

  return (
    <div className="flex items-center gap-3 px-4 py-1 select-none">
      <span
        ref={timeTextRef}
        className="w-10 text-left text-xs tabular-nums text-[var(--text-secondary)]"
      >
        0:00
      </span>

      <div
        ref={trackRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`relative flex-1 h-8 flex items-center touch-none ${
          disabled || duration <= 0 ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'
        }`}
      >
        <div className="relative w-full h-[4px] rounded-full bg-[var(--slider-track)]">
          <div
            ref={fillRef}
            className="absolute left-0 top-0 h-full rounded-full bg-[var(--accent)]"
            style={{ width: '0%' }}
          />
        </div>

        <div
          ref={thumbRef}
          className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none flex items-center justify-center"
          style={{ left: '0%' }}
        >
          <div
            className={`w-10 h-10 rounded-full bg-[var(--thumb-halo)] transition-transform duration-100 ${
              isDragging ? 'scale-100 opacity-100' : 'scale-50 opacity-0'
            }`}
          />
          <div
            className={`absolute w-[18px] h-[18px] rounded-full bg-[var(--thumb)] shadow-md transition-transform duration-100 ${
              isDragging ? 'scale-110' : 'scale-100'
            }`}
          />
        </div>
      </div>

      <span className="w-10 text-right text-xs tabular-nums text-[var(--text-secondary)]">
        {formatTime(duration)}
      </span>
    </div>
  );
};
