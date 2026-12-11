use crate::candle_time::get_local_timezone;
use chrono::Utc;
use serde::{Deserialize, Serialize};
#[cfg(any(target_os = "linux", target_os = "windows"))]
use std::process::Command;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClockDiagnostics {
    pub system_time_ms: i64,
    pub timezone: String,
    pub ntp_synced: Option<bool>,
    pub status_label: String,
    pub warning: Option<String>,
}

/// Reads current system clock, IANA timezone, and OS NTP sync state (Linux `timedatectl` or Windows `w32tm`).
pub fn read_clock_diagnostics() -> ClockDiagnostics {
    let system_time_ms = Utc::now().timestamp_millis();
    let timezone = get_local_timezone();
    let ntp_synced = detect_os_ntp_sync();

    let (status_label, warning) = match ntp_synced {
        Some(true) => ("Synchronized (NTP)".to_string(), None),
        Some(false) => (
            "Unsynchronized".to_string(),
            Some(unsynced_warning_message().to_string()),
        ),
        None => (
            "Running (Sync status unavailable)".to_string(),
            Some(
                "Could not verify OS NTP sync status. Verify your system clock is accurate."
                    .to_string(),
            ),
        ),
    };

    ClockDiagnostics {
        system_time_ms,
        timezone,
        ntp_synced,
        status_label,
        warning,
    }
}

fn unsynced_warning_message() -> &'static str {
    #[cfg(target_os = "windows")]
    {
        "System clock is not NTP-synchronized. Enable 'Set time automatically' in Windows Date & Time settings."
    }
    #[cfg(not(target_os = "windows"))]
    {
        "System clock is not NTP-synchronized. Enable time sync (timedatectl set-ntp true) to ensure exact candle boundaries."
    }
}

#[cfg(target_os = "linux")]
fn detect_os_ntp_sync() -> Option<bool> {
    let output = Command::new("timedatectl")
        .args(["show", "-p", "NTPSynchronized", "--value"])
        .output()
        .ok()?;

    if !output.status.success() {
        return None;
    }

    let raw = String::from_utf8_lossy(&output.stdout).trim().to_lowercase();
    match raw.as_str() {
        "yes" | "true" | "1" => Some(true),
        "no" | "false" | "0" => Some(false),
        _ => None,
    }
}

#[cfg(target_os = "windows")]
fn detect_os_ntp_sync() -> Option<bool> {
    use std::os::windows::process::CommandExt;

    const CREATE_NO_WINDOW: u32 = 0x0800_0000;

    let output = Command::new("w32tm")
        .args(["/query", "/status"])
        .creation_flags(CREATE_NO_WINDOW)
        .output()
        .ok()?;

    if !output.status.success() {
        return None;
    }

    let raw = String::from_utf8_lossy(&output.stdout);
    parse_w32tm_status(&raw)
}

#[cfg(not(any(target_os = "linux", target_os = "windows")))]
fn detect_os_ntp_sync() -> Option<bool> {
    None
}

/// Parses `w32tm /query /status` output to determine whether Windows time is NTP-synchronized.
#[cfg_attr(not(target_os = "windows"), allow(dead_code))]
pub(crate) fn parse_w32tm_status(raw: &str) -> Option<bool> {
    let lower = raw.to_lowercase();
    if lower.contains("not synchronized")
        || lower.contains("local cmos clock")
        || lower.contains("free-running system clock")
    {
        return Some(false);
    }

    for line in lower.lines() {
        let trimmed = line.trim();
        if let Some(source) = trimmed.strip_prefix("source:") {
            let value = source.trim();
            if !value.is_empty() {
                return Some(true);
            }
        }
    }

    None
}

#[cfg(test)]
mod tests {
    use super::parse_w32tm_status;

    #[test]
    fn parses_synced_windows_time_status() {
        let sample = "\
Leap Indicator: 0(no warning)
Stratum: 3 (secondary reference - syncd by (S)NTP)
Source: time.windows.com,0x9
";
        assert_eq!(parse_w32tm_status(sample), Some(true));
    }

    #[test]
    fn parses_unsynced_windows_time_status() {
        let sample = "\
Leap Indicator: 3(not synchronized)
Stratum: 0 (unspecified)
Source: Local CMOS Clock
";
        assert_eq!(parse_w32tm_status(sample), Some(false));
    }
}
