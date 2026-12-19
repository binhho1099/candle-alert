use candle_core::{SchedulerSettings, Timeframe, TimeframeConfig};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;

fn default_theme() -> String {
    "dark".to_string()
}

fn default_sound_preset() -> String {
    "chime".to_string()
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct IctKillzoneConfig {
    pub id: String,
    pub name: String,
    pub start_time: String,
    pub end_time: String,
    pub tone: String,
    #[serde(default = "default_true")]
    pub enabled: bool,
}

fn default_killzones() -> Vec<IctKillzoneConfig> {
    vec![
        IctKillzoneConfig {
            id: "london".to_string(),
            name: "London".to_string(),
            start_time: "02:00".to_string(),
            end_time: "05:00".to_string(),
            tone: "london".to_string(),
            enabled: true,
        },
        IctKillzoneConfig {
            id: "ny-am".to_string(),
            name: "NY AM".to_string(),
            start_time: "09:30".to_string(),
            end_time: "11:00".to_string(),
            tone: "ny-am".to_string(),
            enabled: true,
        },
        IctKillzoneConfig {
            id: "ny-pm".to_string(),
            name: "NY PM".to_string(),
            start_time: "13:30".to_string(),
            end_time: "16:00".to_string(),
            tone: "ny-pm".to_string(),
            enabled: true,
        },
        IctKillzoneConfig {
            id: "asia".to_string(),
            name: "Asia".to_string(),
            start_time: "20:00".to_string(),
            end_time: "00:00".to_string(),
            tone: "asia".to_string(),
            enabled: true,
        },
    ]
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct IctMacroConfig {
    pub id: String,
    pub name: String,
    pub start_time: String,
    pub end_time: String,
}

fn default_macros() -> Vec<IctMacroConfig> {
    vec![
        IctMacroConfig {
            id: "ny-am-1".to_string(),
            name: "NY AM Macro 1".to_string(),
            start_time: "09:50".to_string(),
            end_time: "10:10".to_string(),
        },
        IctMacroConfig {
            id: "ny-am-2".to_string(),
            name: "NY AM Macro 2".to_string(),
            start_time: "10:50".to_string(),
            end_time: "11:10".to_string(),
        },
    ]
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub timeframes: HashMap<Timeframe, TimeframeConfig>,
    pub sound_enabled: bool,
    pub volume: f32,
    #[serde(default = "default_sound_preset")]
    pub sound_preset: String,
    pub always_on_top: bool,
    pub start_with_system: bool,
    pub debug_mode: bool,
    pub paused: bool,
    #[serde(default = "default_theme")]
    pub theme: String,
    #[serde(default = "default_true")]
    pub show_ny_clock: bool,
    #[serde(default = "default_true")]
    pub show_killzones: bool,
    #[serde(default = "default_true")]
    pub show_macros: bool,
    #[serde(default = "default_true")]
    pub weekend_mode: bool,
    #[serde(default = "default_killzones")]
    pub killzones: Vec<IctKillzoneConfig>,
    #[serde(default = "default_macros")]
    pub macros: Vec<IctMacroConfig>,
}

impl Default for AppSettings {
    fn default() -> Self {
        let base = SchedulerSettings::default();
        Self {
            timeframes: base.timeframes,
            sound_enabled: true,
            volume: 0.7,
            sound_preset: default_sound_preset(),
            always_on_top: true,
            start_with_system: false,
            debug_mode: false,
            paused: false,
            theme: default_theme(),
            show_ny_clock: true,
            show_killzones: true,
            show_macros: true,
            weekend_mode: true,
            killzones: default_killzones(),
            macros: default_macros(),
        }
    }
}

impl AppSettings {
    pub fn to_scheduler_settings(&self) -> SchedulerSettings {
        let mut merged = SchedulerSettings::default().timeframes;
        for (tf, cfg) in &self.timeframes {
            merged.insert(*tf, cfg.clone());
        }
        SchedulerSettings {
            timeframes: merged,
            paused: self.paused,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WindowPosition {
    pub x: i32,
    pub y: i32,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PersistedConfig {
    pub settings: AppSettings,
    pub window_position: Option<WindowPosition>,
}

fn config_file_path() -> Option<PathBuf> {
    dirs::config_dir().map(|dir| dir.join("candle-alert").join("config.json"))
}

pub fn load_config() -> PersistedConfig {
    let Some(path) = config_file_path() else {
        return PersistedConfig::default();
    };
    let Ok(raw) = fs::read_to_string(path) else {
        return PersistedConfig::default();
    };
    serde_json::from_str(&raw).unwrap_or_default()
}

pub fn save_config(config: &PersistedConfig) -> Result<(), String> {
    let path = config_file_path().ok_or_else(|| "Unable to resolve XDG config directory".to_string())?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|err| err.to_string())?;
    }
    let json = serde_json::to_string_pretty(config).map_err(|err| err.to_string())?;
    fs::write(path, json).map_err(|err| err.to_string())
}
