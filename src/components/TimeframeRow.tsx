import { formatCountdown } from '../lib/candleTime';
import type { CandleBoundary } from '../types/candle';

export interface TimeframeRowProps {
  boundary: CandleBoundary;
  isImminent: boolean;
}

/**
 * Renders a single timeframe label and its MM:SS countdown.
 *
 * @param props - Component props `{ boundary: CandleBoundary, isImminent: boolean }`.
 */
export function TimeframeRow({ boundary, isImminent }: TimeframeRowProps) {
  return (
    <div className={`tf-row ${isImminent ? 'tf-row--imminent' : ''}`}>
      <span className={`tf-label tf-label--${boundary.timeframe.toLowerCase()}`}>
        {boundary.timeframe}
      </span>
      <span className="tf-countdown">{formatCountdown(boundary.remainingMs)}</span>
    </div>
  );
}
