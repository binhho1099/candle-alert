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
            macros: default_macros(),
        }
    }
}

impl AppSettings {
    pub fn to_scheduler_settings(&self) -> SchedulerSettings {
        SchedulerSettings {
            timeframes: self.timeframes.clone(),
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
