import { NY_TIMEZONE, TIMEFRAMES, TIMEFRAME_PERIOD_MS, TIMEFRAME_RANK } from '../constants/candle';
import type { AlertSeverity, CandleBoundary, NewYorkClockInfo, Timeframe } from '../types/candle';

/**
 * Returns the machine's detected IANA timezone identifier (e.g. "Asia/Ho_Chi_Minh").
 * Falls back to "UTC" only if the runtime cannot report a timezone.
 */
export function getLocalTimeZone(): string {
  const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return detected || 'UTC';
}

/**
 * Computes the UTC offset in milliseconds for a given epoch timestamp and timezone.
 * Positive values mean ahead of UTC (e.g. +07:00 => +25,200,000 ms).
 *
 * @param epochMs - Unix timestamp in milliseconds.
 * @param timeZone - Optional IANA timezone string; defaults to local OS timezone.
 */
export function getTimeZoneOffsetMs(epochMs: number, timeZone?: string): number {
  if (!timeZone) {
    return -new Date(epochMs).getTimezoneOffset() * 60_000;
  }

  const wholeSecMs = Math.floor(epochMs / 1000) * 1000;
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(new Date(wholeSecMs));
  let year = 0;
  let month = 1;
  let day = 1;
  let hour = 0;
  let minute = 0;
  let second = 0;

  for (const part of parts) {
    if (part.type === 'year') year = Number(part.value);
    else if (part.type === 'month') month = Number(part.value);
    else if (part.type === 'day') day = Number(part.value);
    else if (part.type === 'hour') hour = Number(part.value);
    else if (part.type === 'minute') minute = Number(part.value);
    else if (part.type === 'second') second = Number(part.value);
  }

  const asUtcMs = Date.UTC(year, month - 1, day, hour, minute, second);
  return asUtcMs - wholeSecMs;
}

/**
 * Calculates the next absolute candle-close UTC epoch timestamp (in milliseconds)
 * strictly after `nowMs` for the requested timeframe in the active local timezone.
 *
 * Never accumulates relative intervals. Always aligns to exact wall-clock
 * candle boundaries (:00/:05/:10 for M5, :00/:15/:30/:45 for M15, :00 for H1).
 *
 * @param nowMs - Current system timestamp in Unix milliseconds.
 * @param timeframe - Candle timeframe ('M5' | 'M15' | 'H1').
 * @param timeZone - Optional IANA timezone; defaults to the machine's local timezone.
 */
export function getNextCandleCloseMs(
  nowMs: number,
  timeframe: Timeframe,
  timeZone?: string,
): number {
  const periodMs = TIMEFRAME_PERIOD_MS[timeframe];
  const offsetMs = getTimeZoneOffsetMs(nowMs, timeZone);
  const localEpochMs = nowMs + offsetMs;
  const nextLocalBoundaryMs = (Math.floor(localEpochMs / periodMs) + 1) * periodMs;
  return nextLocalBoundaryMs - offsetMs;
}

/**
 * Calculates remaining milliseconds until a target candle-close timestamp,
 * clamped to at least 0.
 *
 * @param nowMs - Current system timestamp in Unix milliseconds.
 * @param targetCloseMs - Absolute candle-close timestamp in Unix milliseconds.
 */
export function getRemainingMs(nowMs: number, targetCloseMs: number): number {
  return Math.max(0, targetCloseMs - nowMs);
}

/**
 * Builds the current boundary and remaining time snapshot for all supported timeframes.
 *
 * @param nowMs - Current system timestamp in Unix milliseconds.
 * @param timeZone - Optional IANA timezone; defaults to local OS timezone.
 */
export function buildAllBoundaries(
  nowMs: number,
  timeZone?: string,
): Record<Timeframe, CandleBoundary> {
  const map = {} as Record<Timeframe, CandleBoundary>;
  for (const timeframe of TIMEFRAMES) {
    const nextCloseMs = getNextCandleCloseMs(nowMs, timeframe, timeZone);
    map[timeframe] = {
      timeframe,
      nextCloseMs,
      remainingMs: getRemainingMs(nowMs, nextCloseMs),
    };
  }
  return map;
}

/**
 * Returns the highest alert severity among a non-empty list of timeframes.
 *
 * @param timeframes - Array of closed timeframes ('M1' | 'M5' | 'M15' | 'H1' | 'H4').
 */
export function pickHighestSeverity(timeframes: readonly Timeframe[]): AlertSeverity {
  let highest: AlertSeverity = timeframes[0] ?? 'M1';
  for (const tf of timeframes) {
    if (TIMEFRAME_RANK[tf] > TIMEFRAME_RANK[highest]) {
      highest = tf;
    }
  }
  return highest;
}

/**
 * Sorts timeframes in canonical ascending order: M1, M5, M15, H1, H4.
 *
 * @param timeframes - Array of timeframe identifiers.
 */
export function sortTimeframes(timeframes: readonly Timeframe[]): Timeframe[] {
  return [...timeframes].sort((a, b) => TIMEFRAME_RANK[a] - TIMEFRAME_RANK[b]);
}

/**
 * Formats remaining milliseconds as `MM:SS` (or `HH:MM:SS` when >= 1 hour, e.g. for H4).
 * Uses ceiling to whole seconds so "00:01" stays visible until the exact 0ms boundary.
 *
 * @param remainingMs - Remaining duration in milliseconds.
 */
export function formatCountdown(remainingMs: number): string {
  const clampedMs = Math.max(0, remainingMs);
  const totalSeconds = Math.ceil(clampedMs / 1000);
  if (totalSeconds >= 3600) {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Formats remaining milliseconds with millisecond precision (MM:SS.mmm) for debug mode.
 *
 * @param remainingMs - Remaining duration in milliseconds.
 */
export function formatCountdownPrecise(remainingMs: number): string {
  const clampedMs = Math.max(0, remainingMs);
  const minutes = Math.floor(clampedMs / 60_000);
  const seconds = Math.floor((clampedMs % 60_000) / 1000);
  const millis = Math.floor(clampedMs % 1000);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

/**
 * Formats an epoch timestamp as HH:MM:SS (or HH:MM:SS.mmm) in the given or local timezone.
 *
 * @param epochMs - Unix timestamp in milliseconds.
 * @param options - Formatting options: `{ timeZone?: string; withMillis?: boolean }`.
 */
export function formatWallClock(
  epochMs: number,
  options?: { timeZone?: string; withMillis?: boolean },
): string {
  const timeZone = options?.timeZone;
  const withMillis = options?.withMillis ?? false;
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const base = formatter.format(new Date(epochMs));
  if (!withMillis) {
    return base;
  }
  const millis = ((Math.floor(epochMs) % 1000) + 1000) % 1000;
  return `${base}.${String(millis).padStart(3, '0')}`;
}

/**
 * Formats an epoch timestamp into 24-hour New York wall-clock time (`America/New_York`)
 * along with its automatic DST timezone abbreviation (`EST` or `EDT`).
 *
 * @param epochMs - Epoch timestamp in milliseconds.
 */
export function formatNewYorkClock(epochMs: number): NewYorkClockInfo {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: NY_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
    timeZoneName: 'short',
  });
  const parts = formatter.formatToParts(new Date(epochMs));
  let hour = '00';
  let minute = '00';
  let second = '00';
  let zoneAbbr = 'ET';

  for (const part of parts) {
    if (part.type === 'hour') hour = part.value;
    else if (part.type === 'minute') minute = part.value;
    else if (part.type === 'second') second = part.value;
    else if (part.type === 'timeZoneName') zoneAbbr = part.value;
  }

  return {
    timeText: `${hour}:${minute}:${second}`,
    zoneAbbr,
  };
}
