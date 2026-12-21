import React, { useRef, useState } from 'react';

interface CenterSliderProps {
  /** Normalized value in [0..1], where 0.5 represents the neutral center */
  value: number;
  onChange: (value: number) => void;
  onReset?: () => void;
  ariaLabel: string;
  disabled?: boolean;
}

export const CenterSlider: React.FC<CenterSliderProps> = ({
  value,
  onChange,
  onReset,
  ariaLabel,
  disabled = false,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const lastTapRef = useRef(0);

  const clamped = Math.max(0, Math.min(1, value));
  const pct = clamped * 100;
  const fillLeft = Math.min(50, pct);
  const fillWidth = Math.abs(pct - 50);

  const updateFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = (clientX - rect.left) / rect.width;
    onChange(Math.max(0, Math.min(1, ratio)));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    const now = performance.now();
    if (now - lastTapRef.current < 280 && onReset) {
      lastTapRef.current = 0;
      onReset();
      return;
    }
    lastTapRef.current = now;

    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || disabled) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsDragging(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const step = e.shiftKey ? 0.05 : 0.01;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      onChange(Math.max(0, clamped - step));
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      onChange(Math.min(1, clamped + step));
    } else if (e.key === 'Home' && onReset) {
      e.preventDefault();
      onReset();
    }
  };

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onKeyDown={handleKeyDown}
      className={`relative h-9 flex items-center touch-none select-none outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)] rounded ${
        disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'
      }`}
    >
      {/* Background rail */}
      <div className="relative w-full h-[4px] rounded-full bg-[var(--slider-track)]">
        {/* Center notch mark */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[2px] h-[8px] rounded-full bg-[var(--slider-notch)]" />

        {/* Center-to-thumb active fill */}
        <div
          className="absolute top-0 h-full rounded-full bg-[var(--accent)]"
          style={{
            left: `${fillLeft}%`,
            width: `${fillWidth}%`,
          }}
        />
      </div>

      {/* Thumb with drag halo */}
      <div
        className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none flex items-center justify-center"
        style={{ left: `${pct}%` }}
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
  );
};
