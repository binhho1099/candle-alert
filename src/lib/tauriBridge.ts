import {
  DEFAULT_SETTINGS,
  KILLZONE_NAME_MAX_LENGTH,
  MACRO_NAME_MAX_LENGTH,
  MAX_CUSTOM_KILLZONES,
  MAX_CUSTOM_MACROS,
  SETTINGS_STORAGE_KEY,
} from '../constants/candle';
import type {
  AppSettings,
  CandleAlertEvent,
  ClockDiagnostics,
  IctKillzoneConfig,
  IctMacroConfig,
  SchedulerSnapshot,
} from '../types/candle';
import { getLocalTimeZone } from './candleTime';
import { isKillzoneTone, parseTimeToMinutes } from './ictSessions';

/**
 * Checks whether the frontend is running inside a Tauri desktop runtime.
 */
export function isTauriRuntime(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean((window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__)
  );
}

/**
 * Loads persisted application settings from Tauri backend or localStorage fallback.
 */
export async function loadAppSettings(): Promise<AppSettings> {
  if (isTauriRuntime()) {
    const { invoke } = await import('@tauri-apps/api/core');
    const loaded = await invoke<Partial<AppSettings>>('get_settings');
    return mergeSettings(loaded);
  }

  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return cloneDefaultSettings();
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return mergeSettings(parsed);
  } catch {
    return cloneDefaultSettings();
  }
}

/**
 * Saves application settings to Tauri backend (syncing scheduler, always-on-top,
 * autostart, and disk config) or localStorage fallback in browser mode.
 *
 * @param settings - Full application settings object to persist.
 */
export async function saveAppSettings(settings: AppSettings): Promise<void> {
  if (isTauriRuntime()) {
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('save_settings', { settings });
    return;
  }

  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors in browser preview.
  }
}

/**
 * Reads system clock and NTP synchronization diagnostics from Tauri or browser fallback.
 */
export async function fetchClockDiagnostics(): Promise<ClockDiagnostics> {
  if (isTauriRuntime()) {
    const { invoke } = await import('@tauri-apps/api/core');
    return invoke<ClockDiagnostics>('get_clock_diagnostics');
  }

  return {
    systemTimeMs: Date.now(),
    timezone: getLocalTimeZone(),
    ntpSynced: null,
    statusLabel: 'Running (Browser preview)',
    warning: null,
  };
}

/**
 * Starts native OS window dragging when running inside Tauri.
 */
export async function startNativeDrag(): Promise<void> {
  if (!isTauriRuntime()) return;
  const { getCurrentWindow } = await import('@tauri-apps/api/window');
  await getCurrentWindow().startDragging();
}

/**
 * Minimizes the widget window to the OS Dock/Taskbar when running inside Tauri.
 */
export async function minimizeWidget(): Promise<void> {
  if (!isTauriRuntime()) return;
  const { invoke } = await import('@tauri-apps/api/core');
  await invoke('minimize_widget');
}

/**
 * Exits the Candle Alert desktop application cleanly when running inside Tauri.
 */
export async function closeApp(): Promise<void> {
  if (!isTauriRuntime()) return;
  const { invoke } = await import('@tauri-apps/api/core');
  await invoke('quit_app');
}

/**
 * Resizes the Tauri window smoothly when toggling between compact widget and Settings/Debug views.
 *
 * @param width - Desired logical window width in pixels.
 * @param height - Desired logical window height in pixels.
 */
export async function resizeWidgetWindow(width: number, height: number): Promise<void> {
  if (!isTauriRuntime()) return;
  const { invoke } = await import('@tauri-apps/api/core');
  await invoke('resize_widget', { width, height });
}

/**
 * Subscribes to Rust backend scheduler events and tray menu actions when running in Tauri.
 * Returns an async cleanup function.
 *
 * @param handlers - Event listeners `{ onAlert, onTick, onOpenSettings, onSettingsChanged }`.
 */
export async function subscribeTauriEvents(handlers: {
  onAlert: (event: CandleAlertEvent) => void;
  onTick: (snapshot: SchedulerSnapshot) => void;
  onOpenSettings: () => void;
  onSettingsChanged: (settings: AppSettings) => void;
}): Promise<() => void> {
  if (!isTauriRuntime()) {
    return () => {};
  }

  const { listen } = await import('@tauri-apps/api/event');
  const unlistenAlert = await listen<CandleAlertEvent>('candle-alert', (ev) => {
    handlers.onAlert(ev.payload);
  });
  const unlistenTick = await listen<SchedulerSnapshot>('candle-tick', (ev) => {
    handlers.onTick(ev.payload);
  });
  const unlistenSettingsOpen = await listen('tray-open-settings', () => {
    handlers.onOpenSettings();
  });
  const unlistenSettingsSync = await listen<AppSettings>('settings-updated', (ev) => {
    handlers.onSettingsChanged(ev.payload);
  });

  return () => {
    unlistenAlert();
    unlistenTick();
    unlistenSettingsOpen();
    unlistenSettingsSync();
  };
}

/**
 * Returns a fresh deep copy of `DEFAULT_SETTINGS`.
 */
function cloneDefaultSettings(): AppSettings {
  return {
    ...DEFAULT_SETTINGS,
    timeframes: {
      M1: { ...DEFAULT_SETTINGS.timeframes.M1 },
      M5: { ...DEFAULT_SETTINGS.timeframes.M5 },
      M15: { ...DEFAULT_SETTINGS.timeframes.M15 },
      H1: { ...DEFAULT_SETTINGS.timeframes.H1 },
      H4: { ...DEFAULT_SETTINGS.timeframes.H4 },
    },
    killzones: DEFAULT_SETTINGS.killzones.map((kz) => ({ ...kz })),
    macros: DEFAULT_SETTINGS.macros.map((macro) => ({ ...macro })),
  };
}

/**
 * Sanitizes persisted custom killzone items, enforcing count, name length, tone, and valid NY times.
 *
 * @param items - Raw killzone array loaded from persisted settings.
 */
function sanitizeKillzones(items: unknown): IctKillzoneConfig[] | null {
  if (!Array.isArray(items)) return null;
  const result: IctKillzoneConfig[] = [];

  for (let i = 0; i < items.length && result.length < MAX_CUSTOM_KILLZONES; i += 1) {
    const raw = items[i] as Partial<IctKillzoneConfig> | null;
    if (!raw || typeof raw !== 'object') continue;
    const name =
      typeof raw.name === 'string' ? raw.name.trim().slice(0, KILLZONE_NAME_MAX_LENGTH) : '';
    const startTime = typeof raw.startTime === 'string' ? raw.startTime.trim() : '';
    const endTime = typeof raw.endTime === 'string' ? raw.endTime.trim() : '';
    const startMin = parseTimeToMinutes(startTime);
    const endMin = parseTimeToMinutes(endTime);
    if (!name || startMin === null || endMin === null || startMin === endMin) continue;

    result.push({
      id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `kz-${i + 1}`,
      name,
      startTime,
      endTime,
      tone: isKillzoneTone(raw.tone) ? raw.tone : 'ny-am',
      enabled: raw.enabled !== false,
    });
  }

  return result;
}

/**
 * Sanitizes persisted custom macro items, enforcing count, name length, and valid NY times.
 *
 * @param items - Raw macro array loaded from persisted settings.
 */
function sanitizeMacros(items: unknown): IctMacroConfig[] | null {
  if (!Array.isArray(items)) return null;
  const result: IctMacroConfig[] = [];

  for (let i = 0; i < items.length && result.length < MAX_CUSTOM_MACROS; i += 1) {
    const raw = items[i] as Partial<IctMacroConfig> | null;
    if (!raw || typeof raw !== 'object') continue;
    const name = typeof raw.name === 'string' ? raw.name.trim().slice(0, MACRO_NAME_MAX_LENGTH) : '';
    const startTime = typeof raw.startTime === 'string' ? raw.startTime.trim() : '';
    const endTime = typeof raw.endTime === 'string' ? raw.endTime.trim() : '';
    const startMin = parseTimeToMinutes(startTime);
    const endMin = parseTimeToMinutes(endTime);
    if (!name || startMin === null || endMin === null || endMin <= startMin) continue;

    result.push({
      id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `macro-${i + 1}`,
      name,
      startTime,
      endTime,
    });
  }

  return result;
}

/**
 * Safely merges partial persisted settings with defaults so missing keys never break UI.
 *
 * @param partial - Partial settings object loaded from storage.
 */
function mergeSettings(partial: Partial<AppSettings>): AppSettings {
  const base = cloneDefaultSettings();
  const sanitizedKillzones = sanitizeKillzones(partial.killzones);
  const sanitizedMacros = sanitizeMacros(partial.macros);
  return {
    ...base,
    ...partial,
    timeframes: {
      M1: { ...base.timeframes.M1, ...(partial.timeframes?.M1 ?? {}) },
      M5: { ...base.timeframes.M5, ...(partial.timeframes?.M5 ?? {}) },
      M15: { ...base.timeframes.M15, ...(partial.timeframes?.M15 ?? {}) },
      H1: { ...base.timeframes.H1, ...(partial.timeframes?.H1 ?? {}) },
      H4: { ...base.timeframes.H4, ...(partial.timeframes?.H4 ?? {}) },
    },
    killzones: sanitizedKillzones !== null ? sanitizedKillzones : base.killzones,
    macros: sanitizedMacros !== null ? sanitizedMacros : base.macros,
  };
}
