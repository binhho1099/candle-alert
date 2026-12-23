import type {
  AlertSeverity,
  AppSettings,
  IctKillzoneConfig,
  IctMacroConfig,
  KillzoneTone,
  SoundPreset,
  Timeframe,
} from '../types/candle';

export const TIMEFRAMES: readonly Timeframe[] = ['M1', 'M5', 'M15', 'H1', 'H4'];

export const TIMEFRAME_PERIOD_MS: Readonly<Record<Timeframe, number>> = {
  M1: 60 * 1000,
  M5: 5 * 60 * 1000,
  M15: 15 * 60 * 1000,
  H1: 60 * 60 * 1000,
  H4: 4 * 60 * 60 * 1000,
};

export const TIMEFRAME_RANK: Readonly<Record<Timeframe, number>> = {
  M1: 1,
  M5: 2,
  M15: 3,
  H1: 4,
  H4: 5,
};

export const MAX_CUSTOM_KILLZONES = 6;

export const KILLZONE_NAME_MAX_LENGTH = 20;

export const KILLZONE_TONE_OPTIONS: readonly { id: KillzoneTone; label: string }[] = [
  { id: 'london', label: 'Green' },
  { id: 'ny-am', label: 'Orange' },
  { id: 'ny-pm', label: 'Purple' },
  { id: 'asia', label: 'Blue' },
];

export const DEFAULT_KILLZONES: readonly IctKillzoneConfig[] = [
  {
    id: 'london',
    name: 'London',
    startTime: '02:00',
    endTime: '05:00',
    tone: 'london',
    enabled: true,
  },
  {
    id: 'ny-am',
    name: 'NY AM',
    startTime: '09:30',
    endTime: '11:00',
    tone: 'ny-am',
    enabled: true,
  },
  {
    id: 'ny-pm',
    name: 'NY PM',
    startTime: '13:30',
    endTime: '16:00',
    tone: 'ny-pm',
    enabled: true,
  },
  {
    id: 'asia',
    name: 'Asia',
    startTime: '20:00',
    endTime: '00:00',
    tone: 'asia',
    enabled: true,
  },
];

export const MAX_CUSTOM_MACROS = 5;

export const MACRO_NAME_MAX_LENGTH = 20;

export const DEFAULT_MACROS: readonly IctMacroConfig[] = [
  {
    id: 'ny-am-1',
    name: 'NY AM Macro 1',
    startTime: '09:50',
    endTime: '10:10',
  },
  {
    id: 'ny-am-2',
    name: 'NY AM Macro 2',
    startTime: '10:50',
    endTime: '11:10',
  },
];

export const DEFAULT_SETTINGS: AppSettings = {
  timeframes: {
    M1: { enabled: false, preAlertEnabled: false, preAlertSeconds: 5 },
    M5: { enabled: true, preAlertEnabled: false, preAlertSeconds: 10 },
    M15: { enabled: true, preAlertEnabled: false, preAlertSeconds: 30 },
    H1: { enabled: true, preAlertEnabled: false, preAlertSeconds: 60 },
    H4: { enabled: false, preAlertEnabled: false, preAlertSeconds: 120 },
  },
  soundEnabled: true,
  volume: 0.7,
  soundPreset: 'chime',
  alwaysOnTop: true,
  startWithSystem: false,
  debugMode: false,
  paused: false,
  theme: 'dark',
  showNyClock: true,
  showKillzones: true,
  showMacros: true,
  weekendMode: true,
  killzones: DEFAULT_KILLZONES.map((kz) => ({ ...kz })),
  macros: DEFAULT_MACROS.map((macro) => ({ ...macro })),
};

export const NY_TIMEZONE = 'America/New_York';

export const MACRO_IMMINENT_SECONDS = 10 * 60;

/**
 * Delays up to this threshold still fire the candle-close alert immediately
 * (handles CPU load, minimized throttling, or short event-loop stalls).
 * Delays beyond this threshold are treated as OS sleep/hibernation wakeups
 * and silently recalculate the next candle boundary.
 */
export const MAX_ALERT_GRACE_MS = 15_000;

export const SCHEDULER_MAX_STEP_MS = 250;

export const UI_TICK_INTERVAL_MS = 200;

export const ALERT_DISPLAY_DURATION_MS: Readonly<Record<AlertSeverity, number>> = {
  M1: 5_000,
  M5: 6_500,
  M15: 7_500,
  H1: 9_000,
  H4: 10_500,
};

export const ALERT_ALARM_REPEATS = 4;

export const ALERT_ALARM_INTERVAL_MS = 1_250;

export const PRE_ALERT_DISPLAY_DURATION_MS = 4_000;

export const SETTINGS_STORAGE_KEY = 'candle-alert:settings:v1';

export interface SoundToneNote {
  freq: number;
  durationSec: number;
  delaySec: number;
  gainScale: number;
  wave: OscillatorType;
}

export const SOUND_PRESET_OPTIONS: readonly { id: SoundPreset; label: string }[] = [
  { id: 'chime', label: 'Chime (H1)' },
  { id: 'bell', label: 'Crystal Bell' },
  { id: 'double', label: 'Double Ping' },
  { id: 'radar', label: 'Soft Pulse' },
];

export const SOUND_PRESET_TONES: Readonly<Record<SoundPreset, readonly SoundToneNote[]>> = {
  chime: [
    { freq: 659.25, durationSec: 0.16, delaySec: 0, gainScale: 0.95, wave: 'triangle' },
    { freq: 880, durationSec: 0.16, delaySec: 0.17, gainScale: 1.0, wave: 'triangle' },
    { freq: 1318.5, durationSec: 0.3, delaySec: 0.34, gainScale: 1.0, wave: 'triangle' },
  ],
  bell: [
    { freq: 1046.5, durationSec: 0.42, delaySec: 0, gainScale: 0.95, wave: 'sine' },
    { freq: 1567.98, durationSec: 0.36, delaySec: 0.04, gainScale: 0.65, wave: 'triangle' },
    { freq: 2093.0, durationSec: 0.28, delaySec: 0.22, gainScale: 0.55, wave: 'sine' },
  ],
  double: [
    { freq: 880, durationSec: 0.16, delaySec: 0, gainScale: 0.95, wave: 'triangle' },
    { freq: 1174.66, durationSec: 0.26, delaySec: 0.18, gainScale: 1.0, wave: 'triangle' },
  ],
  radar: [
    { freq: 784, durationSec: 0.12, delaySec: 0, gainScale: 0.9, wave: 'sine' },
    { freq: 784, durationSec: 0.12, delaySec: 0.16, gainScale: 0.95, wave: 'sine' },
    { freq: 1046.5, durationSec: 0.22, delaySec: 0.32, gainScale: 1.0, wave: 'triangle' },
  ],
};

export const PRE_ALERT_TONE = {
  freq: 659.25,
  durationSec: 0.16,
  gainScale: 0.7,
} as const;

/** Spare window height (px) absorbing 1–2px card height shifts when a session state changes. */
export const WIDGET_HEIGHT_SLACK_PX = 4;

/** Window width (px) shared by the widget and Settings views; keep in sync with `tauri.conf.json`. */
export const WINDOW_WIDTH_PX = 264;

/** Window height (px) of the Settings view. */
export const SETTINGS_HEIGHT_PX = 560;

/** Remaining time (ms) at which a countdown row starts its closing effect. */
export const COUNTDOWN_IMMINENT_MS = 15_000;

/** Remaining time (ms) at which the closing effect switches to its final, stronger stage. */
export const COUNTDOWN_FINAL_MS = 5_000;
