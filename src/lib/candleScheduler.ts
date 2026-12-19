import {
  MAX_ALERT_GRACE_MS,
  SCHEDULER_MAX_STEP_MS,
  TIMEFRAMES,
} from '../constants/candle';
import type {
  AppSettings,
  CandleAlertEvent,
  CandleBoundary,
  SchedulerSnapshot,
  Timeframe,
} from '../types/candle';
import {
  getLocalTimeZone,
  getNextCandleCloseMs,
  getRemainingMs,
  pickHighestSeverity,
  sortTimeframes,
} from './candleTime';

export interface SchedulerClock {
  now: () => number;
  getTimeZone?: () => string;
}

export interface SchedulerCallbacks {
  onAlert?: (event: CandleAlertEvent) => void;
  onTick?: (snapshot: SchedulerSnapshot) => void;
  onSleepWake?: (missedMs: number) => void;
}

export interface CandleSchedulerOptions {
  settings: AppSettings;
  clock?: SchedulerClock;
  callbacks?: SchedulerCallbacks;
  maxGraceMs?: number;
}

/**
 * Wall-clock verified candle scheduler.
 *
 * Uses absolute target timestamps as the single source of truth.
 * Combines simultaneous timeframe closes into a single alert, supports
 * per-timeframe pre-alerts, tolerates minor timer delays/CPU load, and
 * recalculates boundaries cleanly after OS sleep/wake or timezone changes.
 */
export class CandleScheduler {
  private settings: AppSettings;
  private readonly clock: SchedulerClock;
  private readonly callbacks: SchedulerCallbacks;
  private readonly maxGraceMs: number;

  private targets: Record<Timeframe, number>;
  private preAlertFiredFor: Record<Timeframe, number | null>;
  private activeTimeZone: string;
  private lastAlert: CandleAlertEvent | null = null;
  private sleepWakeCount = 0;
  private alertSeq = 0;
  private timerId: ReturnType<typeof setTimeout> | null = null;
  private running = false;

  /**
   * Creates a new scheduler initialized to the next absolute candle boundaries.
   *
   * @param options - Configuration object `{ settings, clock?, callbacks?, maxGraceMs? }`.
   */
  constructor(options: CandleSchedulerOptions) {
    this.settings = options.settings;
    this.clock = options.clock ?? { now: () => Date.now() };
    this.callbacks = options.callbacks ?? {};
    this.maxGraceMs = options.maxGraceMs ?? MAX_ALERT_GRACE_MS;

    const nowMs = this.clock.now();
    this.activeTimeZone = this.detectTimeZone();
    this.targets = {} as Record<Timeframe, number>;
    this.preAlertFiredFor = {} as Record<Timeframe, number | null>;
    for (const tf of TIMEFRAMES) {
      this.targets[tf] = getNextCandleCloseMs(nowMs, tf, this.activeTimeZone);
      this.preAlertFiredFor[tf] = null;
    }
  }

  /**
   * Starts the background timer loop.
   */
  public start(): void {
    if (this.running) return;
    this.running = true;
    this.evaluateAt(this.clock.now());
    this.armNextWake();
  }

  /**
   * Stops the background timer loop.
   */
  public stop(): void {
    this.running = false;
    if (this.timerId !== null) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  /**
   * Updates scheduler settings without resetting valid target timestamps.
   *
   * @param nextSettings - Updated application settings object.
   */
  public updateSettings(nextSettings: AppSettings): void {
    this.settings = nextSettings;
    if (this.running) {
      this.evaluateAt(this.clock.now());
      this.armNextWake();
    }
  }

  /**
   * Returns a point-in-time snapshot of all candle boundaries and diagnostics.
   *
   * @param nowMs - Optional timestamp override; defaults to `clock.now()`.
   */
  public getSnapshot(nowMs?: number): SchedulerSnapshot {
    const currentMs = nowMs ?? this.clock.now();
    const boundaries = {} as Record<Timeframe, CandleBoundary>;
    for (const tf of TIMEFRAMES) {
      const nextCloseMs = this.targets[tf];
      boundaries[tf] = {
        timeframe: tf,
        nextCloseMs,
        remainingMs: getRemainingMs(currentMs, nextCloseMs),
      };
    }

    return {
      nowMs: currentMs,
      timezone: this.activeTimeZone,
      boundaries,
      lastAlert: this.lastAlert,
      sleepWakeCount: this.sleepWakeCount,
    };
  }

  /**
   * Evaluates current wall-clock time against stored absolute targets.
   * Can be called deterministically in tests or automatically by the timer loop.
   *
   * @param nowMs - Current wall-clock timestamp in Unix milliseconds.
   */
  public evaluateAt(nowMs: number): CandleAlertEvent[] {
    const emitted: CandleAlertEvent[] = [];

    const detectedZone = this.detectTimeZone();
    if (detectedZone !== this.activeTimeZone) {
      this.activeTimeZone = detectedZone;
      this.recalculateAllTargets(nowMs);
    }

    const dueCloseTimeframes: Timeframe[] = [];
    let earliestExpectedCloseMs = Number.POSITIVE_INFINITY;
    let sleepDetectedMs = 0;

    for (const tf of TIMEFRAMES) {
      const targetMs = this.targets[tf];
      if (nowMs >= targetMs) {
        const lagMs = nowMs - targetMs;
        if (lagMs > this.maxGraceMs) {
          sleepDetectedMs = Math.max(sleepDetectedMs, lagMs);
          this.targets[tf] = getNextCandleCloseMs(nowMs, tf, this.activeTimeZone);
          this.preAlertFiredFor[tf] = null;
        } else {
          if (this.settings.timeframes[tf]?.enabled && !this.settings.paused) {
            dueCloseTimeframes.push(tf);
            if (targetMs < earliestExpectedCloseMs) {
              earliestExpectedCloseMs = targetMs;
            }
          }
          this.targets[tf] = getNextCandleCloseMs(nowMs, tf, this.activeTimeZone);
          this.preAlertFiredFor[tf] = null;
        }
      }
    }

    if (sleepDetectedMs > 0) {
      this.sleepWakeCount += 1;
      if (this.callbacks.onSleepWake) {
        this.callbacks.onSleepWake(sleepDetectedMs);
      }
    }

    if (dueCloseTimeframes.length > 0) {
      const sorted = sortTimeframes(dueCloseTimeframes);
      const alertEvent: CandleAlertEvent = {
        id: this.nextAlertId(),
        kind: 'close',
        timeframes: sorted,
        severity: pickHighestSeverity(sorted),
        expectedCloseMs: earliestExpectedCloseMs,
        actualTriggerMs: nowMs,
        driftMs: nowMs - earliestExpectedCloseMs,
      };
      this.lastAlert = alertEvent;
      emitted.push(alertEvent);
      if (this.callbacks.onAlert) {
        this.callbacks.onAlert(alertEvent);
      }
    }

    if (!this.settings.paused) {
      const duePreAlerts: Timeframe[] = [];
      let preTargetCloseMs = Number.POSITIVE_INFINITY;
      let preSeconds = 0;

      for (const tf of TIMEFRAMES) {
        const tfConfig = this.settings.timeframes[tf];
        if (!tfConfig || !tfConfig.enabled || !tfConfig.preAlertEnabled || tfConfig.preAlertSeconds <= 0) {
          continue;
        }
        const targetMs = this.targets[tf];
        const preTriggerMs = targetMs - tfConfig.preAlertSeconds * 1000;
        const alreadyFired = this.preAlertFiredFor[tf] === targetMs;

        if (!alreadyFired && nowMs >= preTriggerMs && nowMs < targetMs) {
          this.preAlertFiredFor[tf] = targetMs;
          duePreAlerts.push(tf);
          if (targetMs < preTargetCloseMs) {
            preTargetCloseMs = targetMs;
            preSeconds = tfConfig.preAlertSeconds;
          }
        }
      }

      if (duePreAlerts.length > 0) {
        const sorted = sortTimeframes(duePreAlerts);
        const preEvent: CandleAlertEvent = {
          id: this.nextAlertId(),
          kind: 'pre-alert',
          timeframes: sorted,
          severity: pickHighestSeverity(sorted),
          expectedCloseMs: preTargetCloseMs,
          actualTriggerMs: nowMs,
          driftMs: 0,
          secondsBeforeClose: preSeconds,
        };
        emitted.push(preEvent);
        if (this.callbacks.onAlert) {
          this.callbacks.onAlert(preEvent);
        }
      }
    }

    if (this.callbacks.onTick) {
      this.callbacks.onTick(this.getSnapshot(nowMs));
    }

    return emitted;
  }

  /**
   * Forces recalculation of all candle boundaries from the given timestamp.
   *
   * @param nowMs - Current wall-clock timestamp in Unix milliseconds.
   */
  public recalculateAllTargets(nowMs: number): void {
    for (const tf of TIMEFRAMES) {
      this.targets[tf] = getNextCandleCloseMs(nowMs, tf, this.activeTimeZone);
      this.preAlertFiredFor[tf] = null;
    }
  }

  private detectTimeZone(): string {
    if (this.clock.getTimeZone) {
      return this.clock.getTimeZone();
    }
    return getLocalTimeZone();
  }

  private nextAlertId(): string {
    this.alertSeq += 1;
    return `alert-${this.alertSeq}-${this.clock.now()}`;
  }

  private computeNextWakeDelayMs(nowMs: number): number {
    let earliestMs = nowMs + SCHEDULER_MAX_STEP_MS;

    for (const tf of TIMEFRAMES) {
      const targetMs = this.targets[tf];
      if (targetMs < earliestMs) {
        earliestMs = targetMs;
      }

      const tfConfig = this.settings.timeframes[tf];
      if (
        tfConfig.enabled &&
        tfConfig.preAlertEnabled &&
        tfConfig.preAlertSeconds > 0 &&
        this.preAlertFiredFor[tf] !== targetMs
      ) {
        const preMs = targetMs - tfConfig.preAlertSeconds * 1000;
        if (preMs > nowMs && preMs < earliestMs) {
          earliestMs = preMs;
        }
      }
    }

    return Math.max(10, Math.min(SCHEDULER_MAX_STEP_MS, earliestMs - nowMs));
  }

  private armNextWake(): void {
    if (!this.running) return;
    if (this.timerId !== null) {
      clearTimeout(this.timerId);
    }

    const delayMs = this.computeNextWakeDelayMs(this.clock.now());
    this.timerId = setTimeout(() => {
      if (!this.running) return;
      this.evaluateAt(this.clock.now());
      this.armNextWake();
    }, delayMs);
  }
}
