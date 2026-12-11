#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

/// On Linux Wayland sessions where XWayland (`DISPLAY`) is available, default to the X11 GTK
/// backend unless `GDK_BACKEND` is explicitly set so `alwaysOnTop` and saved window positions work.
#[cfg(target_os = "linux")]
fn configure_linux_display_backend() {
    let has_override = std::env::var_os("GDK_BACKEND").is_some();
    let is_wayland = std::env::var_os("WAYLAND_DISPLAY").is_some();
    let has_xwayland = std::env::var_os("DISPLAY").is_some();

    if !has_override && is_wayland && has_xwayland {
        std::env::set_var("GDK_BACKEND", "x11");
    }
}

fn main() {
    #[cfg(target_os = "linux")]
    configure_linux_display_backend();

    candle_alert_lib::run()
}
