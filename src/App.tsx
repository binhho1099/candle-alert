import { useCallback, useEffect, useRef, useState } from 'react';
import { CandleWidget } from './components/CandleWidget';
import { SettingsPanel } from './components/SettingsPanel';
import {
  ALERT_DISPLAY_DURATION_MS,
  DEFAULT_SETTINGS,
  PRE_ALERT_DISPLAY_DURATION_MS,
  SETTINGS_HEIGHT_PX,
  WIDGET_HEIGHT_SLACK_PX,
  WINDOW_WIDTH_PX,
} from './constants/candle';
import { startAlertAlarm, stopAlertAlarm } from './lib/alertAudio';
import { CandleScheduler } from './lib/candleScheduler';
import { buildAllBoundaries, getLocalTimeZone } from './lib/candleTime';
import {
  closeApp,
  fetchClockDiagnostics,
  isTauriRuntime,
  loadAppSettings,
  minimizeWidget,
  resizeWidgetWindow,
  saveAppSettings,
  subscribeTauriEvents,
} from './lib/tauriBridge';
import type {
  AppSettings,
  CandleAlertEvent,
  ClockDiagnostics,
  SchedulerSnapshot,
} from './types/candle';

/**
 * Builds an initial scheduler snapshot from the current local system clock.
 */
function createInitialSnapshot(): SchedulerSnapshot {
  const nowMs = Date.now();
  const timezone = getLocalTimeZone();
  return {
    nowMs,
    timezone,
    boundaries: buildAllBoundaries(nowMs, timezone),
    lastAlert: null,
    sleepWakeCount: 0,
  };
}

/**
 * Measures the window height needed to show every widget card without scrolling.
 * Font metrics differ per OS (e.g. Segoe UI on Windows), so fixed estimates can fall short.
 *
 * @param root - The `.app-root` element.
 * @param width - Target window width in CSS pixels, applied while measuring so text wraps as it will.
 * @returns Required height in CSS pixels, or 0 when the widget view is not rendered.
 */
function measureWidgetHeight(root: HTMLElement, width: number): number {
  const body = root.querySelector<HTMLElement>('.widget-body');
  if (!body) return 0;

  // scrollHeight never drops below the visible height, so collapse the body to read its content height.
  const { flex, overflow } = body.style;
  const rootWidth = root.style.width;
  root.style.width = `${width}px`;
  body.style.flex = '0 0 0px';
  body.style.overflow = 'hidden';
  const contentHeight = body.scrollHeight;
  body.style.flex = flex;
  body.style.overflow = overflow;
  root.style.width = rootWidth;

  const bodyTop = body.getBoundingClientRect().top - root.getBoundingClientRect().top;
  const borderBottom = parseFloat(getComputedStyle(root).borderBottomWidth);
  return Math.ceil(bodyTop + contentHeight + borderBottom);
}

/**
 * Root application component coordinating the floating widget, settings panel,
 * alert banner lifecycle, sound playback, and Rust/TS scheduler synchronization.
 */
export function App() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [snapshot, setSnapshot] = useState<SchedulerSnapshot>(createInitialSnapshot);
  const [activeAlert, setActiveAlert] = useState<CandleAlertEvent | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [diagnostics, setDiagnostics] = useState<ClockDiagnostics>(() => ({
    systemTimeMs: Date.now(),
    timezone: getLocalTimeZone(),
    ntpSynced: null,
    statusLabel: 'Running',
    warning: null,
  }));

  const rootRef = useRef<HTMLElement | null>(null);
  const settingsRef = useRef<AppSettings>(settings);
  const alertTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const browserSchedulerRef = useRef<CandleScheduler | null>(null);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const dismissAlert = useCallback(() => {
    if (alertTimerRef.current !== null) {
      clearTimeout(alertTimerRef.current);
      alertTimerRef.current = null;
    }
    stopAlertAlarm();
    setActiveAlert(null);
  }, []);

  const triggerAlertUi = useCallback((event: CandleAlertEvent) => {
    setActiveAlert(event);
    setSnapshot((prev) => ({
      ...prev,
      lastAlert: event.kind === 'close' ? event : prev.lastAlert,
    }));

    const currentSettings = settingsRef.current;
    if (currentSettings.soundEnabled) {
      startAlertAlarm(event.kind, currentSettings.soundPreset, currentSettings.volume);
    }

    if (alertTimerRef.current !== null) {
      clearTimeout(alertTimerRef.current);
    }
    const durationMs =
      event.kind === 'pre-alert'
        ? PRE_ALERT_DISPLAY_DURATION_MS
        : ALERT_DISPLAY_DURATION_MS[event.severity];

    alertTimerRef.current = setTimeout(() => {
      stopAlertAlarm();
      setActiveAlert(null);
      alertTimerRef.current = null;
    }, durationMs);
  }, []);

  useEffect(() => {
    let active = true;

    loadAppSettings()
      .then((loaded) => {
        if (!active) return;
        setSettings(loaded);
        if (browserSchedulerRef.current) {
          browserSchedulerRef.current.updateSettings(loaded);
        }
      })
      .catch(() => {
        // Keep defaults if initial load fails.
      });

    fetchClockDiagnostics()
      .then((diag) => {
        if (active) setDiagnostics(diag);
      })
      .catch(() => {
        // Ignore diagnostics failure on startup.
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (isTauriRuntime()) {
      let unlisten: (() => void) | null = null;
      let cancelled = false;

      subscribeTauriEvents({
        onAlert: (ev) => triggerAlertUi(ev),
        onTick: (snap) => setSnapshot(snap),
        onOpenSettings: () => setShowSettings(true),
        onSettingsChanged: (updated) => setSettings(updated),
      })
        .then((fn) => {
          if (cancelled) {
            fn();
          } else {
            unlisten = fn;
          }
        })
        .catch(() => {
          // Ignore listener registration errors.
        });

      return () => {
        cancelled = true;
        if (unlisten) unlisten();
      };
    }

    const scheduler = new CandleScheduler({
      settings: settingsRef.current,
      callbacks: {
        onAlert: (ev) => triggerAlertUi(ev),
        onTick: (snap) => setSnapshot(snap),
      },
    });
    browserSchedulerRef.current = scheduler;
    scheduler.start();

    return () => {
      scheduler.stop();
      browserSchedulerRef.current = null;
    };
  }, [triggerAlertUi]);

  useEffect(() => {
    return () => {
      stopAlertAlarm();
      if (alertTimerRef.current !== null) {
        clearTimeout(alertTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    if (showSettings) {
      resizeWidgetWindow(WINDOW_WIDTH_PX, SETTINGS_HEIGHT_PX).catch(() => {});
      return;
    }

    const enabledCount = Object.values(settings.timeframes).filter((tf) => tf.enabled).length;
    const extraTfHeight = Math.max(0, enabledCount - 3) * 22;

    let height = 132 + extraTfHeight;
    if (settings.showNyClock) height += 42;
    if (settings.showKillzones) height += 76;
    if (settings.showMacros) height += 76;
    if (settings.debugMode) height += 156;

    // Prefer the real content height; the estimate above is only a fallback.
    const measured = rootRef.current ? measureWidgetHeight(rootRef.current, WINDOW_WIDTH_PX) : 0;
    if (measured > 0) height = measured + WIDGET_HEIGHT_SLACK_PX;

    resizeWidgetWindow(WINDOW_WIDTH_PX, height).catch(() => {});
  }, [
    showSettings,
    settings.debugMode,
    settings.showNyClock,
    settings.showKillzones,
    settings.showMacros,
    settings.timeframes,
  ]);

  useEffect(() => {
    if (!showSettings) return;
    fetchClockDiagnostics()
      .then((diag) => setDiagnostics(diag))
      .catch(() => {});
  }, [showSettings]);

  /**
   * Applies and persists updated application settings, rolling back on error.
   *
   * @param nextSettings - Updated application settings object.
   */
  function applySettings(nextSettings: AppSettings): void {
    const previous = settingsRef.current;
    setSettings(nextSettings);
    setSaveError(null);

    if (browserSchedulerRef.current) {
      browserSchedulerRef.current.updateSettings(nextSettings);
    }

    saveAppSettings(nextSettings).catch((err: unknown) => {
      setSettings(previous);
      if (browserSchedulerRef.current) {
        browserSchedulerRef.current.updateSettings(previous);
      }
      const message = err instanceof Error ? err.message : 'Failed to save settings';
      setSaveError(message);
    });
  }

  /**
   * Minimizes the floating widget to the OS Dock/Taskbar.
   */
  function minimizeWindow(): void {
    minimizeWidget().catch(() => {});
  }

  /**
   * Closes and exits the application.
   */
  function exitApp(): void {
    closeApp().catch(() => {});
  }

  /**
   * Toggles between dark and light theme modes and persists the preference.
   */
  function toggleTheme(): void {
    const nextTheme = settingsRef.current.theme === 'dark' ? 'light' : 'dark';
    applySettings({ ...settingsRef.current, theme: nextTheme });
  }

  const isCloseAlerting = activeAlert !== null && activeAlert.kind === 'close';
  const alertRootClass = isCloseAlerting
    ? `app-root--alerting app-root--alert-${activeAlert.severity.toLowerCase()}`
    : '';

  return (
    <main ref={rootRef} className={`app-root ${alertRootClass}`} data-theme={settings.theme}>
      {saveError && (
        <div className="error-toast" role="alert">
          {saveError}
        </div>
      )}

      {showSettings ? (
        <SettingsPanel
          settings={settings}
          diagnostics={diagnostics}
          nowMs={snapshot.nowMs}
          onChange={applySettings}
          onClose={() => setShowSettings(false)}
          onMinimizeWidget={minimizeWindow}
          onCloseApp={exitApp}
        />
      ) : (
        <CandleWidget
          snapshot={snapshot}
          settings={settings}
          activeAlert={activeAlert}
          onDismissAlert={dismissAlert}
          onOpenSettings={() => setShowSettings(true)}
          onMinimizeWidget={minimizeWindow}
          onCloseApp={exitApp}
          onToggleTheme={toggleTheme}
        />
      )}
    </main>
  );
}
