import { describe, expect, it } from 'vitest';
import {
  formatCountdown,
  formatCountdownPrecise,
  formatNewYorkClock,
  formatWallClock,
  getNextCandleCloseMs,
  getRemainingMs,
  pickHighestSeverity,
} from '../candleTime';

/**
 * Helper to build an epoch timestamp in UTC from an ISO string with explicit offset.
 *
 * @param isoWithOffset - ISO 8601 timestamp string including offset (e.g. "2026-12-11T11:23:41+07:00").
 */
function epoch(isoWithOffset: string): number {
  return Date.parse(isoWithOffset);
}

describe('candleTime — core M5 / M15 / H1 boundaries (Asia/Ho_Chi_Minh)', () => {
  const tz = 'Asia/Ho_Chi_Minh';

  it('calculates M5 boundaries accurately', () => {
    expect(
      formatWallClock(getNextCandleCloseMs(epoch('2026-12-11T11:23:41+07:00'), 'M5', tz), {
        timeZone: tz,
        withMillis: true,
      }),
    ).toBe('11:25:00.000');

    expect(
      formatWallClock(getNextCandleCloseMs(epoch('2026-12-11T11:25:00+07:00'), 'M5', tz), {
        timeZone: tz,
        withMillis: true,
      }),
    ).toBe('11:30:00.000');

    expect(
      formatWallClock(getNextCandleCloseMs(epoch('2026-12-11T11:29:59+07:00'), 'M5', tz), {
        timeZone: tz,
        withMillis: true,
      }),
    ).toBe('11:30:00.000');
  });

  it('calculates M15 boundaries accurately', () => {
    expect(
      formatWallClock(getNextCandleCloseMs(epoch('2026-12-11T11:23:41+07:00'), 'M15', tz), {
        timeZone: tz,
        withMillis: true,
      }),
    ).toBe('11:30:00.000');

    expect(
      formatWallClock(getNextCandleCloseMs(epoch('2026-12-11T11:30:00+07:00'), 'M15', tz), {
        timeZone: tz,
        withMillis: true,
      }),
    ).toBe('11:45:00.000');

    expect(
      formatWallClock(getNextCandleCloseMs(epoch('2026-12-11T11:44:59+07:00'), 'M15', tz), {
        timeZone: tz,
        withMillis: true,
      }),
    ).toBe('11:45:00.000');
  });

  it('calculates H1 boundaries accurately', () => {
    expect(
      formatWallClock(getNextCandleCloseMs(epoch('2026-12-11T11:23:41+07:00'), 'H1', tz), {
        timeZone: tz,
        withMillis: true,
      }),
    ).toBe('12:00:00.000');

    expect(
      formatWallClock(getNextCandleCloseMs(epoch('2026-12-11T11:59:59+07:00'), 'H1', tz), {
        timeZone: tz,
        withMillis: true,
      }),
    ).toBe('12:00:00.000');

    expect(
      formatWallClock(getNextCandleCloseMs(epoch('2026-12-11T12:00:00+07:00'), 'H1', tz), {
        timeZone: tz,
        withMillis: true,
      }),
    ).toBe('13:00:00.000');
  });

  it('handles half-hour offset timezones (Asia/Kolkata +05:30)', () => {
    const kolkata = 'Asia/Kolkata';
    const now = epoch('2026-12-11T11:23:41+05:30');

    expect(
      formatWallClock(getNextCandleCloseMs(now, 'M5', kolkata), { timeZone: kolkata }),
    ).toBe('11:25:00');
    expect(
      formatWallClock(getNextCandleCloseMs(now, 'M15', kolkata), { timeZone: kolkata }),
    ).toBe('11:30:00');
    expect(
      formatWallClock(getNextCandleCloseMs(now, 'H1', kolkata), { timeZone: kolkata }),
    ).toBe('12:00:00');
  });

  it('handles DST spring-forward in America/New_York without skipping candles', () => {
    const ny = 'America/New_York';
    // 2026-03-08 01:59:59 EST (-05:00) -> 1 second later is 03:00:00 EDT (-04:00)
    const beforeSpring = epoch('2026-03-08T01:59:59-05:00');
    const nextM5 = getNextCandleCloseMs(beforeSpring, 'M5', ny);
    const nextH1 = getNextCandleCloseMs(beforeSpring, 'H1', ny);

    expect(nextM5 - beforeSpring).toBe(1000);
    expect(nextH1 - beforeSpring).toBe(1000);
    expect(formatWallClock(nextH1, { timeZone: ny })).toBe('03:00:00');
  });

  it('handles DST fall-back in America/New_York cleanly', () => {
    const ny = 'America/New_York';
    // 2026-11-01 01:59:59 EDT (-04:00) -> 1 second later is 01:00:00 EST (-05:00)
    const beforeFall = epoch('2026-11-01T01:59:59-04:00');
    const nextM5 = getNextCandleCloseMs(beforeFall, 'M5', ny);
    const nextH1 = getNextCandleCloseMs(beforeFall, 'H1', ny);

    expect(nextM5 - beforeFall).toBe(1000);
    expect(nextH1 - beforeFall).toBe(1000);
    expect(formatWallClock(nextH1, { timeZone: ny })).toBe('01:00:00');
  });

  it('formats countdowns and remaining milliseconds properly', () => {
    const now = epoch('2026-12-11T11:24:58.432+07:00');
    const close = getNextCandleCloseMs(now, 'M5', tz);
    const remaining = getRemainingMs(now, close);

    expect(remaining).toBe(1568);
    expect(formatCountdown(remaining)).toBe('00:02');
    expect(formatCountdownPrecise(remaining)).toBe('00:01.568');
    expect(pickHighestSeverity(['M5', 'M15'])).toBe('M15');
    expect(pickHighestSeverity(['M5', 'M15', 'H1'])).toBe('H1');
  });

  it('calculates M1 and H4 boundaries and formats >= 1h countdown as HH:MM:SS', () => {
    const now = epoch('2026-12-11T11:23:41+07:00');
    expect(
      formatWallClock(getNextCandleCloseMs(now, 'M1', tz), { timeZone: tz, withMillis: true }),
    ).toBe('11:24:00.000');

    expect(
      formatWallClock(getNextCandleCloseMs(now, 'H4', tz), { timeZone: tz, withMillis: true }),
    ).toBe('12:00:00.000');

    expect(
      formatWallClock(getNextCandleCloseMs(epoch('2026-12-11T12:00:00+07:00'), 'H4', tz), {
        timeZone: tz,
        withMillis: true,
      }),
    ).toBe('16:00:00.000');

    expect(formatCountdown(3 * 3_600_000 + 15 * 60_000 + 5_000)).toBe('03:15:05');
    expect(pickHighestSeverity(['M1', 'M5', 'H1', 'H4'])).toBe('H4');
  });

  it('formats New York clock accurately across EST and EDT (DST)', () => {
    // Winter (EST, UTC-5): 2026-12-11 21:30:15 +07:00 => 09:30:15 EST
    const winter = formatNewYorkClock(epoch('2026-12-11T21:30:15+07:00'));
    expect(winter.timeText).toBe('09:30:15');
    expect(winter.zoneAbbr).toBe('EST');

    // Summer (EDT, UTC-4): 2026-07-15 20:30:15 +07:00 => 09:30:15 EDT
    const summer = formatNewYorkClock(epoch('2026-07-15T20:30:15+07:00'));
    expect(summer.timeText).toBe('09:30:15');
    expect(summer.zoneAbbr).toBe('EDT');
  });
});
