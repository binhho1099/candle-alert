import { COUNTDOWN_FINAL_MS, COUNTDOWN_IMMINENT_MS } from '../constants/candle';
import { formatCountdown } from '../lib/candleTime';
import type { CandleBoundary } from '../types/candle';

export interface TimeframeRowProps {
  boundary: CandleBoundary;
  isImminent: boolean;
}

/**
 * Renders a single timeframe label and its MM:SS countdown, with a per-second pulse
 * and a draining bar while the close is imminent.
 *
 * @param props - Component props `{ boundary: CandleBoundary, isImminent: boolean }`.
 */
export function TimeframeRow({ boundary, isImminent }: TimeframeRowProps) {
  const countdown = formatCountdown(boundary.remainingMs);
  const isFinal = isImminent && boundary.remainingMs <= COUNTDOWN_FINAL_MS;
  const remainingRatio = Math.max(0, Math.min(1, boundary.remainingMs / COUNTDOWN_IMMINENT_MS));

  return (
    <div
      className={`tf-row ${isImminent ? 'tf-row--imminent' : ''} ${isFinal ? 'tf-row--final' : ''}`}
    >
      <span className={`tf-label tf-label--${boundary.timeframe.toLowerCase()}`}>
        {boundary.timeframe}
      </span>
      {/* Keying by the displayed text restarts the pulse exactly when the digits change. */}
      <span key={isImminent ? countdown : 'idle'} className="tf-countdown">
        {countdown}
      </span>
      {isImminent && (
        <span
          className="tf-drain"
          style={{ transform: `scaleX(${remainingRatio})` }}
          aria-hidden="true"
        />
      )}
    </div>
  );
}
