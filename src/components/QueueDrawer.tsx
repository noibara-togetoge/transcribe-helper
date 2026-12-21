import React from 'react';
import { X, Plus, Music, Trash2 } from 'lucide-react';
import type { TrackItem } from '../types/audio';
import { formatTime, stripExtension } from '../utils/format';

interface QueueDrawerProps {
  open: boolean;
  tracks: TrackItem[];
  currentTrackId: string | null;
  onSelectTrack: (id: string) => void;
  onDeleteTrack: (id: string) => void;
  onAddFiles: () => void;
  onClose: () => void;
}

export const QueueDrawer: React.FC<QueueDrawerProps> = ({
  open,
  tracks,
  currentTrackId,
  onSelectTrack,
  onDeleteTrack,
  onAddFiles,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[var(--bg-modal)] border-t sm:border border-[var(--border-strong)] rounded-t-2xl p-4 pb-6 shadow-2xl max-h-[75dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-[var(--slider-notch)] mx-auto mb-3 opacity-60" />

        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            トラック一覧 ({tracks.length})
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onAddFiles}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--play-btn)] hover:bg-[var(--play-btn-hover)] text-[var(--play-btn-fg)] text-xs font-medium active:scale-95 transition"
            >
              <Plus className="w-4 h-4" />
              <span>ファイルを追加</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-overlay)]"
              aria-label="閉じる"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {tracks.length === 0 ? (
          <div className="py-10 text-center text-sm text-[var(--text-muted)]">
            まだ曲が読み込まれていません。
            <br />
            「ファイルを追加」から音楽ファイルを選択してください。
          </div>
        ) : (
          <ul className="overflow-y-auto divide-y divide-[var(--border)] -mx-1 px-1">
            {tracks.map((track) => {
              const isCurrent = track.id === currentTrackId;
              return (
                <li
                  key={track.id}
                  className="flex items-center gap-3 py-2.5 px-2 rounded-lg transition"
                  style={{
                    backgroundColor: isCurrent ? 'var(--accent-soft)' : undefined,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectTrack(track.id);
                      onClose();
                    }}
                    className="flex-1 min-w-0 flex items-center gap-3 text-left"
                  >
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                        isCurrent
                          ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                          : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                      }`}
                    >
                      <Music className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-medium truncate ${
                          isCurrent
                            ? 'text-[var(--accent)]'
                            : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {stripExtension(track.name)}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] tabular-nums">
                        {track.duration ? formatTime(track.duration) : '--:--'}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTrack(track.id)}
                    className="p-2 rounded-full text-[var(--text-muted)] hover:text-rose-500 hover:bg-[var(--hover-overlay)]"
                    aria-label="削除"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
