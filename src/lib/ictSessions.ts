import {
  ICT_KILLZONES,
  ICT_MACROS,
  MACRO_IMMINENT_SECONDS,
  NY_TIMEZONE,
} from '../constants/candle';
import type { IctKillzoneStatus, IctMacroStatus } from '../types/candle';

/**
 * Extracts the current seconds elapsed since local midnight (`0..86399`)
 * in the New York timezone (`America/New_York`), automatically respecting EST/EDT.
 *
 * @param epochMs - Epoch timestamp in milliseconds.
 */
export function getNewYorkSecondsOfDay(epochMs: number): number {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: NY_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(new Date(epochMs));
  let hour = 0;
  let minute = 0;
  let second = 0;

  for (const part of parts) {
    if (part.type === 'hour') hour = Number(part.value);
    else if (part.type === 'minute') minute = Number(part.value);
    else if (part.type === 'second') second = Number(part.value);
  }

  return (hour % 24) * 3600 + minute * 60 + second;
}

/**
 * Evaluates which ICT Killzone/session is currently active in New York time (`America/New_York`),
 * how much time remains in it, and which session starts next with its countdown.
 *
 * @param epochMs - Current epoch timestamp in milliseconds.
 */
export function getIctKillzoneStatus(epochMs: number): IctKillzoneStatus {
  const secondsInDay = 24 * 3600;
  const nowSec = getNewYorkSecondsOfDay(epochMs);

  for (let i = 0; i < ICT_KILLZONES.length; i += 1) {
    const session = ICT_KILLZONES[i];
    const startSec = session.startMinutes * 60;
    const endSec = session.endMinutes * 60;

    if (nowSec >= startSec && nowSec < endSec) {
      const nextSession = ICT_KILLZONES[(i + 1) % ICT_KILLZONES.length];
      const nextStartSec = nextSession.startMinutes * 60;
      const nextStartsInSeconds = (nextStartSec - nowSec + secondsInDay) % secondsInDay;

      return {
        activeSession: session,
        remainingSeconds: endSec - nowSec,
        nextSession,
        nextStartsInSeconds,
      };
    }
  }

  const upcoming = ICT_KILLZONES.find((session) => session.startMinutes * 60 > nowSec) ?? ICT_KILLZONES[0];
  const upcomingStartSec = upcoming.startMinutes * 60;
  const nextStartsInSeconds = (upcomingStartSec - nowSec + secondsInDay) % secondsInDay;

  return {
    activeSession: null,
    remainingSeconds: null,
    nextSession: upcoming,
    nextStartsInSeconds,
  };
}

/**
 * Formats a non-negative duration in seconds as `HH:MM:SS`.
 *
 * @param totalSeconds - Duration in whole seconds.
 */
export function formatSessionDuration(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(clamped / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  const seconds = clamped % 60;

  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Evaluates whether an ICT Macro window is currently active in New York time (`America/New_York`),
 * how much time remains, and when the next Macro begins (flagging `isImminent` within 10 minutes).
 *
 * @param epochMs - Current epoch timestamp in milliseconds.
 */
export function getIctMacroStatus(epochMs: number): IctMacroStatus {
  const secondsInDay = 24 * 3600;
  const nowSec = getNewYorkSecondsOfDay(epochMs);

  for (let i = 0; i < ICT_MACROS.length; i += 1) {
    const macro = ICT_MACROS[i];
    const startSec = macro.startMinutes * 60;
    const endSec = macro.endMinutes * 60;

    if (nowSec >= startSec && nowSec < endSec) {
      const nextMacro = ICT_MACROS[(i + 1) % ICT_MACROS.length];
      const nextStartSec = nextMacro.startMinutes * 60;
      const nextStartsInSeconds = (nextStartSec - nowSec + secondsInDay) % secondsInDay;

      return {
        activeMacro: macro,
        remainingSeconds: endSec - nowSec,
        nextMacro,
        nextStartsInSeconds,
        isImminent: false,
      };
    }
  }

  const upcoming = ICT_MACROS.find((macro) => macro.startMinutes * 60 > nowSec) ?? ICT_MACROS[0];
  const upcomingStartSec = upcoming.startMinutes * 60;
  const nextStartsInSeconds = (upcomingStartSec - nowSec + secondsInDay) % secondsInDay;

  return {
    activeMacro: null,
    remainingSeconds: null,
    nextMacro: upcoming,
    nextStartsInSeconds,
    isImminent: nextStartsInSeconds <= MACRO_IMMINENT_SECONDS,
  };
}

/**
 * Formats a short duration (under 1 hour) as `MM:SS`, falling back to `HH:MM:SS` if >= 1 hour.
 *
 * @param totalSeconds - Duration in whole seconds.
 */
export function formatCompactDuration(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  if (clamped >= 3600) {
    return formatSessionDuration(clamped);
  }
  const minutes = Math.floor(clamped / 60);
  const seconds = clamped % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
