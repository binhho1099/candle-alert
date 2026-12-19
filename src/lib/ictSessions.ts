import {
  DEFAULT_KILLZONES,
  DEFAULT_MACROS,
  KILLZONE_NAME_MAX_LENGTH,
  MACRO_IMMINENT_SECONDS,
  MACRO_NAME_MAX_LENGTH,
  MAX_CUSTOM_KILLZONES,
  MAX_CUSTOM_MACROS,
  NY_TIMEZONE,
} from '../constants/candle';
import type {
  IctKillzoneConfig,
  IctKillzoneStatus,
  IctMacroConfig,
  IctMacroDefinition,
  IctMacroStatus,
  IctSessionDefinition,
  KillzoneTone,
  MarketWeekendStatus,
} from '../types/candle';

/**
 * Evaluates whether Forex/Futures markets are closed for the weekend in New York time
 * (`America/New_York`): Friday 17:00 NY through Sunday 18:00 NY (auto EST/EDT).
 *
 * @param epochMs - Current epoch timestamp in milliseconds.
 */
export function getMarketWeekendStatus(epochMs: number): MarketWeekendStatus {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: NY_TIMEZONE,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(new Date(epochMs));
  let weekday = '';
  let hour = 0;
  let minute = 0;
  let second = 0;

  for (const part of parts) {
    if (part.type === 'weekday') weekday = part.value;
    else if (part.type === 'hour') hour = Number(part.value);
    else if (part.type === 'minute') minute = Number(part.value);
    else if (part.type === 'second') second = Number(part.value);
  }

  const secondsInDay = 24 * 3600;
  const nowSec = (hour % 24) * 3600 + minute * 60 + second;
  const friCloseSec = 17 * 3600;
  const sunOpenSec = 18 * 3600;

  if (weekday === 'Fri' && nowSec >= friCloseSec) {
    return {
      isWeekendClosed: true,
      opensInSeconds: secondsInDay - nowSec + secondsInDay + sunOpenSec,
      reopenLabel: 'Sun 18:00 NY',
    };
  }

  if (weekday === 'Sat') {
    return {
      isWeekendClosed: true,
      opensInSeconds: secondsInDay - nowSec + sunOpenSec,
      reopenLabel: 'Sun 18:00 NY',
    };
  }

  if (weekday === 'Sun' && nowSec < sunOpenSec) {
    return {
      isWeekendClosed: true,
      opensInSeconds: sunOpenSec - nowSec,
      reopenLabel: 'Sun 18:00 NY',
    };
  }

  return {
    isWeekendClosed: false,
    opensInSeconds: null,
    reopenLabel: 'Sun 18:00 NY',
  };
}

/**
 * Formats a multi-hour or multi-day duration as `Xd HH:MM:SS` when >= 24h, else `HH:MM:SS`.
 *
 * @param totalSeconds - Duration in whole seconds.
 */
export function formatWeekendDuration(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const days = Math.floor(clamped / 86_400);
  const rem = clamped % 86_400;
  const hms = formatSessionDuration(rem);
  return days > 0 ? `${days}d ${hms}` : hms;
}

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
 * Validates a user-edited killzone draft before saving.
 * Allows overnight sessions (e.g. `20:00–00:00` or `22:00–01:00`) as long as start != end.
 * Returns a human-readable error message, or `null` when valid.
 *
 * @param draft - Candidate killzone `{ name, startTime, endTime }`.
 */
export function validateKillzoneDraft(draft: {
  name: string;
  startTime: string;
  endTime: string;
}): string | null {
  const trimmedName = draft.name.trim();
  if (trimmedName.length === 0) {
    return 'Killzone name is required.';
  }
  if (trimmedName.length > KILLZONE_NAME_MAX_LENGTH) {
    return `Name must be at most ${KILLZONE_NAME_MAX_LENGTH} characters.`;
  }

  const startMinutes = parseTimeToMinutes(draft.startTime);
  const endMinutes = parseTimeToMinutes(draft.endTime);
  if (startMinutes === null || endMinutes === null) {
    return 'Enter valid start and end times (HH:MM).';
  }
  if (startMinutes === endMinutes) {
    return 'End time must differ from start time.';
  }

  return null;
}

/**
 * Checks whether a value is a supported killzone accent tone.
 *
 * @param value - Candidate tone string.
 */
export function isKillzoneTone(value: unknown): value is KillzoneTone {
  return value === 'asia' || value === 'london' || value === 'ny-am' || value === 'ny-pm';
}

/**
 * Normalizes, caps (at `MAX_CUSTOM_KILLZONES`), and chronologically sorts user killzone configs
 * into runtime `IctSessionDefinition` entries. Supports overnight windows crossing midnight.
 *
 * @param configs - Configured killzone items from AppSettings.
 */
export function normalizeKillzoneConfigs(
  configs: readonly IctKillzoneConfig[],
): IctSessionDefinition[] {
  const normalized: IctSessionDefinition[] = [];

  for (const cfg of configs) {
    if (normalized.length >= MAX_CUSTOM_KILLZONES) break;
    if (cfg.enabled === false) continue;
    const trimmedName = cfg.name.trim().slice(0, KILLZONE_NAME_MAX_LENGTH);
    const startMinutes = parseTimeToMinutes(cfg.startTime);
    const endMinutes = parseTimeToMinutes(cfg.endTime);

    if (!trimmedName || startMinutes === null || endMinutes === null || startMinutes === endMinutes) {
      continue;
    }

    normalized.push({
      id: cfg.id,
      name: trimmedName,
      windowLabel: `${cfg.startTime.trim()}–${cfg.endTime.trim()}`,
      startMinutes,
      endMinutes,
      tone: isKillzoneTone(cfg.tone) ? cfg.tone : 'ny-am',
      wrapsMidnight: endMinutes < startMinutes,
    });
  }

  normalized.sort((a, b) => a.startMinutes - b.startMinutes || a.endMinutes - b.endMinutes);
  return normalized;
}

/**
 * Evaluates which ICT Killzone/session is currently active in New York time (`America/New_York`),
 * how much time remains in it, and which session starts next with its countdown.
 * Supports both same-day and midnight-crossing sessions (e.g. `20:00–00:00`, `22:00–01:00`).
 *
 * @param epochMs - Current epoch timestamp in milliseconds.
 * @param killzones - Optional custom killzone list; defaults to `DEFAULT_KILLZONES`.
 */
export function getIctKillzoneStatus(
  epochMs: number,
  killzones: readonly IctKillzoneConfig[] = DEFAULT_KILLZONES,
): IctKillzoneStatus {
  const activeList = normalizeKillzoneConfigs(killzones);
  if (activeList.length === 0) {
    return {
      activeSession: null,
      remainingSeconds: null,
      nextSession: null,
      nextStartsInSeconds: null,
    };
  }

  const secondsInDay = 24 * 3600;
  const nowSec = getNewYorkSecondsOfDay(epochMs);

  for (let i = 0; i < activeList.length; i += 1) {
    const session = activeList[i];
    const startSec = session.startMinutes * 60;
    const endSec = session.endMinutes * 60;

    const isActive = session.wrapsMidnight
      ? nowSec >= startSec || nowSec < endSec
      : nowSec >= startSec && nowSec < endSec;

    if (isActive) {
      const remainingSeconds = session.wrapsMidnight
        ? nowSec >= startSec
          ? secondsInDay - nowSec + endSec
          : endSec - nowSec
        : endSec - nowSec;

      const nextSession =
        activeList.find((item) => item.startMinutes * 60 > nowSec) ?? activeList[0];
      const nextStartSec = nextSession.startMinutes * 60;
      const nextStartsInSeconds =
        nextStartSec > nowSec ? nextStartSec - nowSec : nextStartSec - nowSec + secondsInDay;

      return {
        activeSession: session,
        remainingSeconds,
        nextSession,
        nextStartsInSeconds,
      };
    }
  }

  const upcoming = activeList.find((session) => session.startMinutes * 60 > nowSec) ?? activeList[0];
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
 * Parses a 24-hour `HH:MM` time string into total minutes since midnight (`0..1439`).
 * Returns `null` if the string does not match a valid 24-hour clock time.
 *
 * @param timeText - Time string in `HH:MM` format (e.g. `"09:50"`).
 */
export function parseTimeToMinutes(timeText: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(timeText.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return null;
  }
  return hours * 60 + minutes;
}

/**
 * Validates a user-edited macro draft before saving.
 * Returns a human-readable error message, or `null` when valid.
 *
 * @param draft - Candidate macro `{ name, startTime, endTime }`.
 */
export function validateMacroDraft(draft: {
  name: string;
  startTime: string;
  endTime: string;
}): string | null {
  const trimmedName = draft.name.trim();
  if (trimmedName.length === 0) {
    return 'Macro name is required.';
  }
  if (trimmedName.length > MACRO_NAME_MAX_LENGTH) {
    return `Name must be at most ${MACRO_NAME_MAX_LENGTH} characters.`;
  }

  const startMinutes = parseTimeToMinutes(draft.startTime);
  const endMinutes = parseTimeToMinutes(draft.endTime);
  if (startMinutes === null || endMinutes === null) {
    return 'Enter valid start and end times (HH:MM).';
  }
  if (endMinutes <= startMinutes) {
    return 'End time must be after start time.';
  }

  return null;
}

/**
 * Normalizes, caps (at `MAX_CUSTOM_MACROS`), and chronologically sorts user macro configs
 * into runtime `IctMacroDefinition` entries.
 *
 * @param configs - Configured macro items from AppSettings.
 */
export function normalizeMacroConfigs(
  configs: readonly IctMacroConfig[],
): IctMacroDefinition[] {
  const normalized: IctMacroDefinition[] = [];

  for (const cfg of configs) {
    if (normalized.length >= MAX_CUSTOM_MACROS) break;
    const trimmedName = cfg.name.trim().slice(0, MACRO_NAME_MAX_LENGTH);
    const startMinutes = parseTimeToMinutes(cfg.startTime);
    const endMinutes = parseTimeToMinutes(cfg.endTime);

    if (!trimmedName || startMinutes === null || endMinutes === null || endMinutes <= startMinutes) {
      continue;
    }

    normalized.push({
      id: cfg.id,
      name: trimmedName,
      windowLabel: `${cfg.startTime.trim()}–${cfg.endTime.trim()}`,
      startMinutes,
      endMinutes,
    });
  }

  normalized.sort((a, b) => a.startMinutes - b.startMinutes || a.endMinutes - b.endMinutes);
  return normalized;
}

/**
 * Evaluates whether a configured ICT Macro window is currently active in New York time
 * (`America/New_York`), how much time remains, and when the next Macro begins
 * (flagging `isImminent` within 10 minutes).
 *
 * @param epochMs - Current epoch timestamp in milliseconds.
 * @param macros - Optional custom macro list; defaults to `DEFAULT_MACROS`.
 */
export function getIctMacroStatus(
  epochMs: number,
  macros: readonly IctMacroConfig[] = DEFAULT_MACROS,
): IctMacroStatus {
  const activeList = normalizeMacroConfigs(macros);
  if (activeList.length === 0) {
    return {
      activeMacro: null,
      remainingSeconds: null,
      nextMacro: null,
      nextStartsInSeconds: null,
      isImminent: false,
    };
  }

  const secondsInDay = 24 * 3600;
  const nowSec = getNewYorkSecondsOfDay(epochMs);

  for (let i = 0; i < activeList.length; i += 1) {
    const macro = activeList[i];
    const startSec = macro.startMinutes * 60;
    const endSec = macro.endMinutes * 60;

    if (nowSec >= startSec && nowSec < endSec) {
      const nextMacro =
        activeList.find((item) => item.startMinutes * 60 > nowSec) ?? activeList[0];
      const nextStartSec = nextMacro.startMinutes * 60;
      const nextStartsInSeconds =
        nextStartSec > nowSec ? nextStartSec - nowSec : nextStartSec - nowSec + secondsInDay;

      return {
        activeMacro: macro,
        remainingSeconds: endSec - nowSec,
        nextMacro,
        nextStartsInSeconds,
        isImminent: false,
      };
    }
  }

  const upcoming = activeList.find((macro) => macro.startMinutes * 60 > nowSec) ?? activeList[0];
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
