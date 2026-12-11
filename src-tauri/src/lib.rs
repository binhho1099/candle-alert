mod autostart;
mod state;

use candle_core::{
    get_local_timezone, read_clock_diagnostics, AlertKind, CandleScheduler, ClockDiagnostics,
};
use chrono::Utc;
use state::{load_config, save_config, AppSettings, PersistedConfig, WindowPosition};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, LogicalSize, Manager, PhysicalPosition, State, WindowEvent};

struct SharedState {
    config: Mutex<PersistedConfig>,
    scheduler: Mutex<CandleScheduler>,
}

#[tauri::command]
fn get_settings(shared: State<'_, Arc<SharedState>>) -> Result<AppSettings, String> {
    let guard = shared.config.lock().map_err(|_| "State lock poisoned")?;
    Ok(guard.settings.clone())
}

#[tauri::command]
fn save_settings(
    app: AppHandle,
    shared: State<'_, Arc<SharedState>>,
    settings: AppSettings,
) -> Result<(), String> {
    {
        let mut cfg = shared.config.lock().map_err(|_| "State lock poisoned")?;
        cfg.settings = settings.clone();
        save_config(&cfg)?;
    }

    {
        let mut sched = shared.scheduler.lock().map_err(|_| "Scheduler lock poisoned")?;
        sched.update_settings(settings.to_scheduler_settings());
    }

    if let Some(window) = app.get_webview_window("main") {
        let _ = window.set_always_on_top(settings.always_on_top);
    }

    autostart::set_autostart(settings.start_with_system)?;
    let _ = app.emit("settings-updated", &settings);
    Ok(())
}

#[tauri::command]
fn get_clock_diagnostics() -> ClockDiagnostics {
    read_clock_diagnostics()
}

#[tauri::command]
fn minimize_widget(app: AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("main") {
        window.minimize().map_err(|err| err.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn quit_app(app: AppHandle) {
    app.exit(0);
}

#[tauri::command]
fn resize_widget(app: AppHandle, width: f64, height: f64) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("main") {
        window
            .set_size(LogicalSize::new(width, height))
            .map_err(|err| err.to_string())?;
    }
    Ok(())
}

fn show_main_widget(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

fn set_paused_from_tray(app: &AppHandle, shared: &Arc<SharedState>, paused: bool) {
    let updated = {
        let Ok(mut cfg) = shared.config.lock() else {
            return;
        };
        cfg.settings.paused = paused;
        let _ = save_config(&cfg);
        cfg.settings.clone()
    };

    if let Ok(mut sched) = shared.scheduler.lock() {
        sched.update_settings(updated.to_scheduler_settings());
    }
    let _ = app.emit("settings-updated", &updated);
}

fn spawn_scheduler_thread(app: AppHandle, shared: Arc<SharedState>) {
    thread::spawn(move || {
        let mut tz_check_counter: u32 = 0;

        loop {
            let now_ms = Utc::now().timestamp_millis();
            tz_check_counter = tz_check_counter.wrapping_add(1);

            let (events, snapshot, sleep_ms) = {
                let Ok(mut sched) = shared.scheduler.lock() else {
                    thread::sleep(Duration::from_millis(250));
                    continue;
                };

                if tz_check_counter % 40 == 0 {
                    sched.set_timezone(now_ms, get_local_timezone());
                }

                let events = sched.evaluate_at(now_ms);
                let snapshot = sched.snapshot(now_ms);
                let sleep_ms = sched.next_sleep_ms(now_ms, 200);
                (events, snapshot, sleep_ms)
            };

            for event in events {
                if event.kind == AlertKind::Close {
                    if let Some(window) = app.get_webview_window("main") {
                        let _ = window.request_user_attention(Some(
                            tauri::UserAttentionType::Informational,
                        ));
                    }
                }
                let _ = app.emit("candle-alert", &event);
            }
            let _ = app.emit("candle-tick", &snapshot);

            thread::sleep(Duration::from_millis(sleep_ms));
        }
    });
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let initial_config = load_config();
    let now_ms = Utc::now().timestamp_millis();
    let initial_tz = get_local_timezone();
    let scheduler = CandleScheduler::new(
        now_ms,
        initial_tz,
        initial_config.settings.to_scheduler_settings(),
    );

    let shared = Arc::new(SharedState {
        config: Mutex::new(initial_config.clone()),
        scheduler: Mutex::new(scheduler),
    });

    let shared_for_setup = Arc::clone(&shared);
    let shared_for_window = Arc::clone(&shared);

    tauri::Builder::default()
        .manage(shared)
        .invoke_handler(tauri::generate_handler![
            get_settings,
            save_settings,
            get_clock_diagnostics,
            minimize_widget,
            quit_app,
            resize_widget
        ])
        .setup(move |app| {
            let app_handle = app.handle().clone();

            if let Some(window) = app.get_webview_window("main") {
                let _ = window.set_always_on_top(initial_config.settings.always_on_top);
                if let Some(pos) = &initial_config.window_position {
                    let _ = window.set_position(PhysicalPosition::new(pos.x, pos.y));
                }
            }

            let show_item = MenuItem::with_id(app, "show", "Show Widget", true, None::<&str>)?;
            let settings_item = MenuItem::with_id(app, "settings", "Settings", true, None::<&str>)?;
            let pause_item = MenuItem::with_id(app, "pause", "Pause Alerts", true, None::<&str>)?;
            let resume_item =
                MenuItem::with_id(app, "resume", "Resume Alerts", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;

            let menu = Menu::with_items(
                app,
                &[&show_item, &settings_item, &pause_item, &resume_item, &quit_item],
            )?;

            let tray_shared = Arc::clone(&shared_for_setup);
            let mut tray_builder = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("Candle Alert (M5 / M15 / H1)")
                .on_menu_event(move |app_ref, event| match event.id.as_ref() {
                    "show" => show_main_widget(app_ref),
                    "settings" => {
                        show_main_widget(app_ref);
                        let _ = app_ref.emit("tray-open-settings", ());
                    }
                    "pause" => set_paused_from_tray(app_ref, &tray_shared, true),
                    "resume" => set_paused_from_tray(app_ref, &tray_shared, false),
                    "quit" => app_ref.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_main_widget(tray.app_handle());
                    }
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }
            tray_builder.build(app)?;

            spawn_scheduler_thread(app_handle, shared_for_setup);
            Ok(())
        })
        .on_window_event(move |_window, event| match event {
            WindowEvent::Moved(pos) => {
                if let Ok(mut cfg) = shared_for_window.config.lock() {
                    cfg.window_position = Some(WindowPosition { x: pos.x, y: pos.y });
                    let _ = save_config(&cfg);
                }
            }
            _ => {}
        })
        .run(tauri::generate_context!())
        .expect("error while running Candle Alert");
}
