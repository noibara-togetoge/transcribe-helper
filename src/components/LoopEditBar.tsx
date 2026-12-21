import React from 'react';
import { Minus, Plus, CornerDownLeft } from 'lucide-react';
import { formatPreciseTime } from '../utils/format';

interface LoopEditBarProps {
  loopA: number | null;
  loopB: number | null;
  duration: number;
  onUpdateLoop: (a: number | null, b: number | null) => void;
  onJumpToA: () => void;
}

export const LoopEditBar: React.FC<LoopEditBarProps> = ({
  loopA,
  loopB,
  duration,
  onUpdateLoop,
  onJumpToA,
}) => {
  if (loopA === null && loopB === null) return null;

  const nudgeA = (delta: number) => {
    if (loopA === null) return;
    const maxA = loopB !== null ? Math.max(0, loopB - 0.1) : duration;
    const next = Math.max(0, Math.min(maxA, loopA + delta));
    onUpdateLoop(next, loopB);
  };

  const nudgeB = (delta: number) => {
    if (loopB === null) return;
    const minB = loopA !== null ? Math.min(duration, loopA + 0.1) : 0;
    const next = Math.max(minB, Math.min(duration, loopB + delta));
    onUpdateLoop(loopA, next);
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-[var(--bg-surface)] border-b border-[var(--border)] text-xs">
      {/* A fine-tuning */}
      <div className="flex items-center gap-1.5">
        <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-[var(--accent)] text-[var(--accent-fg)] font-bold text-[11px]">
          A
        </span>
        <button
          type="button"
          onClick={() => nudgeA(-0.1)}
          disabled={loopA === null}
          className="p-1.5 rounded-lg bg-[var(--bg-elevated)] hover:bg-[var(--bg-elevated-hover)] active:scale-95 disabled:opacity-40"
          aria-label="A点を0.1秒戻す"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <span className="w-12 text-center tabular-nums text-[var(--text-primary)]">
          {loopA !== null ? formatPreciseTime(loopA) : '--:--.-'}
        </span>
        <button
          type="button"
          onClick={() => nudgeA(0.1)}
          disabled={loopA === null}
          className="p-1.5 rounded-lg bg-[var(--bg-elevated)] hover:bg-[var(--bg-elevated-hover)] active:scale-95 disabled:opacity-40"
          aria-label="A点を0.1秒進める"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* B fine-tuning */}
      <div className="flex items-center gap-1.5">
        <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-[var(--accent)] text-[var(--accent-fg)] font-bold text-[11px]">
          B
        </span>
        <button
          type="button"
          onClick={() => nudgeB(-0.1)}
          disabled={loopB === null}
          className="p-1.5 rounded-lg bg-[var(--bg-elevated)] hover:bg-[var(--bg-elevated-hover)] active:scale-95 disabled:opacity-40"
          aria-label="B点を0.1秒戻す"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <span className="w-12 text-center tabular-nums text-[var(--text-primary)]">
          {loopB !== null ? formatPreciseTime(loopB) : '--:--.-'}
        </span>
        <button
          type="button"
          onClick={() => nudgeB(0.1)}
          disabled={loopB === null}
          className="p-1.5 rounded-lg bg-[var(--bg-elevated)] hover:bg-[var(--bg-elevated-hover)] active:scale-95 disabled:opacity-40"
          aria-label="B点を0.1秒進める"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Jump to A */}
      {loopA !== null && (
        <button
          type="button"
          onClick={onJumpToA}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg-elevated)] hover:bg-[var(--bg-elevated-hover)] text-[var(--accent)] font-medium active:scale-95"
        >
          <CornerDownLeft className="w-3.5 h-3.5" />
          <span>Aへ</span>
        </button>
      )}
    </div>
  );
};
