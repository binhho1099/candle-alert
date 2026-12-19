import {
  formatCompactDuration,
  formatSessionDuration,
  formatWeekendDuration,
  getIctMacroStatus,
  getMarketWeekendStatus,
} from '../lib/ictSessions';
import type { IctMacroConfig } from '../types/candle';

export interface MacroSectionProps {
  nowMs: number;
  macros: readonly IctMacroConfig[];
  weekendMode: boolean;
}

/**
 * Framed ICT Macro Window card showing the active custom/default window
 * in New York time (`America/New_York`), an upcoming countdown, or a weekend market-closed state.
 *
 * @param props - Component props `{ nowMs, macros, weekendMode }`.
 */
export function MacroSection({ nowMs, macros, weekendMode }: MacroSectionProps) {
  const weekend = weekendMode ? getMarketWeekendStatus(nowMs) : null;
  if (weekend && weekend.isWeekendClosed) {
    return (
      <section className="widget-card macro-card macro-card--wait" aria-label="ICT Macro Window">
        <div className="widget-card-header">
          <span className="widget-card-label">MACRO</span>
          <span className="kz-badge kz-badge--weekend">WEEKEND</span>
        </div>
        <div className="kz-main-row">
          <span className="kz-name kz-name--off">Market Closed</span>
        </div>
        {weekend.opensInSeconds !== null && (
          <div className="kz-next-row">
            <span className="kz-next-label">Opens {weekend.reopenLabel}</span>
            <span className="kz-next-eta">in {formatWeekendDuration(weekend.opensInSeconds)}</span>
          </div>
        )}
      </section>
    );
  }

  const status = getIctMacroStatus(nowMs, macros);

  if (!status.activeMacro && !status.nextMacro) {
    return (
      <section className="widget-card macro-card macro-card--wait" aria-label="ICT Macro Window">
        <div className="widget-card-header">
          <span className="widget-card-label">MACRO</span>
          <span className="macro-badge macro-badge--wait">EMPTY</span>
        </div>
        <div className="kz-main-row">
          <span className="kz-name kz-name--off">No Macros Configured</span>
        </div>
        <div className="kz-next-row">
          <span className="kz-next-label">Add up to 5 NY macros in Settings</span>
        </div>
      </section>
    );
  }

  const nextStartLabel = status.nextMacro ? status.nextMacro.windowLabel.split('–')[0] : '';

  if (status.activeMacro) {
    return (
      <section className="widget-card macro-card macro-card--active" aria-label="ICT Macro Window">
        <div className="widget-card-header">
          <span className="widget-card-label">MACRO</span>
          <span className="macro-badge macro-badge--active">ACTIVE</span>
        </div>

        <div className="kz-main-row">
          <div className="kz-name-wrap">
            <span className="kz-name macro-name--active">{status.activeMacro.name}</span>
            <span className="kz-window">{status.activeMacro.windowLabel}</span>
          </div>
          <span className="kz-countdown">
            {formatCompactDuration(status.remainingSeconds ?? 0)}
          </span>
        </div>

        {status.nextMacro && (
          <div className="kz-next-row">
            <span className="kz-next-label">
              Next: {status.nextMacro.name} ({nextStartLabel})
            </span>
          </div>
        )}
      </section>
    );
  }

  return (
    <section
      className={`widget-card macro-card ${status.isImminent ? 'macro-card--soon' : 'macro-card--wait'}`}
      aria-label="ICT Macro Window"
    >
      <div className="widget-card-header">
        <span className="widget-card-label">MACRO</span>
        <span className={`macro-badge ${status.isImminent ? 'macro-badge--soon' : 'macro-badge--wait'}`}>
          {status.isImminent ? 'SOON' : 'WAIT'}
        </span>
      </div>

      <div className="kz-main-row">
        <span className={`kz-name ${status.isImminent ? 'macro-name--soon' : 'kz-name--off'}`}>
          {status.isImminent ? 'Starting Soon' : 'No Active Macro'}
        </span>
      </div>

      {status.nextMacro && status.nextStartsInSeconds !== null && (
        <div className="kz-next-row">
          <span className="kz-next-label">
            Next: {status.nextMacro.name} ({nextStartLabel})
          </span>
          <span className="kz-next-eta">in {formatSessionDuration(status.nextStartsInSeconds)}</span>
        </div>
      )}
    </section>
  );
}
