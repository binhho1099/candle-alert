use chrono::{DateTime, Local, Offset, TimeZone, Utc};
use chrono_tz::Tz;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord, Serialize, Deserialize)]
pub enum Timeframe {
    M1,
    M5,
    M15,
    H1,
    H4,
}

pub const ALL_TIMEFRAMES: [Timeframe; 5] = [
    Timeframe::M1,
    Timeframe::M5,
    Timeframe::M15,
    Timeframe::H1,
    Timeframe::H4,
];

impl Timeframe {
    /// Returns the candle period in milliseconds.
    pub fn period_ms(self) -> i64 {
        match self {
            Timeframe::M1 => 60 * 1000,
            Timeframe::M5 => 5 * 60 * 1000,
            Timeframe::M15 => 15 * 60 * 1000,
            Timeframe::H1 => 60 * 60 * 1000,
            Timeframe::H4 => 4 * 60 * 60 * 1000,
        }
    }

    /// Returns severity rank (M1 = 1, M5 = 2, M15 = 3, H1 = 4, H4 = 5).
    pub fn rank(self) -> u8 {
        match self {
            Timeframe::M1 => 1,
            Timeframe::M5 => 2,
            Timeframe::M15 => 3,
            Timeframe::H1 => 4,
            Timeframe::H4 => 5,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CandleBoundary {
    pub timeframe: Timeframe,
    pub next_close_ms: i64,
    pub remaining_ms: i64,
}

/// Detects the machine's IANA timezone name (e.g. "Asia/Ho_Chi_Minh").
pub fn get_local_timezone() -> String {
    iana_time_zone::get_timezone().unwrap_or_else(|_| "UTC".to_string())
}

/// Computes the UTC offset in milliseconds at `epoch_ms` for an optional IANA timezone.
/// When `timezone` is `None`, uses the operating system's local timezone.
pub fn get_timezone_offset_ms(epoch_ms: i64, timezone: Option<&str>) -> i64 {
    let utc_dt = DateTime::<Utc>::from_timestamp_millis(epoch_ms)
        .unwrap_or_else(Utc::now);

    if let Some(tz_name) = timezone {
        if let Ok(tz) = tz_name.parse::<Tz>() {
            let zoned = tz.from_utc_datetime(&utc_dt.naive_utc());
            return i64::from(zoned.offset().fix().local_minus_utc()) * 1000;
        }
    }

    let local_dt: DateTime<Local> = utc_dt.with_timezone(&Local);
    i64::from(local_dt.offset().local_minus_utc()) * 1000
}

/// Calculates the next absolute candle-close Unix timestamp in milliseconds strictly
/// after `now_ms`, aligned to exact local wall-clock candle boundaries.
pub fn get_next_candle_close_ms(
    now_ms: i64,
    timeframe: Timeframe,
    timezone: Option<&str>,
) -> i64 {
    let period_ms = timeframe.period_ms();
    let offset_ms = get_timezone_offset_ms(now_ms, timezone);
    let local_epoch_ms = now_ms + offset_ms;
    let next_local_boundary_ms = (local_epoch_ms.div_euclid(period_ms) + 1) * period_ms;
    next_local_boundary_ms - offset_ms
}

/// Returns remaining milliseconds until `target_close_ms`, clamped to >= 0.
pub fn get_remaining_ms(now_ms: i64, target_close_ms: i64) -> i64 {
    (target_close_ms - now_ms).max(0)
}

/// Builds current boundaries for M5, M15, and H1.
pub fn build_all_boundaries(
    now_ms: i64,
    timezone: Option<&str>,
) -> HashMap<Timeframe, CandleBoundary> {
    let mut map = HashMap::with_capacity(3);
    for tf in ALL_TIMEFRAMES {
        let next_close_ms = get_next_candle_close_ms(now_ms, tf, timezone);
        map.insert(
            tf,
            CandleBoundary {
                timeframe: tf,
                next_close_ms,
                remaining_ms: get_remaining_ms(now_ms, next_close_ms),
            },
        );
    }
    map
}

/// Returns the highest severity timeframe from a slice.
pub fn pick_highest_severity(timeframes: &[Timeframe]) -> Timeframe {
    timeframes
        .iter()
        .copied()
        .max_by_key(|tf| tf.rank())
        .unwrap_or(Timeframe::M5)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn parse_ms(iso: &str) -> i64 {
        DateTime::parse_from_rfc3339(iso)
            .expect("valid rfc3339")
            .timestamp_millis()
    }

    fn format_in_tz(epoch_ms: i64, tz_name: &str) -> String {
        let tz: Tz = tz_name.parse().expect("valid tz");
        let utc = DateTime::<Utc>::from_timestamp_millis(epoch_ms).expect("valid ts");
        utc.with_timezone(&tz).format("%H:%M:%S%.3f").to_string()
    }

    #[test]
    fn calculates_m5_boundaries() {
        let tz = "Asia/Ho_Chi_Minh";
        assert_eq!(
            format_in_tz(
                get_next_candle_close_ms(parse_ms("2026-12-11T11:23:41+07:00"), Timeframe::M5, Some(tz)),
                tz
            ),
            "11:25:00.000"
        );
        assert_eq!(
            format_in_tz(
                get_next_candle_close_ms(parse_ms("2026-12-11T11:25:00+07:00"), Timeframe::M5, Some(tz)),
                tz
            ),
            "11:30:00.000"
        );
        assert_eq!(
            format_in_tz(
                get_next_candle_close_ms(parse_ms("2026-12-11T11:29:59+07:00"), Timeframe::M5, Some(tz)),
                tz
            ),
            "11:30:00.000"
        );
    }

    #[test]
    fn calculates_m15_boundaries() {
        let tz = "Asia/Ho_Chi_Minh";
        assert_eq!(
            format_in_tz(
                get_next_candle_close_ms(parse_ms("2026-12-11T11:23:41+07:00"), Timeframe::M15, Some(tz)),
                tz
            ),
            "11:30:00.000"
        );
        assert_eq!(
            format_in_tz(
                get_next_candle_close_ms(parse_ms("2026-12-11T11:30:00+07:00"), Timeframe::M15, Some(tz)),
                tz
            ),
            "11:45:00.000"
        );
        assert_eq!(
            format_in_tz(
                get_next_candle_close_ms(parse_ms("2026-12-11T11:44:59+07:00"), Timeframe::M15, Some(tz)),
                tz
            ),
            "11:45:00.000"
        );
    }

    #[test]
    fn calculates_h1_boundaries() {
        let tz = "Asia/Ho_Chi_Minh";
        assert_eq!(
            format_in_tz(
                get_next_candle_close_ms(parse_ms("2026-12-11T11:23:41+07:00"), Timeframe::H1, Some(tz)),
                tz
            ),
            "12:00:00.000"
        );
        assert_eq!(
            format_in_tz(
                get_next_candle_close_ms(parse_ms("2026-12-11T11:59:59+07:00"), Timeframe::H1, Some(tz)),
                tz
            ),
            "12:00:00.000"
        );
        assert_eq!(
            format_in_tz(
                get_next_candle_close_ms(parse_ms("2026-12-11T12:00:00+07:00"), Timeframe::H1, Some(tz)),
                tz
            ),
            "13:00:00.000"
        );
    }

    #[test]
    fn handles_dst_spring_forward_and_fall_back() {
        let ny = "America/New_York";
        let before_spring = parse_ms("2026-03-08T01:59:59-05:00");
        let spring_h1 = get_next_candle_close_ms(before_spring, Timeframe::H1, Some(ny));
        assert_eq!(spring_h1 - before_spring, 1000);
        assert_eq!(format_in_tz(spring_h1, ny), "03:00:00.000");

        let before_fall = parse_ms("2026-11-01T01:59:59-04:00");
        let fall_h1 = get_next_candle_close_ms(before_fall, Timeframe::H1, Some(ny));
        assert_eq!(fall_h1 - before_fall, 1000);
        assert_eq!(format_in_tz(fall_h1, ny), "01:00:00.000");
    }

    #[test]
    fn handles_half_hour_timezone() {
        let kolkata = "Asia/Kolkata";
        let now = parse_ms("2026-12-11T11:23:41+05:30");
        assert_eq!(
            format_in_tz(get_next_candle_close_ms(now, Timeframe::H1, Some(kolkata)), kolkata),
            "12:00:00.000"
        );
    }
}
