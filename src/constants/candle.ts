import type { AlertSeverity, AppSettings, Timeframe } from '../types/candle';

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
  alwaysOnTop: true,
  startWithSystem: false,
  debugMode: false,
  paused: false,
  theme: 'dark',
  showNyClock: true,
};

export const NY_TIMEZONE = 'America/New_York';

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
  M5: 4_500,
  M15: 6_000,
  H1: 8_000,
};

export const PRE_ALERT_DISPLAY_DURATION_MS = 3_500;

export const SETTINGS_STORAGE_KEY = 'candle-alert:settings:v1';

export const ALERT_TONES: Readonly<
  Record<
    AlertSeverity,
    readonly { freq: number; durationSec: number; delaySec: number; gainScale: number }[]
  >
> = {
  M5: [{ freq: 880, durationSec: 0.14, delaySec: 0, gainScale: 0.8 }],
  M15: [
    { freq: 784, durationSec: 0.14, delaySec: 0, gainScale: 0.9 },
    { freq: 1046.5, durationSec: 0.18, delaySec: 0.16, gainScale: 0.95 },
  ],
  H1: [
    { freq: 659.25, durationSec: 0.15, delaySec: 0, gainScale: 0.95 },
    { freq: 880, durationSec: 0.15, delaySec: 0.17, gainScale: 1.0 },
    { freq: 1318.5, durationSec: 0.28, delaySec: 0.34, gainScale: 1.0 },
  ],
};

export const PRE_ALERT_TONE = {
  freq: 523.25,
  durationSec: 0.1,
  gainScale: 0.5,
} as const;
