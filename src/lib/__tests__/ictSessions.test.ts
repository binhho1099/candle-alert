import { describe, expect, it } from 'vitest';
import { formatSessionDuration, getIctKillzoneStatus } from '../ictSessions';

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
    expect(status.nextSession.id).toBe('ny-pm');
  });

  it('reports Off Session during NY Lunch (12:20 EDT) and points to NY PM at 13:30', () => {
    // 12:20:00 EDT (summer) -> off session; NY PM starts at 13:30 (01:10:00 away)
    const status = getIctKillzoneStatus(epoch('2026-07-15T12:20:00-04:00'));

    expect(status.activeSession).toBeNull();
    expect(status.remainingSeconds).toBeNull();
    expect(status.nextSession.id).toBe('ny-pm');
    expect(formatSessionDuration(status.nextStartsInSeconds)).toBe('01:10:00');
  });

  it('reports Off Session between London and NY AM with countdown to NY AM (09:30)', () => {
    // 08:00:00 EST -> off session; NY AM starts at 09:30 (01:30:00 away)
    const status = getIctKillzoneStatus(epoch('2026-12-11T08:00:00-05:00'));

    expect(status.activeSession).toBeNull();
    expect(status.nextSession.id).toBe('ny-am');
    expect(formatSessionDuration(status.nextStartsInSeconds)).toBe('01:30:00');
  });

  it('wraps cleanly across midnight (00:30 NY -> Off Session, next London at 02:00)', () => {
    // 00:30:00 EST -> off session after Asia ended at 00:00; London starts at 02:00 (01:30:00 away)
    const status = getIctKillzoneStatus(epoch('2026-12-11T00:30:00-05:00'));

    expect(status.activeSession).toBeNull();
    expect(status.nextSession.id).toBe('london');
    expect(formatSessionDuration(status.nextStartsInSeconds)).toBe('01:30:00');
  });

  it('detects active Asia Killzone late evening up to midnight', () => {
    // 23:15:00 EST -> inside Asia (20:00-00:00), 00:45:00 remaining, next is London
    const status = getIctKillzoneStatus(epoch('2026-12-11T23:15:00-05:00'));

    expect(status.activeSession?.id).toBe('asia');
    expect(formatSessionDuration(status.remainingSeconds ?? 0)).toBe('00:45:00');
    expect(status.nextSession.id).toBe('london');
  });
});
