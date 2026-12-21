export type ThemeId = 'dark' | 'light' | 'midnight' | 'amber' | 'forest';

export interface WaveformThemeColors {
  bg: string;
  played: string;
  unplayed: string;
  loopPlayed: string;
  loopUnplayed: string;
  outLoopPlayed: string;
  outLoopUnplayed: string;
  playhead: string;
  markerLine: string;
  markerBg: string;
  markerText: string;
}

export interface AppTheme {
  id: ThemeId;
  name: string;
  shortDesc: string;
  isDark: boolean;
  themeColor: string;
  swatch: {
    bg: string;
    surface: string;
    accent: string;
  };
  vars: Record<string, string>;
  waveform: WaveformThemeColors;
}

export const THEMES: Record<ThemeId, AppTheme> = {
  dark: {
    id: 'dark',
    name: 'ダーク',
    shortDesc: '標準のダークブルー',
    isDark: true,
    themeColor: '#121316',
    swatch: { bg: '#121316', surface: '#1c2028', accent: '#8ab4f8' },
    vars: {
      '--bg-outer': '#0b0c0e',
      '--bg-app': '#121316',
      '--bg-header': '#1c2028',
      '--bg-surface': '#181b21',
      '--bg-modal': '#1b1e24',
      '--bg-elevated': '#252932',
      '--bg-elevated-hover': '#303540',
      '--border': '#22252c',
      '--border-strong': '#2b303a',
      '--text-primary': '#e8eaed',
      '--text-secondary': '#c4c7ce',
      '--text-muted': '#8b909a',
      '--accent': '#8ab4f8',
      '--accent-fg': '#0d1b2a',
      '--accent-soft': 'rgba(138, 180, 248, 0.15)',
      '--accent-glow': 'rgba(138, 180, 248, 0.4)',
      '--slider-track': '#363a42',
      '--slider-notch': '#5b606b',
      '--thumb': '#9ec5ff',
      '--thumb-halo': 'rgba(138, 180, 248, 0.25)',
      '--play-btn': '#0d5c8c',
      '--play-btn-hover': '#116da6',
      '--play-btn-fg': '#ffffff',
      '--play-btn-shadow': 'rgba(13, 92, 140, 0.28)',
      '--badge-idle-bg': '#c4c7ce',
      '--badge-idle-fg': '#121316',
      '--hover-overlay': 'rgba(255, 255, 255, 0.08)',
    },
    waveform: {
      bg: '#121316',
      played: '#c9ced6',
      unplayed: '#585c65',
      loopPlayed: '#cfd6e0',
      loopUnplayed: '#7b8594',
      outLoopPlayed: '#333740',
      outLoopUnplayed: '#262930',
      playhead: 'rgba(227, 229, 232, 0.25)',
      markerLine: '#8ab4f8',
      markerBg: '#8ab4f8',
      markerText: '#0d1b2a',
    },
  },

  light: {
    id: 'light',
    name: 'ライト',
    shortDesc: '明るいスタジオホワイト',
    isDark: false,
    themeColor: '#ffffff',
    swatch: { bg: '#f4f6f9', surface: '#ffffff', accent: '#1a73e8' },
    vars: {
      '--bg-outer': '#e6eaf0',
      '--bg-app': '#f4f6f9',
      '--bg-header': '#ffffff',
      '--bg-surface': '#edf0f5',
      '--bg-modal': '#ffffff',
      '--bg-elevated': '#e4e8f0',
      '--bg-elevated-hover': '#d6dce8',
      '--border': '#dde2eb',
      '--border-strong': '#cfd6e2',
      '--text-primary': '#1a1f29',
      '--text-secondary': '#4b5565',
      '--text-muted': '#6b7280',
      '--accent': '#1a73e8',
      '--accent-fg': '#ffffff',
      '--accent-soft': 'rgba(26, 115, 232, 0.12)',
      '--accent-glow': 'rgba(26, 115, 232, 0.35)',
      '--slider-track': '#d0d7e3',
      '--slider-notch': '#94a3b8',
      '--thumb': '#1a73e8',
      '--thumb-halo': 'rgba(26, 115, 232, 0.2)',
      '--play-btn': '#1a73e8',
      '--play-btn-hover': '#155ec0',
      '--play-btn-fg': '#ffffff',
      '--play-btn-shadow': 'rgba(26, 115, 232, 0.3)',
      '--badge-idle-bg': '#cbd5e1',
      '--badge-idle-fg': '#1e293b',
      '--hover-overlay': 'rgba(15, 23, 42, 0.06)',
    },
    waveform: {
      bg: '#f4f6f9',
      played: '#2b3648',
      unplayed: '#adb7c7',
      loopPlayed: '#1a73e8',
      loopUnplayed: '#7baef2',
      outLoopPlayed: '#cbd2dd',
      outLoopUnplayed: '#dce1ea',
      playhead: 'rgba(26, 31, 41, 0.28)',
      markerLine: '#1a73e8',
      markerBg: '#1a73e8',
      markerText: '#ffffff',
    },
  },

  midnight: {
    id: 'midnight',
    name: 'ミッドナイト',
    shortDesc: '純黒AMOLED・省電力',
    isDark: true,
    themeColor: '#000000',
    swatch: { bg: '#000000', surface: '#111118', accent: '#a78bfa' },
    vars: {
      '--bg-outer': '#000000',
      '--bg-app': '#000000',
      '--bg-header': '#0b0b10',
      '--bg-surface': '#0e0e15',
      '--bg-modal': '#111118',
      '--bg-elevated': '#1c1c28',
      '--bg-elevated-hover': '#272738',
      '--border': '#1a1a24',
      '--border-strong': '#272736',
      '--text-primary': '#f0eefc',
      '--text-secondary': '#b9b5cc',
      '--text-muted': '#7c7891',
      '--accent': '#a78bfa',
      '--accent-fg': '#160b2e',
      '--accent-soft': 'rgba(167, 139, 250, 0.16)',
      '--accent-glow': 'rgba(167, 139, 250, 0.45)',
      '--slider-track': '#282736',
      '--slider-notch': '#524f6b',
      '--thumb': '#c4b5fd',
      '--thumb-halo': 'rgba(167, 139, 250, 0.25)',
      '--play-btn': '#6d28d9',
      '--play-btn-hover': '#7c3aed',
      '--play-btn-fg': '#ffffff',
      '--play-btn-shadow': 'rgba(109, 40, 217, 0.35)',
      '--badge-idle-bg': '#b9b5cc',
      '--badge-idle-fg': '#09090f',
      '--hover-overlay': 'rgba(255, 255, 255, 0.08)',
    },
    waveform: {
      bg: '#000000',
      played: '#d9d4f5',
      unplayed: '#4a4760',
      loopPlayed: '#c4b5fd',
      loopUnplayed: '#7467a8',
      outLoopPlayed: '#262433',
      outLoopUnplayed: '#191822',
      playhead: 'rgba(196, 181, 253, 0.35)',
      markerLine: '#a78bfa',
      markerBg: '#a78bfa',
      markerText: '#160b2e',
    },
  },

  amber: {
    id: 'amber',
    name: 'アンバー',
    shortDesc: '目に優しいスタジオ暖色',
    isDark: true,
    themeColor: '#16120f',
    swatch: { bg: '#16120f', surface: '#221c17', accent: '#f5b041' },
    vars: {
      '--bg-outer': '#0e0b09',
      '--bg-app': '#16120f',
      '--bg-header': '#211b16',
      '--bg-surface': '#1d1713',
      '--bg-modal': '#221c17',
      '--bg-elevated': '#2f2720',
      '--bg-elevated-hover': '#3d332a',
      '--border': '#2b231d',
      '--border-strong': '#3a3028',
      '--text-primary': '#f4ece3',
      '--text-secondary': '#cabfb2',
      '--text-muted': '#96897b',
      '--accent': '#f5b041',
      '--accent-fg': '#231403',
      '--accent-soft': 'rgba(245, 176, 65, 0.16)',
      '--accent-glow': 'rgba(245, 176, 65, 0.4)',
      '--slider-track': '#3c322a',
      '--slider-notch': '#68584a',
      '--thumb': '#f8c471',
      '--thumb-halo': 'rgba(245, 176, 65, 0.25)',
      '--play-btn': '#b45309',
      '--play-btn-hover': '#ca620c',
      '--play-btn-fg': '#ffffff',
      '--play-btn-shadow': 'rgba(180, 83, 9, 0.32)',
      '--badge-idle-bg': '#cabfb2',
      '--badge-idle-fg': '#16120f',
      '--hover-overlay': 'rgba(255, 240, 220, 0.08)',
    },
    waveform: {
      bg: '#16120f',
      played: '#e6d7c3',
      unplayed: '#64574a',
      loopPlayed: '#f8c471',
      loopUnplayed: '#9b7b48',
      outLoopPlayed: '#393028',
      outLoopUnplayed: '#29221c',
      playhead: 'rgba(248, 196, 113, 0.3)',
      markerLine: '#f5b041',
      markerBg: '#f5b041',
      markerText: '#231403',
    },
  },

  forest: {
    id: 'forest',
    name: 'フォレスト',
    shortDesc: '落ち着いた深緑グリーン',
    isDark: true,
    themeColor: '#0f1613',
    swatch: { bg: '#0f1613', surface: '#17221d', accent: '#52d69b' },
    vars: {
      '--bg-outer': '#090e0c',
      '--bg-app': '#0f1613',
      '--bg-header': '#16211c',
      '--bg-surface': '#141e19',
      '--bg-modal': '#17221d',
      '--bg-elevated': '#21312a',
      '--bg-elevated-hover': '#2b4037',
      '--border': '#1e2c25',
      '--border-strong': '#2a3d34',
      '--text-primary': '#e6f2ec',
      '--text-secondary': '#b6cabf',
      '--text-muted': '#7d9589',
      '--accent': '#52d69b',
      '--accent-fg': '#062014',
      '--accent-soft': 'rgba(82, 214, 155, 0.15)',
      '--accent-glow': 'rgba(82, 214, 155, 0.4)',
      '--slider-track': '#2b3d34',
      '--slider-notch': '#506e60',
      '--thumb': '#7ee6b7',
      '--thumb-halo': 'rgba(82, 214, 155, 0.25)',
      '--play-btn': '#0f766e',
      '--play-btn-hover': '#138d84',
      '--play-btn-fg': '#ffffff',
      '--play-btn-shadow': 'rgba(15, 118, 110, 0.32)',
      '--badge-idle-bg': '#b6cabf',
      '--badge-idle-fg': '#0f1613',
      '--hover-overlay': 'rgba(220, 255, 240, 0.08)',
    },
    waveform: {
      bg: '#0f1613',
      played: '#cbe3d7',
      unplayed: '#4d6358',
      loopPlayed: '#7ee6b7',
      loopUnplayed: '#43896b',
      outLoopPlayed: '#24352d',
      outLoopUnplayed: '#192620',
      playhead: 'rgba(126, 230, 183, 0.3)',
      markerLine: '#52d69b',
      markerBg: '#52d69b',
      markerText: '#062014',
    },
  },
};

export const THEME_LIST: AppTheme[] = [
  THEMES.dark,
  THEMES.light,
  THEMES.midnight,
  THEMES.amber,
  THEMES.forest,
];

export function applyThemeToDocument(themeId: ThemeId): AppTheme {
  const theme = THEMES[themeId] ?? THEMES.dark;
  const root = document.documentElement;
  for (const [key, value] of Object.entries(theme.vars)) {
    root.style.setProperty(key, value);
  }
  root.classList.toggle('dark', theme.isDark);

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', theme.themeColor);
  }
  return theme;
}
