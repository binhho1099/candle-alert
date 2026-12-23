import type { MouseEvent } from 'react';
import { COUNTDOWN_IMMINENT_MS, TIMEFRAMES } from '../constants/candle';
import { startNativeDrag } from '../lib/tauriBridge';
import type { AppSettings, CandleAlertEvent, SchedulerSnapshot } from '../types/candle';
import { AlertBanner } from './AlertBanner';
import { DebugOverlay } from './DebugOverlay';
import { KillzoneSection } from './KillzoneSection';
import { MacroSection } from './MacroSection';
import { NyClockSection } from './NyClockSection';
import { ThemeSkySwitch } from './ThemeSkySwitch';
import { TimeframeRow } from './TimeframeRow';

export interface CandleWidgetProps {
  snapshot: SchedulerSnapshot;
  settings: AppSettings;
  activeAlert: CandleAlertEvent | null;
  onDismissAlert: () => void;
  onOpenSettings: () => void;
  onMinimizeWidget: () => void;
  onCloseApp: () => void;
  onToggleTheme: () => void;
}

/**
 * Compact, always-on-top, draggable floating widget showing M5/M15/H1 countdowns
 * and switching to the animated alert view when a candle closes.
 *
 * @param props - Widget props `{ snapshot, settings, activeAlert, onDismissAlert, onOpenSettings, onMinimizeWidget, onCloseApp, onToggleTheme }`.
 */
export function CandleWidget({
  snapshot,
  settings,
  activeAlert,
  onDismissAlert,
  onOpenSettings,
  onMinimizeWidget,
  onCloseApp,
  onToggleTheme,
}: CandleWidgetProps) {
  const enabledTimeframes = TIMEFRAMES.filter((tf) => settings.timeframes[tf].enabled);

  /**
   * Starts native window drag when pressing the widget header bar.
   *
   * @param event - React mouse down event on the header.
   */
  function beginDrag(event: MouseEvent<HTMLDivElement>): void {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest('button')) return;
    startNativeDrag().catch(() => {
      // No-op in browser preview.
    });
  }

  return (
    <div className="widget-shell">
      <div className="widget-header" data-tauri-drag-region onMouseDown={beginDrag}>
        <span className="widget-title" data-tauri-drag-region>
          {settings.paused ? 'Paused' : 'Candle Alert'}
        </span>
        <div className="widget-actions">
          <ThemeSkySwitch theme={settings.theme} onToggle={onToggleTheme} size="sm" />
          <button
            type="button"
            className="icon-btn icon-btn--settings"
            onClick={onOpenSettings}
            title="Settings"
            aria-label="Open settings"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="header-svg-icon"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
            </svg>
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={onMinimizeWidget}
            title="Minimize"
            aria-label="Minimize window"
          >
            –
          </button>
          <button
            type="button"
            className="icon-btn icon-btn--close"
            onClick={onCloseApp}
            title="Close app"
            aria-label="Close app"
          >
            ✕
          </button>
        </div>
      </div>

      <div className="widget-body">
        {settings.showNyClock && <NyClockSection nowMs={snapshot.nowMs} />}
        {settings.showKillzones && (
          <KillzoneSection
            nowMs={snapshot.nowMs}
            killzones={settings.killzones}
            weekendMode={settings.weekendMode}
          />
        )}
        {settings.showMacros && (
          <MacroSection
            nowMs={snapshot.nowMs}
            macros={settings.macros}
            weekendMode={settings.weekendMode}
          />
        )}

        <section className="widget-card candle-card" aria-label="Candle Countdowns">
          <div className="widget-card-header">
            <span className="widget-card-label">CANDLES</span>
            {settings.paused && <span className="paused-badge">PAUSED</span>}
          </div>

          {/* The countdown list stays mounted (hidden) during alerts so the card keeps its size. */}
          <div className="candle-stage">
            {enabledTimeframes.length === 0 ? (
              !activeAlert && <div className="empty-state">No timeframes enabled</div>
            ) : (
              <div
                className={`tf-list ${activeAlert ? 'tf-list--hidden' : ''}`}
                aria-hidden={activeAlert !== null}
              >
                {enabledTimeframes.map((tf) => {
                  const boundary = snapshot.boundaries[tf];
                  const isImminent = boundary.remainingMs <= COUNTDOWN_IMMINENT_MS && !settings.paused;
                  return <TimeframeRow key={tf} boundary={boundary} isImminent={isImminent} />;
                })}
              </div>
            )}
            {activeAlert && <AlertBanner alert={activeAlert} onDismiss={onDismissAlert} />}
          </div>
        </section>

        {settings.debugMode && (
          <section className="widget-card debug-card" aria-label="Accuracy Debug">
            <DebugOverlay snapshot={snapshot} settings={settings} />
          </section>
        )}
      </div>
    </div>
  );
}
