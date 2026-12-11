import { TIMEFRAMES } from '../constants/candle';
import { formatCountdownPrecise, formatWallClock } from '../lib/candleTime';
import type { AppSettings, SchedulerSnapshot } from '../types/candle';

export interface DebugOverlayProps {
  snapshot: SchedulerSnapshot;
  settings: AppSettings;
}

/**
 * Developer/debug panel showing millisecond wall-clock time, next exact candle
 * boundaries, remaining ms, and expected-vs-actual trigger drift on the last alert.
 *
 * @param props - Component props `{ snapshot: SchedulerSnapshot, settings: AppSettings }`.
 */
export function DebugOverlay({ snapshot, settings }: DebugOverlayProps) {
  const tz = snapshot.timezone;
  const enabledList = TIMEFRAMES.filter((tf) => settings.timeframes[tf].enabled);

  return (
    <div className="debug-panel">
      <div className="debug-row">
        <span className="debug-key">Current</span>
        <span className="debug-val">
          {formatWallClock(snapshot.nowMs, { timeZone: tz, withMillis: true })}
        </span>
      </div>

      {enabledList.map((tf) => {
        const boundary = snapshot.boundaries[tf];
        return (
          <div key={tf} className="debug-block">
            <div className="debug-row">
              <span className="debug-key">{tf} close</span>
              <span className="debug-val">
                {formatWallClock(boundary.nextCloseMs, { timeZone: tz, withMillis: true })}
              </span>
            </div>
            <div className="debug-row">
              <span className="debug-key">{tf} rem</span>
              <span className="debug-val">{formatCountdownPrecise(boundary.remainingMs)}</span>
            </div>
          </div>
        );
      })}

      {snapshot.lastAlert && (
        <div className="debug-block debug-block--last">
          <div className="debug-row">
            <span className="debug-key">Last ({snapshot.lastAlert.timeframes.join('+')})</span>
            <span className="debug-val debug-drift">+{snapshot.lastAlert.driftMs}ms</span>
          </div>
          <div className="debug-row">
            <span className="debug-key">Expected</span>
            <span className="debug-val">
              {formatWallClock(snapshot.lastAlert.expectedCloseMs, {
                timeZone: tz,
                withMillis: true,
              })}
            </span>
          </div>
          <div className="debug-row">
            <span className="debug-key">Actual</span>
            <span className="debug-val">
              {formatWallClock(snapshot.lastAlert.actualTriggerMs, {
                timeZone: tz,
                withMillis: true,
              })}
            </span>
          </div>
        </div>
      )}

      {snapshot.sleepWakeCount > 0 && (
        <div className="debug-row">
          <span className="debug-key">Sleep recoveries</span>
          <span className="debug-val">{snapshot.sleepWakeCount}</span>
        </div>
      )}
    </div>
  );
}
