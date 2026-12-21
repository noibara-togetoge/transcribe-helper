import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Palette,
  SlidersHorizontal,
  FolderOpen,
  RotateCw,
  Pencil,
  X,
  SkipBack,
  Rewind,
  Play,
  Pause,
  FastForward,
  SkipForward,
  Repeat,
  ListMusic,
  ListEnd,
  AlertCircle,
  Check,
} from 'lucide-react';
import { AudioEngine } from './audio/AudioEngine';
import { CenterSlider } from './components/CenterSlider';
import { WaveformView } from './components/WaveformView';
import { SeekBar } from './components/SeekBar';
import { LoopEditBar } from './components/LoopEditBar';
import { SettingsModal } from './components/SettingsModal';
import { QueueDrawer } from './components/QueueDrawer';
import { applyThemeToDocument, THEME_LIST, THEMES, type ThemeId } from './themes';
import type { AppPreferences, TrackItem, WaveformPeaks } from './types/audio';
import {
  formatPitch,
  pitchToSlider,
  sliderToPitch,
  sliderToTempo,
  stripExtension,
  tempoToSlider,
} from './utils/format';
import {
  deleteTrackFromDB,
  getLastTrackId,
  getTrackBlobFromDB,
  getTrackSettings,
  listTracksFromDB,
  loadPreferences,
  savePreferences,
  saveTrackSettings,
  saveTrackToDB,
  setLastTrackId,
  updateTrackDurationInDB,
} from './storage/db';
import WaveformWorker from './workers/waveformWorker?worker';

export default function App() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const engineRef = useRef<AudioEngine | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const loadTokenRef = useRef(0);

  const [tracks, setTracks] = useState<TrackItem[]>([]);
  const [currentTrackId, setCurrentTrackId] = useState<string | null>(null);
  const [peaks, setPeaks] = useState<WaveformPeaks | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [duration, setDuration] = useState(0);
  const [tempo, setTempo] = useState(1.0);
  const [pitch, setPitch] = useState(0.0);
  const [loopA, setLoopA] = useState<number | null>(null);
  const [loopB, setLoopB] = useState<number | null>(null);
  const [repeatTrack, setRepeatTrack] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showLoopEdit, setShowLoopEdit] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showQueue, setShowQueue] = useState(false);
  const [showThemeMenu, setShowThemeMenu] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [preferences, setPreferences] = useState<AppPreferences>(() => loadPreferences());

  const activeTheme = THEMES[preferences.theme] ?? THEMES.dark;

  // Apply CSS variables & mobile status-bar theme-color whenever theme changes
  useEffect(() => {
    applyThemeToDocument(preferences.theme);
  }, [preferences.theme]);

  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;
  const currentTrackIdRef = useRef(currentTrackId);
  currentTrackIdRef.current = currentTrackId;
  const repeatTrackRef = useRef(repeatTrack);
  repeatTrackRef.current = repeatTrack;

  const currentTrack = useMemo(
    () => tracks.find((t) => t.id === currentTrackId) ?? null,
    [tracks, currentTrackId]
  );

  const nextTrack = useMemo(() => {
    if (!currentTrackId || tracks.length < 2) return null;
    const idx = tracks.findIndex((t) => t.id === currentTrackId);
    if (idx === -1 || idx + 1 >= tracks.length) return null;
    return tracks[idx + 1];
  }, [tracks, currentTrackId]);

  const getCurrentTime = useCallback(() => {
    return engineRef.current?.getCurrentTime() ?? 0;
  }, []);

  const loadTrackById = useCallback(async (id: string, providedBlob?: Blob) => {
    const token = ++loadTokenRef.current;
    setError(null);
    setIsLoading(true);
    setPeaks(null);
    setCurrentTrackId(id);
    setLastTrackId(id);

    try {
      const blob = providedBlob ?? (await getTrackBlobFromDB(id));
      if (!blob) {
        throw new Error('音声データが見つかりませんでした。再度ファイルを選択してください。');
      }

      const saved = await getTrackSettings(id);
      const nextTempo = saved?.tempo ?? 1.0;
      const nextPitch = saved?.pitch ?? 0.0;
      const nextA = saved?.loopA ?? null;
      const nextB = saved?.loopB ?? null;
      const nextPos = saved?.position ?? 0;

      const engine = engineRef.current;
      if (!engine) return;

      const { duration: dur, sampleRate, monoForWaveform } = await engine.loadFile(blob, {
        tempo: nextTempo,
        pitch: nextPitch,
        loopA: nextA,
        loopB: nextB,
        position: nextPos,
      });

      if (token !== loadTokenRef.current) return;

      setDuration(dur);
      setTempo(nextTempo);
      setPitch(nextPitch);
      setLoopA(nextA);
      setLoopB(nextB);
      setShowLoopEdit(false);

      setTracks((prev) =>
        prev.map((t) => (t.id === id ? { ...t, duration: dur } : t))
      );
      void updateTrackDurationInDB(id, dur);

      if (workerRef.current) {
        workerRef.current.terminate();
      }
      const worker = new WaveformWorker();
      workerRef.current = worker;

      worker.onmessage = (ev: MessageEvent<WaveformPeaks>) => {
        if (token !== loadTokenRef.current) return;
        setPeaks(ev.data);
        setIsLoading(false);
        worker.terminate();
        if (workerRef.current === worker) {
          workerRef.current = null;
        }
      };

      worker.onerror = () => {
        if (token !== loadTokenRef.current) return;
        setIsLoading(false);
      };

      worker.postMessage(
        { pcm: monoForWaveform, sampleRate, duration: dur },
        [monoForWaveform.buffer]
      );
    } catch (err) {
      if (token !== loadTokenRef.current) return;
      setIsLoading(false);
      setDuration(0);
      setError(
        err instanceof Error
          ? err.message
          : '音声ファイルの読み込みに失敗しました（非対応形式の可能性があります）。'
      );
    }
  }, []);

  useEffect(() => {
    const engine = new AudioEngine({
      onPlayStateChange: (playing) => {
        setIsPlaying(playing);
      },
      onEnded: () => {
        const list = tracksRef.current;
        const curId = currentTrackIdRef.current;
        if (!curId || repeatTrackRef.current) return;
        const idx = list.findIndex((t) => t.id === curId);
        if (idx >= 0 && idx + 1 < list.length) {
          const nextId = list[idx + 1].id;
          void loadTrackById(nextId).then(() => engine.play());
        }
      },
    });
    engineRef.current = engine;

    engine.setFormantCompensation(preferences.formantCompensation);
    void engine.applyQualityPreset(preferences.qualityPreset);

    void (async () => {
      const savedTracks = await listTracksFromDB();
      if (savedTracks.length > 0) {
        setTracks(savedTracks);
        const lastId = getLastTrackId();
        const target =
          savedTracks.find((t) => t.id === lastId)?.id ?? savedTracks[savedTracks.length - 1].id;
        await loadTrackById(target);
      }
    })();

    return () => {
      workerRef.current?.terminate();
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!currentTrackId || duration <= 0) return;
    const timer = window.setTimeout(() => {
      void saveTrackSettings(currentTrackId, {
        tempo,
        pitch,
        loopA,
        loopB,
        position: getCurrentTime(),
      });
    }, 350);
    return () => clearTimeout(timer);
  }, [currentTrackId, duration, tempo, pitch, loopA, loopB, getCurrentTime]);

  useEffect(() => {
    if (!currentTrackId || duration <= 0) return;
    const savePos = () => {
      void saveTrackSettings(currentTrackId, {
        tempo,
        pitch,
        loopA,
        loopB,
        position: getCurrentTime(),
      });
    };
    if (!isPlaying) {
      savePos();
      return;
    }
    const id = window.setInterval(savePos, 3000);
    return () => clearInterval(id);
  }, [currentTrackId, duration, isPlaying, tempo, pitch, loopA, loopB, getCurrentTime]);

  const handleFilesSelected = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList).filter(
        (f) => f.type.startsWith('audio/') || /\.(mp3|wav|m4a|aac|flac|ogg|opus|webm)$/i.test(f.name)
      );
      if (files.length === 0) {
        setError('対応している音声ファイル（MP3 / WAV / M4A / FLAC / OGG等）を選択してください。');
        return;
      }

      setError(null);
      const newItems: { item: TrackItem; file: File }[] = files.map((file, idx) => ({
        item: {
          id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 8)}`,
          name: file.name,
          size: file.size,
          type: file.type,
          addedAt: Date.now() + idx,
        },
        file,
      }));

      setTracks((prev) => [...prev, ...newItems.map((x) => x.item)]);

      for (const { item, file } of newItems) {
        void saveTrackToDB(item, file);
      }

      const first = newItems[0];
      await loadTrackById(first.item.id, first.file);
    },
    [loadTrackById]
  );

  const handleDeleteTrack = useCallback(
    async (id: string) => {
      await deleteTrackFromDB(id);
      const remaining = tracksRef.current.filter((t) => t.id !== id);
      setTracks(remaining);

      if (currentTrackIdRef.current === id) {
        await engineRef.current?.pause();
        if (remaining.length > 0) {
          await loadTrackById(remaining[0].id);
        } else {
          setCurrentTrackId(null);
          setLastTrackId(null);
          setPeaks(null);
          setDuration(0);
          setLoopA(null);
          setLoopB(null);
        }
      }
    },
    [loadTrackById]
  );

  const handleTogglePlay = useCallback(() => {
    if (!currentTrackId || isLoading) return;
    void engineRef.current?.togglePlay();
  }, [currentTrackId, isLoading]);

  const handleSeek = useCallback((seconds: number) => {
    void engineRef.current?.seek(seconds);
  }, []);

  const handleSkip = useCallback(
    (deltaSeconds: number) => {
      const target = Math.max(0, Math.min(duration, getCurrentTime() + deltaSeconds));
      void engineRef.current?.seek(target);
    },
    [duration, getCurrentTime]
  );

  const handlePrevTrack = useCallback(() => {
    if (getCurrentTime() > 3 || tracks.length <= 1) {
      void engineRef.current?.seek(0);
      return;
    }
    const idx = tracks.findIndex((t) => t.id === currentTrackId);
    const prevIdx = idx > 0 ? idx - 1 : tracks.length - 1;
    const wasPlaying = isPlaying;
    void loadTrackById(tracks[prevIdx].id).then(() => {
      if (wasPlaying) void engineRef.current?.play();
    });
  }, [tracks, currentTrackId, getCurrentTime, isPlaying, loadTrackById]);

  const handleNextTrack = useCallback(() => {
    if (tracks.length <= 1) {
      void engineRef.current?.seek(0);
      return;
    }
    const idx = tracks.findIndex((t) => t.id === currentTrackId);
    const nextIdx = idx >= 0 && idx + 1 < tracks.length ? idx + 1 : 0;
    const wasPlaying = isPlaying;
    void loadTrackById(tracks[nextIdx].id).then(() => {
      if (wasPlaying) void engineRef.current?.play();
    });
  }, [tracks, currentTrackId, isPlaying, loadTrackById]);

  const handleTempoSlider = useCallback((sliderVal: number) => {
    const next = sliderToTempo(sliderVal);
    setTempo(next);
    engineRef.current?.setTempo(next);
  }, []);

  const handleResetTempo = useCallback(() => {
    setTempo(1.0);
    engineRef.current?.setTempo(1.0);
  }, []);

  const handlePitchSlider = useCallback(
    (sliderVal: number) => {
      const next = sliderToPitch(sliderVal, preferences.pitchSnap);
      setPitch(next);
      engineRef.current?.setPitch(next);
    },
    [preferences.pitchSnap]
  );

  const handleResetPitch = useCallback(() => {
    setPitch(0.0);
    engineRef.current?.setPitch(0.0);
  }, []);

  const handleSetLoopA = useCallback(() => {
    if (duration <= 0) return;
    const now = getCurrentTime();
    let nextB = loopB;
    if (nextB !== null && nextB <= now + 0.05) {
      nextB = null;
    }
    setLoopA(now);
    setLoopB(nextB);
    void engineRef.current?.setLoop(now, nextB, false);
  }, [duration, getCurrentTime, loopB]);

  const handleSetLoopB = useCallback(() => {
    if (duration <= 0) return;
    const now = getCurrentTime();
    let nextA = loopA ?? 0;
    let nextB = now;

    if (nextB < nextA) {
      [nextA, nextB] = [nextB, nextA];
    }
    if (nextB - nextA < 0.1) {
      nextB = Math.min(duration, nextA + 0.5);
    }

    setLoopA(nextA);
    setLoopB(nextB);
    void engineRef.current?.setLoop(nextA, nextB, isPlaying);
  }, [duration, getCurrentTime, loopA, isPlaying]);

  const handleUpdateLoop = useCallback((a: number | null, b: number | null) => {
    setLoopA(a);
    setLoopB(b);
    void engineRef.current?.setLoop(a, b, false);
  }, []);

  const handleClearLoop = useCallback(() => {
    setLoopA(null);
    setLoopB(null);
    setShowLoopEdit(false);
    void engineRef.current?.setLoop(null, null, false);
  }, []);

  const handleToggleRepeat = useCallback(() => {
    setRepeatTrack((prev) => {
      const next = !prev;
      engineRef.current?.setRepeatTrack(next);
      return next;
    });
  }, []);

  const handlePreferencesChange = useCallback((next: AppPreferences) => {
    setPreferences(next);
    savePreferences(next);
    engineRef.current?.setFormantCompensation(next.formantCompensation);
    void engineRef.current?.applyQualityPreset(next.qualityPreset);
  }, []);

  const handleSelectTheme = useCallback(
    (themeId: ThemeId) => {
      const next = { ...preferences, theme: themeId };
      setPreferences(next);
      savePreferences(next);
      setShowThemeMenu(false);
    },
    [preferences]
  );

  const handleResetAllAudio = useCallback(() => {
    setTempo(1.0);
    setPitch(0.0);
    setLoopA(null);
    setLoopB(null);
    setShowLoopEdit(false);
    engineRef.current?.setTempo(1.0);
    engineRef.current?.setPitch(0.0);
    void engineRef.current?.setLoop(null, null, false);
  }, []);

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    if (currentTrack) {
      ms.metadata = new MediaMetadata({
        title: stripExtension(currentTrack.name),
        artist: `テンポ ${Math.round(tempo * 100)}% / ピッチ ${formatPitch(pitch)}`,
        album: 'Transcribe Helper',
      });
    }
    ms.playbackState = isPlaying ? 'playing' : 'paused';

    try {
      ms.setActionHandler('play', () => void engineRef.current?.play());
      ms.setActionHandler('pause', () => void engineRef.current?.pause());
      ms.setActionHandler('seekbackward', () => handleSkip(-preferences.skipSeconds));
      ms.setActionHandler('seekforward', () => handleSkip(preferences.skipSeconds));
      ms.setActionHandler('previoustrack', handlePrevTrack);
      ms.setActionHandler('nexttrack', handleNextTrack);
    } catch {
      // Ignore unsupported MediaSession actions
    }
  }, [
    currentTrack,
    tempo,
    pitch,
    isPlaying,
    preferences.skipSeconds,
    handleSkip,
    handlePrevTrack,
    handleNextTrack,
  ]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showSettings || showQueue || showThemeMenu) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      switch (e.code) {
        case 'Space':
          e.preventDefault();
          handleTogglePlay();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          handleSkip(-preferences.skipSeconds);
          break;
        case 'ArrowRight':
          e.preventDefault();
          handleSkip(preferences.skipSeconds);
          break;
        case 'ArrowUp': {
          e.preventDefault();
          const next = Math.min(2.0, Math.round((tempo + 0.05) * 100) / 100);
          setTempo(next);
          engineRef.current?.setTempo(next);
          break;
        }
        case 'ArrowDown': {
          e.preventDefault();
          const next = Math.max(0.2, Math.round((tempo - 0.05) * 100) / 100);
          setTempo(next);
          engineRef.current?.setTempo(next);
          break;
        }
        case 'KeyA':
          e.preventDefault();
          handleSetLoopA();
          break;
        case 'KeyB':
          e.preventDefault();
          handleSetLoopB();
          break;
        case 'KeyC':
          e.preventDefault();
          handleClearLoop();
          break;
        case 'KeyR':
          e.preventDefault();
          handleResetTempo();
          handleResetPitch();
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    showSettings,
    showQueue,
    showThemeMenu,
    tempo,
    preferences.skipSeconds,
    handleTogglePlay,
    handleSkip,
    handleSetLoopA,
    handleSetLoopB,
    handleClearLoop,
    handleResetTempo,
    handleResetPitch,
  ]);

  const openFilePicker = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const hasTrack = Boolean(currentTrack && duration > 0);
  const hasLoopPoint = loopA !== null || loopB !== null;

  return (
    <div
      className="h-[100dvh] w-full bg-[var(--bg-outer)] flex justify-center overflow-hidden transition-colors duration-200"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        if (e.dataTransfer.files?.length) {
          void handleFilesSelected(e.dataTransfer.files);
        }
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.aac,.flac,.ogg,.opus"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            void handleFilesSelected(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Main app shell */}
      <div className="relative flex flex-col w-full max-w-[540px] h-full bg-[var(--bg-app)] text-[var(--text-primary)] sm:border-x sm:border-[var(--border)] shadow-2xl transition-colors duration-200">
        {/* Global Drag Overlay */}
        {isDragOver && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-[var(--accent-soft)] backdrop-blur-xs border-2 border-dashed border-[var(--accent)] m-3 rounded-2xl pointer-events-none">
            <p className="text-base font-semibold text-[var(--text-primary)] bg-[var(--bg-modal)]/95 px-5 py-3 rounded-xl shadow-lg">
              ここに音声ファイルをドロップして読み込み
            </p>
          </div>
        )}

        {/* Top Header Bar */}
        <header className="safe-top shrink-0 relative flex items-center justify-between px-3 h-14 bg-[var(--bg-header)] border-b border-[var(--border)]">
          <button
            type="button"
            onClick={() => (tracks.length > 0 ? setShowQueue(true) : openFilePicker())}
            className="flex items-center gap-2 min-w-0 flex-1 text-left py-1.5 px-1 rounded-lg hover:bg-[var(--hover-overlay)] transition"
          >
            <ChevronDown className="w-5 h-5 text-[var(--text-secondary)] shrink-0" />
            <span className="text-[15px] font-medium text-[var(--text-primary)] truncate">
              {currentTrack ? stripExtension(currentTrack.name) : '音楽ファイルを開く'}
            </span>
          </button>

          <div className="flex items-center gap-0.5 shrink-0 ml-2">
            {/* Quick Theme Switcher Button */}
            <button
              type="button"
              onClick={() => setShowThemeMenu((v) => !v)}
              className={`p-2 rounded-full transition active:scale-95 ${
                showThemeMenu
                  ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-overlay)]'
              }`}
              aria-label="テーマ切替"
              title={`テーマ切替（現在: ${activeTheme.name}）`}
            >
              <Palette className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setShowThemeMenu(false);
                setShowSettings(true);
              }}
              className="p-2 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-overlay)] active:scale-95 transition"
              aria-label="オーディオ設定"
              title="オーディオ設定"
            >
              <SlidersHorizontal className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setShowThemeMenu(false);
                openFilePicker();
              }}
              className="p-2 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-overlay)] active:scale-95 transition"
              aria-label="ファイルを開く"
              title="ファイルを開く"
            >
              <FolderOpen className="w-5 h-5" />
            </button>
          </div>

          {/* Quick Theme Popover */}
          {showThemeMenu && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setShowThemeMenu(false)}
              />
              <div className="absolute right-3 top-[calc(100%+6px)] z-40 w-60 rounded-2xl bg-[var(--bg-modal)] border border-[var(--border-strong)] p-2 shadow-2xl">
                <p className="px-2.5 pt-1 pb-2 text-xs font-semibold text-[var(--text-muted)]">
                  テーマを選択
                </p>
                <div className="space-y-1">
                  {THEME_LIST.map((theme) => {
                    const active = preferences.theme === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => handleSelectTheme(theme.id)}
                        className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-xl text-left transition ${
                          active
                            ? 'bg-[var(--accent-soft)]'
                            : 'hover:bg-[var(--hover-overlay)]'
                        }`}
                      >
                        <span
                          className="relative w-7 h-7 rounded-full border border-black/20 shrink-0 flex items-center justify-center overflow-hidden shadow-inner"
                          style={{ backgroundColor: theme.swatch.bg }}
                        >
                          <span
                            className="absolute bottom-0 inset-x-0 h-1/2"
                            style={{ backgroundColor: theme.swatch.surface }}
                          />
                          <span
                            className="relative z-10 w-3 h-3 rounded-full"
                            style={{ backgroundColor: theme.swatch.accent }}
                          />
                        </span>
                        <span className="flex-1 min-w-0">
                          <span className="block text-xs font-semibold text-[var(--text-primary)]">
                            {theme.name}
                          </span>
                          <span className="block text-[11px] text-[var(--text-muted)] truncate">
                            {theme.shortDesc}
                          </span>
                        </span>
                        {active && (
                          <Check className="w-4 h-4 text-[var(--accent)] shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </header>

        {/* Error banner */}
        {error && (
          <div className="shrink-0 flex items-center gap-2 px-4 py-2 bg-rose-950/80 border-b border-rose-500/30 text-xs text-rose-100">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span className="flex-1">{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="p-1 hover:text-white"
              aria-label="エラーを閉じる"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Tempo Control Section */}
        <section className="shrink-0 px-4 pt-3 pb-2 border-b border-[var(--border)]">
          <div className="grid grid-cols-3 items-center mb-1">
            <span className="text-sm font-medium text-[var(--text-primary)]">テンポ</span>
            <span className="text-center text-sm font-semibold tabular-nums text-[var(--accent)]">
              {Math.round(tempo * 100)}%
            </span>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleResetTempo}
                disabled={Math.abs(tempo - 1.0) < 0.005}
                className="p-1.5 -mr-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-overlay)] disabled:opacity-35 active:scale-90 transition"
                aria-label="テンポを100%にリセット"
                title="テンポを100%にリセット"
              >
                <RotateCw className="w-[18px] h-[18px]" />
              </button>
            </div>
          </div>
          <CenterSlider
            value={tempoToSlider(tempo)}
            onChange={handleTempoSlider}
            onReset={handleResetTempo}
            ariaLabel="テンポ調整"
            disabled={!hasTrack}
          />
        </section>

        {/* Pitch Control Section */}
        <section className="shrink-0 px-4 pt-3 pb-2 border-b border-[var(--border)]">
          <div className="grid grid-cols-3 items-center mb-1">
            <span className="text-sm font-medium text-[var(--text-primary)]">ピッチ</span>
            <span className="text-center text-sm font-semibold tabular-nums text-[var(--accent)]">
              {formatPitch(pitch)}
            </span>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleResetPitch}
                disabled={Math.abs(pitch) < 0.005}
                className="p-1.5 -mr-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-overlay)] disabled:opacity-35 active:scale-90 transition"
                aria-label="ピッチを+0.00にリセット"
                title="ピッチを+0.00にリセット"
              >
                <RotateCw className="w-[18px] h-[18px]" />
              </button>
            </div>
          </div>
          <CenterSlider
            value={pitchToSlider(pitch)}
            onChange={handlePitchSlider}
            onReset={handleResetPitch}
            ariaLabel="ピッチ調整"
            disabled={!hasTrack}
          />
        </section>

        {/* Loop (AB Repeat) Control Row */}
        <section className="shrink-0 flex items-center justify-between px-4 h-12 border-b border-[var(--border)]">
          <span className="text-sm font-medium text-[var(--text-primary)] w-16">ループ</span>

          <div className="flex items-center gap-7">
            <button
              type="button"
              onClick={handleSetLoopA}
              disabled={!hasTrack}
              style={
                loopA !== null
                  ? { boxShadow: '0 0 12px var(--accent-glow)' }
                  : undefined
              }
              className={`w-7 h-7 rounded-[6px] text-xs font-extrabold flex items-center justify-center transition active:scale-90 disabled:opacity-35 ${
                loopA !== null
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'bg-[var(--badge-idle-bg)] text-[var(--badge-idle-fg)]'
              }`}
              aria-label="ループ開始点Aを設定"
              title="ループAを設定 (ショートカット: A)"
            >
              A
            </button>
            <button
              type="button"
              onClick={handleSetLoopB}
              disabled={!hasTrack}
              style={
                loopB !== null
                  ? { boxShadow: '0 0 12px var(--accent-glow)' }
                  : undefined
              }
              className={`w-7 h-7 rounded-[6px] text-xs font-extrabold flex items-center justify-center transition active:scale-90 disabled:opacity-35 ${
                loopB !== null
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'bg-[var(--badge-idle-bg)] text-[var(--badge-idle-fg)]'
              }`}
              aria-label="ループ終了点Bを設定"
              title="ループBを設定 (ショートカット: B)"
            >
              B
            </button>
          </div>

          <div className="flex items-center justify-end gap-1 w-16">
            {hasLoopPoint && (
              <button
                type="button"
                onClick={() => setShowLoopEdit((v) => !v)}
                className={`p-1.5 rounded-full transition active:scale-90 ${
                  showLoopEdit
                    ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-overlay)]'
                }`}
                aria-label="ループ区間を微調整"
                title="ループ区間を微調整"
              >
                <Pencil className="w-[17px] h-[17px]" />
              </button>
            )}
            <button
              type="button"
              onClick={handleClearLoop}
              disabled={!hasLoopPoint}
              className="p-1.5 -mr-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-overlay)] disabled:opacity-30 active:scale-90 transition"
              aria-label="ループを解除"
              title="ループを解除 (ショートカット: C)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </section>

        {/* Expandable AB Loop Fine-tuning Bar */}
        {showLoopEdit && hasLoopPoint && (
          <LoopEditBar
            loopA={loopA}
            loopB={loopB}
            duration={duration}
            onUpdateLoop={handleUpdateLoop}
            onJumpToA={() => {
              if (loopA !== null) handleSeek(loopA);
            }}
          />
        )}

        {/* Center-Playhead Scrolling Waveform */}
        <WaveformView
          peaks={peaks}
          duration={duration}
          isLoading={isLoading}
          getCurrentTime={getCurrentTime}
          loopA={loopA}
          loopB={loopB}
          colors={activeTheme.waveform}
          onSeek={handleSeek}
          onLoopChange={handleUpdateLoop}
          onOpenFile={openFilePicker}
        />

        {/* Bottom Transport & Seek Controls */}
        <footer className="safe-bottom shrink-0 bg-[var(--bg-app)] border-t border-[var(--border)] pt-2 pb-3">
          <SeekBar
            duration={duration}
            getCurrentTime={getCurrentTime}
            onSeek={handleSeek}
            disabled={!hasTrack}
          />

          <div className="flex items-center justify-between px-4 mt-2 mb-3">
            <button
              type="button"
              onClick={() => setShowQueue(true)}
              className="p-2.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-overlay)] active:scale-90 transition"
              aria-label="トラック一覧"
              title="トラック一覧"
            >
              <ListEnd className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={handlePrevTrack}
              disabled={!hasTrack}
              className="p-2.5 rounded-full text-[var(--text-primary)] hover:bg-[var(--hover-overlay)] disabled:opacity-35 active:scale-90 transition"
              aria-label="前の曲 / 頭出し"
              title="前の曲 / 頭出し"
            >
              <SkipBack className="w-5 h-5 fill-current" />
            </button>

            <button
              type="button"
              onClick={() => handleSkip(-preferences.skipSeconds)}
              disabled={!hasTrack}
              className="p-2.5 rounded-full text-[var(--text-primary)] hover:bg-[var(--hover-overlay)] disabled:opacity-35 active:scale-90 transition"
              aria-label={`${preferences.skipSeconds}秒戻す`}
              title={`${preferences.skipSeconds}秒戻す`}
            >
              <Rewind className="w-5 h-5 fill-current" />
            </button>

            <button
              type="button"
              onClick={handleTogglePlay}
              disabled={!hasTrack || isLoading}
              style={{ boxShadow: '0 8px 20px -4px var(--play-btn-shadow)' }}
              className={`w-16 h-16 bg-[var(--play-btn)] hover:bg-[var(--play-btn-hover)] active:scale-95 text-[var(--play-btn-fg)] flex items-center justify-center disabled:opacity-40 transition-all duration-200 ${
                isPlaying ? 'rounded-[18px]' : 'rounded-full'
              }`}
              aria-label={isPlaying ? '一時停止' : '再生'}
              title={isPlaying ? '一時停止 (Space)' : '再生 (Space)'}
            >
              {isPlaying ? (
                <Pause className="w-7 h-7 fill-current" />
              ) : (
                <Play className="w-7 h-7 fill-current translate-x-[1.5px]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleSkip(preferences.skipSeconds)}
              disabled={!hasTrack}
              className="p-2.5 rounded-full text-[var(--text-primary)] hover:bg-[var(--hover-overlay)] disabled:opacity-35 active:scale-90 transition"
              aria-label={`${preferences.skipSeconds}秒進める`}
              title={`${preferences.skipSeconds}秒進める`}
            >
              <FastForward className="w-5 h-5 fill-current" />
            </button>

            <button
              type="button"
              onClick={handleNextTrack}
              disabled={!hasTrack}
              className="p-2.5 rounded-full text-[var(--text-primary)] hover:bg-[var(--hover-overlay)] disabled:opacity-35 active:scale-90 transition"
              aria-label="次の曲"
              title="次の曲"
            >
              <SkipForward className="w-5 h-5 fill-current" />
            </button>

            <button
              type="button"
              onClick={handleToggleRepeat}
              className={`p-2.5 rounded-full active:scale-90 transition ${
                repeatTrack
                  ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-overlay)]'
              }`}
              aria-label="1曲リピート切替"
              title="1曲リピート切替"
            >
              <Repeat className="w-5 h-5" />
            </button>
          </div>

          <div className="flex justify-center px-4">
            <button
              type="button"
              onClick={() => setShowQueue(true)}
              className="inline-flex items-center gap-2 max-w-full px-3 py-1 rounded-full text-xs text-[var(--accent)] hover:bg-[var(--hover-overlay)] transition"
            >
              <ListMusic className="w-4 h-4 shrink-0" />
              <span className="truncate">
                次に再生: {nextTrack ? stripExtension(nextTrack.name) : '何もなし'}
              </span>
            </button>
          </div>
        </footer>
      </div>

      <SettingsModal
        open={showSettings}
        preferences={preferences}
        onChangePreferences={handlePreferencesChange}
        onResetAllAudio={handleResetAllAudio}
        onClose={() => setShowSettings(false)}
      />

      <QueueDrawer
        open={showQueue}
        tracks={tracks}
        currentTrackId={currentTrackId}
        onSelectTrack={(id) => {
          void loadTrackById(id);
        }}
        onDeleteTrack={(id) => {
          void handleDeleteTrack(id);
        }}
        onAddFiles={openFilePicker}
        onClose={() => setShowQueue(false)}
      />
    </div>
  );
}
