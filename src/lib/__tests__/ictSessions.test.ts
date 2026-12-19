import { describe, expect, it } from 'vitest';
import type { IctKillzoneConfig, IctMacroConfig } from '../../types/candle';
import {
  formatCompactDuration,
  formatSessionDuration,
  formatWeekendDuration,
  getIctKillzoneStatus,
  getIctMacroStatus,
  getMarketWeekendStatus,
  normalizeKillzoneConfigs,
  normalizeMacroConfigs,
  validateKillzoneDraft,
  validateMacroDraft,
} from '../ictSessions';

/**
 * Helper to parse an ISO timestamp string with explicit offset into epoch ms.
 *
 * @param isoWithOffset - ISO 8601 string with timezone offset.
 */
function epoch(isoWithOffset: string): number {
  return Date.parse(isoWithOffset);
}

describe('ictSessions — New York ICT Killzones', () => {
  it('detects active NY AM Killzone (09:30-11:00) and remaining duration in EST', () => {
    // 09:45:30 EST -> inside NY AM (09:30-11:00), 01:14:30 remaining, next is NY PM (13:30)
    const status = getIctKillzoneStatus(epoch('2026-12-11T09:45:30-05:00'));

    expect(status.activeSession?.id).toBe('ny-am');
    expect(formatSessionDuration(status.remainingSeconds ?? 0)).toBe('01:14:30');
    expect(status.nextSession?.id).toBe('ny-pm');
  });

  it('reports Off Session during NY Lunch (12:20 EDT) and points to NY PM at 13:30', () => {
    // 12:20:00 EDT (summer) -> off session; NY PM starts at 13:30 (01:10:00 away)
    const status = getIctKillzoneStatus(epoch('2026-07-15T12:20:00-04:00'));

    expect(status.activeSession).toBeNull();
    expect(status.remainingSeconds).toBeNull();
    expect(status.nextSession?.id).toBe('ny-pm');
    expect(formatSessionDuration(status.nextStartsInSeconds ?? 0)).toBe('01:10:00');
  });

  it('reports Off Session between London and NY AM with countdown to NY AM (09:30)', () => {
    // 08:00:00 EST -> off session; NY AM starts at 09:30 (01:30:00 away)
    const status = getIctKillzoneStatus(epoch('2026-12-11T08:00:00-05:00'));

    expect(status.activeSession).toBeNull();
    expect(status.nextSession?.id).toBe('ny-am');
    expect(formatSessionDuration(status.nextStartsInSeconds ?? 0)).toBe('01:30:00');
  });

  it('wraps cleanly across midnight (00:30 NY -> Off Session, next London at 02:00)', () => {
    // 00:30:00 EST -> off session after Asia ended at 00:00; London starts at 02:00 (01:30:00 away)
    const status = getIctKillzoneStatus(epoch('2026-12-11T00:30:00-05:00'));

    expect(status.activeSession).toBeNull();
    expect(status.nextSession?.id).toBe('london');
    expect(formatSessionDuration(status.nextStartsInSeconds ?? 0)).toBe('01:30:00');
  });

  it('detects active Asia Killzone late evening up to midnight', () => {
    // 23:15:00 EST -> inside Asia (20:00-00:00), 00:45:00 remaining, next is London
    const status = getIctKillzoneStatus(epoch('2026-12-11T23:15:00-05:00'));

    expect(status.activeSession?.id).toBe('asia');
    expect(formatSessionDuration(status.remainingSeconds ?? 0)).toBe('00:45:00');
    expect(status.nextSession?.id).toBe('london');
  });

  it('supports custom overnight killzones (e.g. 22:00-01:00) and caps at 6 items', () => {
    const custom: IctKillzoneConfig[] = [
      { id: 'k1', name: 'Overnight', startTime: '22:00', endTime: '01:00', tone: 'asia', enabled: true },
      { id: 'k2', name: 'London', startTime: '02:00', endTime: '05:00', tone: 'london', enabled: true },
      { id: 'k3', name: 'NY AM', startTime: '09:30', endTime: '11:00', tone: 'ny-am', enabled: true },
      { id: 'k4', name: 'NY Lunch', startTime: '12:00', endTime: '13:00', tone: 'ny-pm', enabled: true },
      { id: 'k5', name: 'NY PM', startTime: '13:30', endTime: '16:00', tone: 'ny-pm', enabled: true },
      { id: 'k6', name: 'After', startTime: '17:00', endTime: '18:00', tone: 'asia', enabled: true },
      { id: 'k7', name: 'Ignored 7th', startTime: '19:00', endTime: '20:00', tone: 'asia', enabled: true },
    ];

    expect(normalizeKillzoneConfigs(custom)).toHaveLength(6);

    const lateNight = getIctKillzoneStatus(epoch('2026-12-11T23:00:00-05:00'), custom);
    expect(lateNight.activeSession?.id).toBe('k1');
    expect(formatSessionDuration(lateNight.remainingSeconds ?? 0)).toBe('02:00:00');

    const afterMidnight = getIctKillzoneStatus(epoch('2026-12-11T00:15:00-05:00'), custom);
    expect(afterMidnight.activeSession?.id).toBe('k1');
    expect(formatSessionDuration(afterMidnight.remainingSeconds ?? 0)).toBe('00:45:00');
  });

  it('skips individually disabled killzone sessions when evaluating status', () => {
    const withDisabled: IctKillzoneConfig[] = [
      { id: 'ny-am', name: 'NY AM', startTime: '09:30', endTime: '11:00', tone: 'ny-am', enabled: false },
      { id: 'ny-pm', name: 'NY PM', startTime: '13:30', endTime: '16:00', tone: 'ny-pm', enabled: true },
    ];

    // 09:45 EST -> NY AM is disabled, so Off Session with next = NY PM
    const status = getIctKillzoneStatus(epoch('2026-12-11T09:45:00-05:00'), withDisabled);
    expect(status.activeSession).toBeNull();
    expect(status.nextSession?.id).toBe('ny-pm');
  });

  it('validates custom killzone drafts and handles empty list', () => {
    expect(validateKillzoneDraft({ name: '', startTime: '02:00', endTime: '05:00' })).toContain(
      'required',
    );
    expect(
      validateKillzoneDraft({ name: 'Same Time', startTime: '09:30', endTime: '09:30' }),
    ).toContain('differ');
    expect(
      validateKillzoneDraft({ name: 'Asia', startTime: '20:00', endTime: '00:00' }),
    ).toBeNull();

    const empty = getIctKillzoneStatus(epoch('2026-12-11T10:00:00-05:00'), []);
    expect(empty.activeSession).toBeNull();
    expect(empty.nextSession).toBeNull();
  });
});

describe('ictSessions — New York ICT Macro Windows', () => {
  it('detects active default NY AM Macro 1 (09:50-10:10) and points to NY AM Macro 2 (10:50)', () => {
    // 09:56:15 EST -> 13:45 remaining in NY AM Macro 1, next is NY AM Macro 2 (10:50)
    const status = getIctMacroStatus(epoch('2026-12-11T09:56:15-05:00'));

    expect(status.activeMacro?.id).toBe('ny-am-1');
    expect(formatCompactDuration(status.remainingSeconds ?? 0)).toBe('13:45');
    expect(status.nextMacro?.id).toBe('ny-am-2');
    expect(status.isImminent).toBe(false);
  });

  it('flags imminent default NY AM Macro 1 when within 10 minutes of starting (EDT)', () => {
    // 09:44:00 EDT -> 06:00 until NY AM Macro 1 (09:50)
    const status = getIctMacroStatus(epoch('2026-07-15T09:44:00-04:00'));

    expect(status.activeMacro).toBeNull();
    expect(status.nextMacro?.id).toBe('ny-am-1');
    expect(status.isImminent).toBe(true);
    expect(formatCompactDuration(status.nextStartsInSeconds ?? 0)).toBe('06:00');
  });

  it('wraps cleanly after default NY AM Macro 2 (11:10) to next day NY AM Macro 1 (09:50)', () => {
    // 16:00:00 EST -> off macro; next is NY AM Macro 1 at 09:50 (17:50:00 away)
    const status = getIctMacroStatus(epoch('2026-12-11T16:00:00-05:00'));

    expect(status.activeMacro).toBeNull();
    expect(status.isImminent).toBe(false);
    expect(status.nextMacro?.id).toBe('ny-am-1');
    expect(formatSessionDuration(status.nextStartsInSeconds ?? 0)).toBe('17:50:00');
  });

  it('supports custom macros, sorts chronologically, and caps at 5 items', () => {
    const custom: IctMacroConfig[] = [
      { id: 'c1', name: 'Late PM', startTime: '15:00', endTime: '15:20' },
      { id: 'c2', name: 'London Open', startTime: '02:33', endTime: '03:00' },
      { id: 'c3', name: 'NY Open', startTime: '09:50', endTime: '10:10' },
      { id: 'c4', name: 'NY Lunch', startTime: '11:50', endTime: '12:10' },
      { id: 'c5', name: 'NY PM', startTime: '13:10', endTime: '13:40' },
      { id: 'c6', name: 'Ignored 6th', startTime: '16:00', endTime: '16:20' },
    ];

    const normalized = normalizeMacroConfigs(custom);
    expect(normalized).toHaveLength(5);
    expect(normalized.map((m) => m.id)).toEqual(['c2', 'c3', 'c4', 'c5', 'c1']);

    const status = getIctMacroStatus(epoch('2026-12-11T02:40:00-05:00'), custom);
    expect(status.activeMacro?.id).toBe('c2');
    expect(status.nextMacro?.id).toBe('c3');
    expect(formatCompactDuration(status.remainingSeconds ?? 0)).toBe('20:00');
  });

  it('handles an empty macro list gracefully', () => {
    const status = getIctMacroStatus(epoch('2026-12-11T10:00:00-05:00'), []);
    expect(status.activeMacro).toBeNull();
    expect(status.nextMacro).toBeNull();
    expect(status.nextStartsInSeconds).toBeNull();
    expect(status.isImminent).toBe(false);
  });

  it('validates macro name length and start/end time order', () => {
    expect(validateMacroDraft({ name: '   ', startTime: '09:50', endTime: '10:10' })).toContain(
      'required',
    );
    expect(
      validateMacroDraft({
        name: 'This macro name is definitely longer than twenty chars',
        startTime: '09:50',
        endTime: '10:10',
      }),
    ).toContain('20');
    expect(validateMacroDraft({ name: 'Bad Time', startTime: '10:10', endTime: '09:50' })).toContain(
      'after start',
    );
    expect(validateMacroDraft({ name: 'NY AM Macro', startTime: '09:50', endTime: '10:10' })).toBeNull();
  });
});

describe('ictSessions — NY Weekend Market Closed detection', () => {
  it('stays open Friday 16:59 NY and closes Friday 17:00 NY with countdown to Sunday 18:00 NY', () => {
    // 2026-12-11 is a Friday
    const friOpen = getMarketWeekendStatus(epoch('2026-12-11T16:59:59-05:00'));
    expect(friOpen.isWeekendClosed).toBe(false);
    expect(friOpen.opensInSeconds).toBeNull();

    const friClosed = getMarketWeekendStatus(epoch('2026-12-11T17:00:00-05:00'));
    expect(friClosed.isWeekendClosed).toBe(true);
    expect(formatWeekendDuration(friClosed.opensInSeconds ?? 0)).toBe('2d 01:00:00');
  });

  it('reports closed on Saturday and Sunday before 18:00 NY, then reopens at Sunday 18:00 NY', () => {
    // 2026-12-12 is Saturday, 2026-12-13 is Sunday
    const satNoon = getMarketWeekendStatus(epoch('2026-12-12T12:00:00-05:00'));
    expect(satNoon.isWeekendClosed).toBe(true);
    expect(formatWeekendDuration(satNoon.opensInSeconds ?? 0)).toBe('1d 06:00:00');

    const sunBeforeOpen = getMarketWeekendStatus(epoch('2026-12-13T17:30:00-05:00'));
    expect(sunBeforeOpen.isWeekendClosed).toBe(true);
    expect(formatWeekendDuration(sunBeforeOpen.opensInSeconds ?? 0)).toBe('00:30:00');

    const sunOpen = getMarketWeekendStatus(epoch('2026-12-13T18:00:00-05:00'));
    expect(sunOpen.isWeekendClosed).toBe(false);
    expect(sunOpen.opensInSeconds).toBeNull();
  });
});
