import {
  formatCompactDuration,
  formatSessionDuration,
  getIctMacroStatus,
} from '../lib/ictSessions';

export interface MacroSectionProps {
  nowMs: number;
}

/**
 * Framed ICT Macro Window card showing the active 20-30 minute algorithmic window
 * in New York time (`America/New_York`), or an upcoming countdown with imminent highlight.
 *
 * @param props - Component props `{ nowMs }`.
 */
export function MacroSection({ nowMs }: MacroSectionProps) {
  const status = getIctMacroStatus(nowMs);
  const nextStartLabel = status.nextMacro.windowLabel.split('–')[0];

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

        <div className="kz-next-row">
          <span className="kz-next-label">
            Next: {status.nextMacro.name} ({nextStartLabel})
          </span>
        </div>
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

      <div className="kz-next-row">
        <span className="kz-next-label">
          Next: {status.nextMacro.name} ({nextStartLabel})
        </span>
        <span className="kz-next-eta">in {formatSessionDuration(status.nextStartsInSeconds)}</span>
      </div>
    </section>
  );
}
