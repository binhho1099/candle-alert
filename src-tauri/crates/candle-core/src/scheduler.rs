use crate::candle_time::{
    get_next_candle_close_ms, get_remaining_ms, pick_highest_severity, CandleBoundary, Timeframe,
    ALL_TIMEFRAMES,
};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

pub const MAX_ALERT_GRACE_MS: i64 = 15_000;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TimeframeConfig {
    pub enabled: bool,
    pub pre_alert_enabled: bool,
    pub pre_alert_seconds: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SchedulerSettings {
    pub timeframes: HashMap<Timeframe, TimeframeConfig>,
    pub paused: bool,
}

impl Default for SchedulerSettings {
    fn default() -> Self {
        let mut timeframes = HashMap::new();
        timeframes.insert(
            Timeframe::M1,
            TimeframeConfig {
                enabled: false,
                pre_alert_enabled: false,
                pre_alert_seconds: 5,
            },
        );
        timeframes.insert(
            Timeframe::M5,
            TimeframeConfig {
                enabled: true,
                pre_alert_enabled: false,
                pre_alert_seconds: 10,
            },
        );
        timeframes.insert(
            Timeframe::M15,
            TimeframeConfig {
                enabled: true,
                pre_alert_enabled: false,
                pre_alert_seconds: 30,
            },
        );
        timeframes.insert(
            Timeframe::H1,
            TimeframeConfig {
                enabled: true,
                pre_alert_enabled: false,
                pre_alert_seconds: 60,
            },
        );
        timeframes.insert(
            Timeframe::H4,
            TimeframeConfig {
                enabled: false,
                pre_alert_enabled: false,
                pre_alert_seconds: 120,
            },
        );
        Self {
            timeframes,
            paused: false,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum AlertKind {
    Close,
    PreAlert,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CandleAlertEvent {
    pub id: String,
    pub kind: AlertKind,
    pub timeframes: Vec<Timeframe>,
    pub severity: Timeframe,
    pub expected_close_ms: i64,
    pub actual_trigger_ms: i64,
    pub drift_ms: i64,
    pub seconds_before_close: Option<u32>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SchedulerSnapshot {
    pub now_ms: i64,
    pub timezone: String,
    pub boundaries: HashMap<Timeframe, CandleBoundary>,
    pub last_alert: Option<CandleAlertEvent>,
    pub sleep_wake_count: u64,
}

pub struct CandleScheduler {
    settings: SchedulerSettings,
    timezone: String,
    targets: HashMap<Timeframe, i64>,
    pre_alert_fired: HashMap<Timeframe, Option<i64>>,
    last_alert: Option<CandleAlertEvent>,
    sleep_wake_count: u64,
    alert_seq: u64,
    max_grace_ms: i64,
}

impl CandleScheduler {
    /// Creates a scheduler initialized to the next absolute candle boundaries after `now_ms`.
    pub fn new(now_ms: i64, timezone: String, settings: SchedulerSettings) -> Self {
        let mut targets = HashMap::with_capacity(3);
        let mut pre_alert_fired = HashMap::with_capacity(3);

        for tf in ALL_TIMEFRAMES {
            targets.insert(tf, get_next_candle_close_ms(now_ms, tf, Some(&timezone)));
            pre_alert_fired.insert(tf, None);
        }

        Self {
            settings,
            timezone,
            targets,
            pre_alert_fired,
            last_alert: None,
            sleep_wake_count: 0,
            alert_seq: 0,
            max_grace_ms: MAX_ALERT_GRACE_MS,
        }
    }

    pub fn update_settings(&mut self, settings: SchedulerSettings) {
        self.settings = settings;
    }

    pub fn set_timezone(&mut self, now_ms: i64, timezone: String) {
        if self.timezone != timezone {
            self.timezone = timezone;
            self.recalculate_all(now_ms);
        }
    }

    pub fn recalculate_all(&mut self, now_ms: i64) {
        for tf in ALL_TIMEFRAMES {
            self.targets
                .insert(tf, get_next_candle_close_ms(now_ms, tf, Some(&self.timezone)));
            self.pre_alert_fired.insert(tf, None);
        }
    }

    pub fn snapshot(&self, now_ms: i64) -> SchedulerSnapshot {
        let mut boundaries = HashMap::with_capacity(3);
        for tf in ALL_TIMEFRAMES {
            let next_close_ms = *self.targets.get(&tf).unwrap_or(&now_ms);
            boundaries.insert(
                tf,
                CandleBoundary {
                    timeframe: tf,
                    next_close_ms,
                    remaining_ms: get_remaining_ms(now_ms, next_close_ms),
                },
            );
        }

        SchedulerSnapshot {
            now_ms,
            timezone: self.timezone.clone(),
            boundaries,
            last_alert: self.last_alert.clone(),
            sleep_wake_count: self.sleep_wake_count,
        }
    }

    /// Evaluates wall-clock timestamp `now_ms` against absolute targets.
    /// Returns any combined close or pre-alert events triggered at `now_ms`.
    pub fn evaluate_at(&mut self, now_ms: i64) -> Vec<CandleAlertEvent> {
        let mut emitted = Vec::new();
        let mut due_closes = Vec::new();
        let mut earliest_expected = i64::MAX;
        let mut saw_sleep_wake = false;

        for tf in ALL_TIMEFRAMES {
            let target_ms = *self.targets.get(&tf).unwrap_or(&now_ms);
            if now_ms >= target_ms {
                let lag_ms = now_ms - target_ms;
                if lag_ms > self.max_grace_ms {
                    saw_sleep_wake = true;
                } else if !self.settings.paused
                    && self
                        .settings
                        .timeframes
                        .get(&tf)
                        .map(|cfg| cfg.enabled)
                        .unwrap_or(false)
                {
                    due_closes.push(tf);
                    if target_ms < earliest_expected {
                        earliest_expected = target_ms;
                    }
                }

                self.targets.insert(
                    tf,
                    get_next_candle_close_ms(now_ms, tf, Some(&self.timezone)),
                );
                self.pre_alert_fired.insert(tf, None);
            }
        }

        if saw_sleep_wake {
            self.sleep_wake_count += 1;
        }

        if !due_closes.is_empty() {
            due_closes.sort();
            self.alert_seq += 1;
            let event = CandleAlertEvent {
                id: format!("rust-alert-{}-{}", self.alert_seq, now_ms),
                kind: AlertKind::Close,
                severity: pick_highest_severity(&due_closes),
                timeframes: due_closes,
                expected_close_ms: earliest_expected,
                actual_trigger_ms: now_ms,
                drift_ms: now_ms - earliest_expected,
                seconds_before_close: None,
            };
            self.last_alert = Some(event.clone());
            emitted.push(event);
        }

        if !self.settings.paused {
            let mut due_pre = Vec::new();
            let mut pre_target_close = i64::MAX;
            let mut pre_seconds = 0u32;

            for tf in ALL_TIMEFRAMES {
                let Some(cfg) = self.settings.timeframes.get(&tf) else {
                    continue;
                };
                if !cfg.enabled || !cfg.pre_alert_enabled || cfg.pre_alert_seconds == 0 {
                    continue;
                }

                let target_ms = *self.targets.get(&tf).unwrap_or(&now_ms);
                let pre_trigger_ms = target_ms - i64::from(cfg.pre_alert_seconds) * 1000;
                let already_fired = self
                    .pre_alert_fired
                    .get(&tf)
                    .copied()
                    .flatten()
                    == Some(target_ms);

                if !already_fired && now_ms >= pre_trigger_ms && now_ms < target_ms {
                    self.pre_alert_fired.insert(tf, Some(target_ms));
                    due_pre.push(tf);
                    if target_ms < pre_target_close {
                        pre_target_close = target_ms;
                        pre_seconds = cfg.pre_alert_seconds;
                    }
                }
            }

            if !due_pre.is_empty() {
                due_pre.sort();
                self.alert_seq += 1;
                emitted.push(CandleAlertEvent {
                    id: format!("rust-pre-{}-{}", self.alert_seq, now_ms),
                    kind: AlertKind::PreAlert,
                    severity: pick_highest_severity(&due_pre),
                    timeframes: due_pre,
                    expected_close_ms: pre_target_close,
                    actual_trigger_ms: now_ms,
                    drift_ms: 0,
                    seconds_before_close: Some(pre_seconds),
                });
            }
        }

        emitted
    }

    /// Computes how many milliseconds the background thread should sleep before
    /// the next check (capped at `max_step_ms` so sleep/wake jumps are caught quickly).
    pub fn next_sleep_ms(&self, now_ms: i64, max_step_ms: u64) -> u64 {
        let mut earliest_ms = now_ms + i64::try_from(max_step_ms).unwrap_or(250);

        for tf in ALL_TIMEFRAMES {
            if let Some(&target_ms) = self.targets.get(&tf) {
                if target_ms < earliest_ms {
                    earliest_ms = target_ms;
                }
                if let Some(cfg) = self.settings.timeframes.get(&tf) {
                    if cfg.enabled && cfg.pre_alert_enabled && cfg.pre_alert_seconds > 0 {
                        let already_fired = self
                            .pre_alert_fired
                            .get(&tf)
                            .copied()
                            .flatten()
                            == Some(target_ms);
                        if !already_fired {
                            let pre_ms = target_ms - i64::from(cfg.pre_alert_seconds) * 1000;
                            if pre_ms > now_ms && pre_ms < earliest_ms {
                                earliest_ms = pre_ms;
                            }
                        }
                    }
                }
            }
        }

        let delta = (earliest_ms - now_ms).clamp(10, i64::try_from(max_step_ms).unwrap_or(250));
        u64::try_from(delta).unwrap_or(10)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use chrono::DateTime;

    fn ms(iso: &str) -> i64 {
        DateTime::parse_from_rfc3339(iso)
            .expect("valid rfc3339")
            .timestamp_millis()
    }

    #[test]
    fn fires_on_boundary_even_when_delayed_by_cpu_load() {
        let start = ms("2026-12-11T11:23:41.000+07:00");
        let mut scheduler = CandleScheduler::new(
            start,
            "Asia/Ho_Chi_Minh".to_string(),
            SchedulerSettings::default(),
        );

        assert!(scheduler.evaluate_at(ms("2026-12-11T11:24:59.999+07:00")).is_empty());

        let events = scheduler.evaluate_at(ms("2026-12-11T11:25:00.150+07:00"));
        assert_eq!(events.len(), 1);
        assert_eq!(events[0].kind, AlertKind::Close);
        assert_eq!(events[0].timeframes, vec![Timeframe::M5]);
        assert_eq!(events[0].drift_ms, 150);
    }

    #[test]
    fn combines_simultaneous_m5_m15_h1_closes() {
        let start = ms("2026-12-11T11:59:50.000+07:00");
        let mut scheduler = CandleScheduler::new(
            start,
            "Asia/Ho_Chi_Minh".to_string(),
            SchedulerSettings::default(),
        );

        let events = scheduler.evaluate_at(ms("2026-12-11T12:00:00.030+07:00"));
        assert_eq!(events.len(), 1);
        assert_eq!(
            events[0].timeframes,
            vec![Timeframe::M5, Timeframe::M15, Timeframe::H1]
        );
        assert_eq!(events[0].severity, Timeframe::H1);
    }

    #[test]
    fn recovers_cleanly_from_sleep_wake() {
        let start = ms("2026-12-11T11:23:00.000+07:00");
        let mut scheduler = CandleScheduler::new(
            start,
            "Asia/Ho_Chi_Minh".to_string(),
            SchedulerSettings::default(),
        );

        let wake = ms("2026-12-11T12:05:10.000+07:00");
        let events = scheduler.evaluate_at(wake);
        assert!(events.is_empty());
        let snap = scheduler.snapshot(wake);
        assert_eq!(snap.sleep_wake_count, 1);
        assert_eq!(
            snap.boundaries.get(&Timeframe::M5).unwrap().next_close_ms,
            ms("2026-12-11T12:10:00.000+07:00")
        );
    }
}
