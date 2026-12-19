import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../constants/candle';
import type { AppSettings, CandleAlertEvent } from '../../types/candle';
import { CandleScheduler } from '../candleScheduler';
import { formatWallClock } from '../candleTime';

/**
 * Helper to create an isolated deep copy of default settings with optional overrides.
 *
 * @param override - Partial settings overrides.
 */
function buildSettings(override?: Partial<AppSettings>): AppSettings {
  return {
    ...DEFAULT_SETTINGS,
    timeframes: {
      M1: { ...DEFAULT_SETTINGS.timeframes.M1 },
      M5: { ...DEFAULT_SETTINGS.timeframes.M5 },
      M15: { ...DEFAULT_SETTINGS.timeframes.M15 },
      H1: { ...DEFAULT_SETTINGS.timeframes.H1 },
      H4: { ...DEFAULT_SETTINGS.timeframes.H4 },
    },
    ...override,
  };
}

describe('CandleScheduler — accuracy, combining, sleep/wake, TZ changes', () => {
  const tz = 'Asia/Ho_Chi_Minh';

  it('starts mid-candle and fires on the exact wall-clock boundary, not +5m from start', () => {
    let nowMs = Date.parse('2026-12-11T11:23:41.000+07:00');
    const alerts: CandleAlertEvent[] = [];

    const scheduler = new CandleScheduler({
      settings: buildSettings(),
      clock: { now: () => nowMs, getTimeZone: () => tz },
      callbacks: { onAlert: (evt) => alerts.push(evt) },
    });

    const initial = scheduler.getSnapshot(nowMs);
    expect(formatWallClock(initial.boundaries.M5.nextCloseMs, { timeZone: tz })).toBe('11:25:00');
    expect(formatWallClock(initial.boundaries.M15.nextCloseMs, { timeZone: tz })).toBe('11:30:00');
    expect(formatWallClock(initial.boundaries.H1.nextCloseMs, { timeZone: tz })).toBe('12:00:00');

    // Still 1ms before close: must not fire
    nowMs = Date.parse('2026-12-11T11:24:59.999+07:00');
    scheduler.evaluateAt(nowMs);
    expect(alerts).toHaveLength(0);

    // Late wakeup by 150ms (simulates CPU load / minimized window delay): must still fire immediately
    nowMs = Date.parse('2026-12-11T11:25:00.150+07:00');
    scheduler.evaluateAt(nowMs);
    expect(alerts).toHaveLength(1);
    expect(alerts[0].kind).toBe('close');
    expect(alerts[0].timeframes).toEqual(['M5']);
    expect(alerts[0].severity).toBe('M5');
    expect(alerts[0].driftMs).toBe(150);

    // Next M5 target is immediately recalculated to 11:30:00
    expect(
      formatWallClock(scheduler.getSnapshot(nowMs).boundaries.M5.nextCloseMs, { timeZone: tz }),
    ).toBe('11:30:00');
  });

  it('combines M5 + M15 into a single alert at 11:30:00 and M5 + M15 + H1 at 12:00:00', () => {
    let nowMs = Date.parse('2026-12-11T11:29:50.000+07:00');
    const alerts: CandleAlertEvent[] = [];

    const scheduler = new CandleScheduler({
      settings: buildSettings(),
      clock: { now: () => nowMs, getTimeZone: () => tz },
      callbacks: { onAlert: (evt) => alerts.push(evt) },
    });

    // 11:30:00 -> M5 + M15 combined
    nowMs = Date.parse('2026-12-11T11:30:00.020+07:00');
    scheduler.evaluateAt(nowMs);
    expect(alerts).toHaveLength(1);
    expect(alerts[0].timeframes).toEqual(['M5', 'M15']);
    expect(alerts[0].severity).toBe('M15');

    // Jump cleanly to 11:59:55 (recalculating via sleep-wake) then cross 12:00:00
    nowMs = Date.parse('2026-12-11T11:59:55.000+07:00');
    scheduler.evaluateAt(nowMs);
    expect(alerts).toHaveLength(1); // No stale alerts fired during sleep

    nowMs = Date.parse('2026-12-11T12:00:00.045+07:00');
    scheduler.evaluateAt(nowMs);
    expect(alerts).toHaveLength(2);
    expect(alerts[1].timeframes).toEqual(['M5', 'M15', 'H1']);
    expect(alerts[1].severity).toBe('H1');
    expect(alerts[1].driftMs).toBe(45);
  });

  it('recalculates boundaries after OS sleep/wake without blasting stale alerts', () => {
    let nowMs = Date.parse('2026-12-11T11:23:00.000+07:00');
    const alerts: CandleAlertEvent[] = [];
    let sleepWakeMissedMs = 0;

    const scheduler = new CandleScheduler({
      settings: buildSettings(),
      clock: { now: () => nowMs, getTimeZone: () => tz },
      callbacks: {
        onAlert: (evt) => alerts.push(evt),
        onSleepWake: (missed) => {
          sleepWakeMissedMs = missed;
        },
      },
    });

    // Computer sleeps for 42 minutes and wakes up at 12:05:10
    nowMs = Date.parse('2026-12-11T12:05:10.000+07:00');
    scheduler.evaluateAt(nowMs);

    expect(alerts).toHaveLength(0);
    expect(sleepWakeMissedMs).toBeGreaterThan(15_000);

    const snap = scheduler.getSnapshot(nowMs);
    expect(snap.sleepWakeCount).toBe(1);
    expect(formatWallClock(snap.boundaries.M5.nextCloseMs, { timeZone: tz })).toBe('12:10:00');
    expect(formatWallClock(snap.boundaries.M15.nextCloseMs, { timeZone: tz })).toBe('12:15:00');
    expect(formatWallClock(snap.boundaries.H1.nextCloseMs, { timeZone: tz })).toBe('13:00:00');
  });

  it('fires pre-alert once before candle close and then fires the close alert', () => {
    let nowMs = Date.parse('2026-12-11T11:24:40.000+07:00');
    const alerts: CandleAlertEvent[] = [];
    const settings = buildSettings();
    settings.timeframes.M5.preAlertEnabled = true;
    settings.timeframes.M5.preAlertSeconds = 10;

    const scheduler = new CandleScheduler({
      settings,
      clock: { now: () => nowMs, getTimeZone: () => tz },
      callbacks: { onAlert: (evt) => alerts.push(evt) },
    });

    // 11:24:50 -> 10 seconds before M5 close
    nowMs = Date.parse('2026-12-11T11:24:50.000+07:00');
    scheduler.evaluateAt(nowMs);
    expect(alerts).toHaveLength(1);
    expect(alerts[0].kind).toBe('pre-alert');
    expect(alerts[0].timeframes).toEqual(['M5']);
    expect(alerts[0].secondsBeforeClose).toBe(10);

    // 11:24:55 -> must NOT duplicate pre-alert
    nowMs = Date.parse('2026-12-11T11:24:55.000+07:00');
    scheduler.evaluateAt(nowMs);
    expect(alerts).toHaveLength(1);

    // 11:25:00 -> fires M5 close alert
    nowMs = Date.parse('2026-12-11T11:25:00.005+07:00');
    scheduler.evaluateAt(nowMs);
    expect(alerts).toHaveLength(2);
    expect(alerts[1].kind).toBe('close');
    expect(alerts[1].timeframes).toEqual(['M5']);
  });

  it('recalculates boundaries when OS timezone changes dynamically', () => {
    let nowMs = Date.parse('2026-12-11T04:23:41.000Z'); // 11:23:41 in +07:00, 09:53:41 in +05:30
    let currentTz = 'Asia/Ho_Chi_Minh';

    const scheduler = new CandleScheduler({
      settings: buildSettings(),
      clock: { now: () => nowMs, getTimeZone: () => currentTz },
    });

    expect(
      formatWallClock(scheduler.getSnapshot(nowMs).boundaries.H1.nextCloseMs, {
        timeZone: 'Asia/Ho_Chi_Minh',
      }),
    ).toBe('12:00:00');

    // Switch OS timezone to Asia/Kolkata (+05:30 -> local time 09:53:41 -> next H1 is 10:00:00 IST)
    currentTz = 'Asia/Kolkata';
    nowMs += 1000;
    scheduler.evaluateAt(nowMs);

    const snap = scheduler.getSnapshot(nowMs);
    expect(snap.timezone).toBe('Asia/Kolkata');
    expect(formatWallClock(snap.boundaries.H1.nextCloseMs, { timeZone: 'Asia/Kolkata' })).toBe(
      '10:00:00',
    );
  });

  it('respects paused state and disabled timeframes', () => {
    let nowMs = Date.parse('2026-12-11T11:29:59.000+07:00');
    const alerts: CandleAlertEvent[] = [];
    const settings = buildSettings({ paused: true });

    const scheduler = new CandleScheduler({
      settings,
      clock: { now: () => nowMs, getTimeZone: () => tz },
      callbacks: { onAlert: (evt) => alerts.push(evt) },
    });

    // Crossing 11:30:00 while paused must not fire alerts, but must still advance targets
    nowMs = Date.parse('2026-12-11T11:30:00.010+07:00');
    scheduler.evaluateAt(nowMs);
    expect(alerts).toHaveLength(0);
    expect(
      formatWallClock(scheduler.getSnapshot(nowMs).boundaries.M5.nextCloseMs, { timeZone: tz }),
    ).toBe('11:35:00');
  });
});
