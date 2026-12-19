import {
  formatSessionDuration,
  formatWeekendDuration,
  getIctKillzoneStatus,
  getMarketWeekendStatus,
} from '../lib/ictSessions';
import type { IctKillzoneConfig } from '../types/candle';

export interface KillzoneSectionProps {
  nowMs: number;
  killzones: readonly IctKillzoneConfig[];
  weekendMode: boolean;
}

/**
 * Framed ICT Killzone / Session card showing the active New York session and its remaining
 * duration, an "Off Session" countdown, or a "Market Closed" weekend state (Fri 17:00 - Sun 18:00 NY).
 *
 * @param props - Component props `{ nowMs, killzones, weekendMode }`.
 */
export function KillzoneSection({ nowMs, killzones, weekendMode }: KillzoneSectionProps) {
  const weekend = weekendMode ? getMarketWeekendStatus(nowMs) : null;
  if (weekend && weekend.isWeekendClosed) {
    return (
      <section className="widget-card killzone-card killzone-card--off" aria-label="ICT Killzone Status">
        <div className="widget-card-header">
          <span className="widget-card-label">KILLZONE</span>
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

  const status = getIctKillzoneStatus(nowMs, killzones);

  if (!status.activeSession && !status.nextSession) {
    return (
      <section className="widget-card killzone-card killzone-card--off" aria-label="ICT Killzone Status">
        <div className="widget-card-header">
          <span className="widget-card-label">KILLZONE</span>
          <span className="kz-badge kz-badge--off">EMPTY</span>
        </div>

        <div className="kz-main-row">
          <span className="kz-name kz-name--off">No Killzones Configured</span>
        </div>

        <div className="kz-next-row">
          <span className="kz-next-label">Add up to 6 NY killzones in Settings</span>
        </div>
      </section>
    );
  }

  const nextStartLabel = status.nextSession ? status.nextSession.windowLabel.split('–')[0] : '';

  if (status.activeSession) {
    const toneClass = `kz-tone--${status.activeSession.tone}`;
    const remainingText = formatSessionDuration(status.remainingSeconds ?? 0);

    return (
      <section
        className={`widget-card killzone-card killzone-card--active ${toneClass}`}
        aria-label="ICT Killzone Status"
      >
        <div className="widget-card-header">
          <span className="widget-card-label">KILLZONE</span>
          <span className="kz-badge kz-badge--live">LIVE</span>
        </div>

        <div className="kz-main-row">
          <div className="kz-name-wrap">
            <span className="kz-name kz-name--live">{status.activeSession.name}</span>
            <span className="kz-window">{status.activeSession.windowLabel}</span>
          </div>
          <span className="kz-countdown">{remainingText}</span>
        </div>

        {status.nextSession && (
          <div className="kz-next-row">
            <span className="kz-next-label">
              Next: {status.nextSession.name} ({nextStartLabel})
            </span>
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="widget-card killzone-card killzone-card--off" aria-label="ICT Killzone Status">
      <div className="widget-card-header">
        <span className="widget-card-label">KILLZONE</span>
        <span className="kz-badge kz-badge--off">OFF SESSION</span>
      </div>

      <div className="kz-main-row">
        <span className="kz-name kz-name--off">Off Session</span>
      </div>

      {status.nextSession && status.nextStartsInSeconds !== null && (
        <div className="kz-next-row">
          <span className="kz-next-label">
            Next: {status.nextSession.name} ({nextStartLabel})
          </span>
          <span className="kz-next-eta">in {formatSessionDuration(status.nextStartsInSeconds)}</span>
        </div>
      )}
    </section>
  );
}
