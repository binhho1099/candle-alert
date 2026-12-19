export type Timeframe = 'M1' | 'M5' | 'M15' | 'H1' | 'H4';

export type AlertSeverity = Timeframe;

export type AlertKind = 'close' | 'pre-alert';

export type ThemeMode = 'dark' | 'light';

export type SoundPreset = 'chime' | 'bell' | 'double' | 'radar';

export interface TimeframeSettings {
  enabled: boolean;
  preAlertEnabled: boolean;
  preAlertSeconds: number;
}

export type KillzoneTone = 'asia' | 'london' | 'ny-am' | 'ny-pm';

export interface IctKillzoneConfig {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  tone: KillzoneTone;
  enabled: boolean;
}

export interface IctMacroConfig {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
}

export interface AppSettings {
  timeframes: Record<Timeframe, TimeframeSettings>;
  soundEnabled: boolean;
  volume: number;
  soundPreset: SoundPreset;
  alwaysOnTop: boolean;
  startWithSystem: boolean;
  debugMode: boolean;
  paused: boolean;
  theme: ThemeMode;
  showNyClock: boolean;
  showKillzones: boolean;
  showMacros: boolean;
  weekendMode: boolean;
  killzones: IctKillzoneConfig[];
  macros: IctMacroConfig[];
}

export interface NewYorkClockInfo {
  timeText: string;
  zoneAbbr: string;
}

export interface MarketWeekendStatus {
  isWeekendClosed: boolean;
  opensInSeconds: number | null;
  reopenLabel: string;
}

export interface IctSessionDefinition {
  id: string;
  name: string;
  windowLabel: string;
  startMinutes: number;
  endMinutes: number;
  tone: KillzoneTone;
  wrapsMidnight: boolean;
}

export interface IctKillzoneStatus {
  activeSession: IctSessionDefinition | null;
  remainingSeconds: number | null;
  nextSession: IctSessionDefinition | null;
  nextStartsInSeconds: number | null;
}

export interface IctMacroDefinition {
  id: string;
  name: string;
  windowLabel: string;
  startMinutes: number;
  endMinutes: number;
}

export interface IctMacroStatus {
  activeMacro: IctMacroDefinition | null;
  remainingSeconds: number | null;
  nextMacro: IctMacroDefinition | null;
  nextStartsInSeconds: number | null;
  isImminent: boolean;
}

export interface CandleBoundary {
  timeframe: Timeframe;
  nextCloseMs: number;
  remainingMs: number;
}

export interface CandleAlertEvent {
  id: string;
  kind: AlertKind;
  timeframes: Timeframe[];
  severity: AlertSeverity;
  expectedCloseMs: number;
  actualTriggerMs: number;
  driftMs: number;
  secondsBeforeClose?: number;
}

export interface ClockDiagnostics {
  systemTimeMs: number;
  timezone: string;
  ntpSynced: boolean | null;
  statusLabel: string;
  warning: string | null;
}

export interface SchedulerSnapshot {
  nowMs: number;
  timezone: string;
  boundaries: Record<Timeframe, CandleBoundary>;
  lastAlert: CandleAlertEvent | null;
  sleepWakeCount: number;
}

export interface WindowBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}
