import type {
  AlertSeverity,
  AppSettings,
  IctMacroDefinition,
  IctSessionDefinition,
  SoundPreset,
  Timeframe,
} from '../types/candle';

export const TIMEFRAMES: readonly Timeframe[] = ['M5', 'M15', 'H1'];

export const TIMEFRAME_PERIOD_MS: Readonly<Record<Timeframe, number>> = {
  M5: 5 * 60 * 1000,
  M15: 15 * 60 * 1000,
  H1: 60 * 60 * 1000,
};

export const TIMEFRAME_RANK: Readonly<Record<Timeframe, number>> = {
  M5: 1,
  M15: 2,
  H1: 3,
};

export const DEFAULT_SETTINGS: AppSettings = {
  timeframes: {
    M5: { enabled: true, preAlertEnabled: false, preAlertSeconds: 10 },
    M15: { enabled: true, preAlertEnabled: false, preAlertSeconds: 30 },
    H1: { enabled: true, preAlertEnabled: false, preAlertSeconds: 60 },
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
};

export const NY_TIMEZONE = 'America/New_York';

export const ICT_KILLZONES: readonly IctSessionDefinition[] = [
  {
    id: 'london',
    name: 'London',
    windowLabel: '02:00–05:00',
    startMinutes: 2 * 60,
    endMinutes: 5 * 60,
  },
  {
    id: 'ny-am',
    name: 'NY AM',
    windowLabel: '09:30–11:00',
    startMinutes: 9 * 60 + 30,
    endMinutes: 11 * 60,
  },
  {
    id: 'ny-pm',
    name: 'NY PM',
    windowLabel: '13:30–16:00',
    startMinutes: 13 * 60 + 30,
    endMinutes: 16 * 60,
  },
  {
    id: 'asia',
    name: 'Asia',
    windowLabel: '20:00–00:00',
    startMinutes: 20 * 60,
    endMinutes: 24 * 60,
  },
];

export const MACRO_IMMINENT_SECONDS = 10 * 60;

export const ICT_MACROS: readonly IctMacroDefinition[] = [
  {
    id: 'london-1',
    name: 'London Macro 1',
    windowLabel: '02:33–03:00',
    startMinutes: 2 * 60 + 33,
    endMinutes: 3 * 60,
  },
  {
    id: 'london-2',
    name: 'London Macro 2',
    windowLabel: '04:03–04:30',
    startMinutes: 4 * 60 + 3,
    endMinutes: 4 * 60 + 30,
  },
  {
    id: 'ny-am-1',
    name: 'NY AM Macro 1',
    windowLabel: '08:50–09:10',
    startMinutes: 8 * 60 + 50,
    endMinutes: 9 * 60 + 10,
  },
  {
    id: 'ny-am-2',
    name: 'NY AM Macro 2',
    windowLabel: '09:50–10:10',
    startMinutes: 9 * 60 + 50,
    endMinutes: 10 * 60 + 10,
  },
  {
    id: 'ny-am-3',
    name: 'NY AM Macro 3',
    windowLabel: '10:50–11:10',
    startMinutes: 10 * 60 + 50,
    endMinutes: 11 * 60 + 10,
  },
  {
    id: 'ny-lunch',
    name: 'NY Lunch Macro',
    windowLabel: '11:50–12:10',
    startMinutes: 11 * 60 + 50,
    endMinutes: 12 * 60 + 10,
  },
  {
    id: 'ny-pm-1',
    name: 'NY PM Macro 1',
    windowLabel: '13:10–13:40',
    startMinutes: 13 * 60 + 10,
    endMinutes: 13 * 60 + 40,
  },
  {
    id: 'ny-pm-2',
    name: 'NY PM Macro 2',
    windowLabel: '14:50–15:10',
    startMinutes: 14 * 60 + 50,
    endMinutes: 15 * 60 + 10,
  },
  {
    id: 'ny-close',
    name: 'NY Close Macro',
    windowLabel: '15:15–15:45',
    startMinutes: 15 * 60 + 15,
    endMinutes: 15 * 60 + 45,
  },
];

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
  M5: 6_500,
  M15: 7_500,
  H1: 9_000,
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
