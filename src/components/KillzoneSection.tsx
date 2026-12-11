import { formatSessionDuration, getIctKillzoneStatus } from '../lib/ictSessions';

export interface KillzoneSectionProps {
  nowMs: number;
}

/**
 * Framed ICT Killzone / Session card showing the active New York session and its remaining
 * duration, or an "Off Session" state with countdown to the upcoming session.
 *
 * @param props - Component props `{ nowMs }`.
 */
export function KillzoneSection({ nowMs }: KillzoneSectionProps) {
  const status = getIctKillzoneStatus(nowMs);
  const nextStartLabel = status.nextSession.windowLabel.split('–')[0];

  if (status.activeSession) {
    const toneClass = `kz-tone--${status.activeSession.id}`;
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

        <div className="kz-next-row">
          <span className="kz-next-label">
            Next: {status.nextSession.name} ({nextStartLabel})
          </span>
        </div>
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

      <div className="kz-next-row">
        <span className="kz-next-label">
          Next: {status.nextSession.name} ({nextStartLabel})
        </span>
        <span className="kz-next-eta">in {formatSessionDuration(status.nextStartsInSeconds)}</span>
      </div>
    </section>
  );
}
