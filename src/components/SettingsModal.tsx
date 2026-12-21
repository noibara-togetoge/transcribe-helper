import React from 'react';
import { X, RotateCcw, Check } from 'lucide-react';
import type { AppPreferences } from '../types/audio';
import { THEME_LIST, type ThemeId } from '../themes';

interface SettingsModalProps {
  open: boolean;
  preferences: AppPreferences;
  onChangePreferences: (next: AppPreferences) => void;
  onResetAllAudio: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  preferences,
  onChangePreferences,
  onResetAllAudio,
  onClose,
}) => {
  if (!open) return null;

  const update = <K extends keyof AppPreferences>(key: K, val: AppPreferences[K]) => {
    onChangePreferences({ ...preferences, [key]: val });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[var(--bg-modal)] border border-[var(--border-strong)] rounded-t-2xl sm:rounded-2xl p-5 pb-7 sm:pb-5 shadow-2xl max-h-[85dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            オーディオ・テーマ設定
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-overlay)]"
            aria-label="閉じる"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4 text-sm">
          {/* Theme selector */}
          <div>
            <p className="font-medium text-[var(--text-primary)] mb-2">外観テーマ</p>
            <div className="grid grid-cols-5 gap-2">
              {THEME_LIST.map((theme) => {
                const active = preferences.theme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => update('theme', theme.id as ThemeId)}
                    title={`${theme.name}（${theme.shortDesc}）`}
                    className={`flex flex-col items-center gap-1.5 p-2 rounded-xl border transition active:scale-95 ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--text-muted)]'
                    }`}
                  >
                    <div
                      className="relative w-9 h-9 rounded-full border border-black/15 flex items-center justify-center overflow-hidden shadow-inner"
                      style={{ backgroundColor: theme.swatch.bg }}
                    >
                      <div
                        className="absolute bottom-0 inset-x-0 h-1/2"
                        style={{ backgroundColor: theme.swatch.surface }}
                      />
                      <span
                        className="relative z-10 w-4 h-4 rounded-full flex items-center justify-center shadow"
                        style={{ backgroundColor: theme.swatch.accent }}
                      >
                        {active && (
                          <Check
                            className="w-2.5 h-2.5 stroke-[3]"
                            style={{ color: theme.vars['--accent-fg'] }}
                          />
                        )}
                      </span>
                    </div>
                    <span className="text-[11px] font-medium text-[var(--text-primary)] truncate max-w-full">
                      {theme.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <hr className="border-[var(--border-strong)]" />

          {/* Audio quality / CPU preset */}
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-medium text-[var(--text-primary)]">音質エンジンモード</p>
              <p className="text-xs text-[var(--text-muted)]">
                重い端末で音切れする場合は「軽量」を選択
              </p>
            </div>
            <div className="flex rounded-lg bg-[var(--bg-app)] p-0.5 border border-[var(--border-strong)] shrink-0">
              {(['default', 'cheaper'] as const).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => update('qualityPreset', preset)}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition ${
                    preferences.qualityPreset === preset
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {preset === 'default' ? '高音質' : '軽量'}
                </button>
              ))}
            </div>
          </div>

          {/* Formant compensation */}
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <p className="font-medium text-[var(--text-primary)]">
                フォルマント補正（声質維持）
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                ピッチ変更時のボーカルの不自然な声質変化を抑えます
              </p>
            </div>
            <input
              type="checkbox"
              checked={preferences.formantCompensation}
              onChange={(e) => update('formantCompensation', e.target.checked)}
              className="w-5 h-5 accent-[var(--accent)] rounded cursor-pointer"
            />
          </label>

          {/* Pitch snap mode */}
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <p className="font-medium text-[var(--text-primary)]">ピッチ半音スナップ</p>
              <p className="text-xs text-[var(--text-muted)]">
                OFFでセント単位の微調整（442Hz合わせ等）が可能
              </p>
            </div>
            <input
              type="checkbox"
              checked={preferences.pitchSnap}
              onChange={(e) => update('pitchSnap', e.target.checked)}
              className="w-5 h-5 accent-[var(--accent)] rounded cursor-pointer"
            />
          </label>

          {/* Skip interval */}
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-medium text-[var(--text-primary)]">早戻し・早送り秒数</p>
              <p className="text-xs text-[var(--text-muted)]">« / » ボタンの移動量</p>
            </div>
            <div className="flex rounded-lg bg-[var(--bg-app)] p-0.5 border border-[var(--border-strong)]">
              {[3, 5, 10].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => update('skipSeconds', sec)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
                    preferences.skipSeconds === sec
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {sec}秒
                </button>
              ))}
            </div>
          </div>

          <hr className="border-[var(--border-strong)]" />

          {/* Reset all */}
          <button
            type="button"
            onClick={() => {
              onResetAllAudio();
              onClose();
            }}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-elevated-hover)] text-[var(--text-primary)] text-sm font-medium active:scale-[0.99] transition"
          >
            <RotateCcw className="w-4 h-4" />
            <span>テンポ・ピッチ・ループをすべてリセット</span>
          </button>

          {/* Desktop shortcut cheat-sheet */}
          <div className="hidden sm:block rounded-xl bg-[var(--bg-app)] border border-[var(--border)] p-3 text-xs text-[var(--text-muted)] space-y-1">
            <p className="text-[var(--text-secondary)] font-medium mb-1">
              PCキーボードショートカット
            </p>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1">
              <span>Space：再生 / 一時停止</span>
              <span>← / →：早戻し / 早送り</span>
              <span>A / B：ループA / B設定</span>
              <span>C：ループ解除</span>
              <span>↑ / ↓：テンポ ±5%</span>
              <span>R：テンポ・ピッチ戻す</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
