import { formatNewYorkClock } from '../lib/candleTime';

export interface NyClockSectionProps {
  nowMs: number;
}

/**
 * Compact framed New York wall-clock card (`America/New_York`) with automatic EST/EDT badge
 * for ICT time-based trading workflows.
 *
 * @param props - Component props `{ nowMs }`.
 */
export function NyClockSection({ nowMs }: NyClockSectionProps) {
  const { timeText, zoneAbbr } = formatNewYorkClock(nowMs);

  return (
    <section className="widget-card ny-clock-card" aria-label="New York Clock">
      <div className="ny-clock-meta">
        <span className="widget-card-label">NY TIME</span>
        <span className="ny-zone-badge">{zoneAbbr}</span>
      </div>
      <span className="ny-clock-time">{timeText}</span>
    </section>
  );
}
