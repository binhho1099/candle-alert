#[cfg(target_os = "linux")]
use std::fs;
#[cfg(target_os = "linux")]
use std::path::PathBuf;

#[cfg(target_os = "linux")]
fn desktop_entry_path() -> Option<PathBuf> {
    dirs::config_dir().map(|dir| dir.join("autostart").join("candle-alert.desktop"))
}

/// Enables or disables Ubuntu/XDG autostart by managing `~/.config/autostart/candle-alert.desktop`.
#[cfg(target_os = "linux")]
pub fn set_autostart(enabled: bool) -> Result<(), String> {
    let path = desktop_entry_path()
        .ok_or_else(|| "Unable to resolve XDG autostart directory".to_string())?;

    if !enabled {
        if path.exists() {
            fs::remove_file(&path).map_err(|err| err.to_string())?;
        }
        return Ok(());
    }

    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|err| err.to_string())?;
    }

    let exe_path = std::env::current_exe().map_err(|err| err.to_string())?;
    let exe_str = exe_path.to_string_lossy();
    let content = format!(
        "[Desktop Entry]\nType=Application\nName=Candle Alert\nComment=Floating M5/M15/H1 candle close alert widget\nExec=\"{}\"\nTerminal=false\nX-GNOME-Autostart-enabled=true\n",
        exe_str
    );

    fs::write(&path, content).map_err(|err| err.to_string())
}

/// Enables or disables Windows autostart via the current-user Run registry key.
#[cfg(target_os = "windows")]
pub fn set_autostart(enabled: bool) -> Result<(), String> {
    use std::os::windows::process::CommandExt;
    use std::process::Command;

    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    const RUN_KEY: &str = r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run";
    const VALUE_NAME: &str = "CandleAlert";

    if !enabled {
        let query = Command::new("reg")
            .args(["query", RUN_KEY, "/v", VALUE_NAME])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
            .map_err(|err| err.to_string())?;

        if !query.status.success() {
            return Ok(());
        }

        let output = Command::new("reg")
            .args(["delete", RUN_KEY, "/v", VALUE_NAME, "/f"])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
            .map_err(|err| err.to_string())?;

        if !output.status.success() {
            let stderr = String::from_utf8_lossy(&output.stderr);
            return Err(format!("Failed to disable Windows autostart: {}", stderr.trim()));
        }
        return Ok(());
    }

    let exe_path = std::env::current_exe().map_err(|err| err.to_string())?;
    let exe_arg = format!("\"{}\"", exe_path.to_string_lossy());

    let output = Command::new("reg")
        .args(["add", RUN_KEY, "/v", VALUE_NAME, "/t", "REG_SZ", "/d", &exe_arg, "/f"])
        .creation_flags(CREATE_NO_WINDOW)
        .output()
        .map_err(|err| err.to_string())?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("Failed to enable Windows autostart: {}", stderr.trim()));
    }
    Ok(())
}

/// Fallback no-op for unsupported operating systems.
#[cfg(not(any(target_os = "linux", target_os = "windows")))]
pub fn set_autostart(_enabled: bool) -> Result<(), String> {
    Ok(())
}
