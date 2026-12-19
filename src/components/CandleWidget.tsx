import type { MouseEvent } from 'react';
import { TIMEFRAMES } from '../constants/candle';
import { startNativeDrag } from '../lib/tauriBridge';
import type { AppSettings, CandleAlertEvent, SchedulerSnapshot } from '../types/candle';
import { AlertBanner } from './AlertBanner';
import { DebugOverlay } from './DebugOverlay';
import { KillzoneSection } from './KillzoneSection';
import { MacroSection } from './MacroSection';
import { NyClockSection } from './NyClockSection';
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
          <button
            type="button"
            className="icon-btn"
            onClick={onToggleTheme}
            title={settings.theme === 'dark' ? 'Switch to Light mode' : 'Switch to Dark mode'}
            aria-label={settings.theme === 'dark' ? 'Switch to Light mode' : 'Switch to Dark mode'}
          >
            {settings.theme === 'dark' ? '☀' : '☾'}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={onOpenSettings}
            title="Settings"
            aria-label="Open settings"
          >
            ⚙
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

          {activeAlert ? (
            <AlertBanner alert={activeAlert} onDismiss={onDismissAlert} />
          ) : enabledTimeframes.length === 0 ? (
            <div className="empty-state">No timeframes enabled</div>
          ) : (
            <div className="tf-list">
              {enabledTimeframes.map((tf) => {
                const boundary = snapshot.boundaries[tf];
                const isImminent = boundary.remainingMs <= 10_000 && !settings.paused;
                return <TimeframeRow key={tf} boundary={boundary} isImminent={isImminent} />;
              })}
            </div>
          )}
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
