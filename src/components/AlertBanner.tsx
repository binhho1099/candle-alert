import type { CandleAlertEvent } from '../types/candle';

export interface AlertBannerProps {
  alert: CandleAlertEvent;
  onDismiss: () => void;
}

/**
 * Displays a visual candle-close or pre-alert notification inside the widget.
 * Combines simultaneous timeframe closes into one banner with severity styling.
 *
 * @param props - Component props `{ alert: CandleAlertEvent, onDismiss: () => void }`.
 */
export function AlertBanner({ alert, onDismiss }: AlertBannerProps) {
  const isPreAlert = alert.kind === 'pre-alert';
  const isCombined = alert.timeframes.length > 1;
  const joined = alert.timeframes.join(' + ');
  const severityClass = `alert-banner--${alert.severity.toLowerCase()}`;

  let headline = '';
  let subtitle = '';

  if (isPreAlert) {
    const secs = alert.secondsBeforeClose ?? 0;
    headline = `${joined} CLOSES SOON`;
    subtitle = `Closes in ${secs}s`;
  } else if (isCombined) {
    headline = 'CANDLES CLOSED';
    subtitle = joined;
  } else {
    headline = `${joined} CANDLE CLOSED`;
    subtitle = 'New candle started';
  }

  return (
    <button
      type="button"
      className={`alert-banner ${severityClass} ${isPreAlert ? 'alert-banner--pre' : ''}`}
      onClick={onDismiss}
      title="Click to return to countdown"
    >
      <div className="alert-headline">
        <span className="alert-icon" aria-hidden="true">
          {isPreAlert ? '⏳' : '🔔'}
        </span>
        <span>{headline}</span>
      </div>
      <div className="alert-subtitle">{subtitle}</div>
      {!isPreAlert && <div className="alert-dismiss-hint">Click to stop</div>}
    </button>
  );
}
