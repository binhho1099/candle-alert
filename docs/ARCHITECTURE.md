# Candle Alert — Architecture & Developer Knowledge Base

This document captures the internal architecture, IPC contracts, persistence format, platform quirks, and step-by-step extension recipes for **Candle Alert**.

---

## 1. Runtime Architecture

Candle Alert runs in two modes:
1. **Desktop mode (Tauri v2 — primary):** The Rust backend (`src-tauri/src/lib.rs`) runs `candle_core::CandleScheduler` on a dedicated background thread immune to WebView background throttling. It emits tick snapshots and alert events to the React UI over Tauri IPC.
2. **Browser preview mode (`npm run dev` — fallback):** When `__TAURI_INTERNALS__` is absent, `src/App.tsx` automatically falls back to the TypeScript `CandleScheduler` (`src/lib/candleScheduler.ts`) and `localStorage` persistence.

```mermaid
flowchart LR
  RustThread["Rust Scheduler Thread (lib.rs + candle-core)"]
  State["SharedState (Mutex<PersistedConfig>, Mutex<CandleScheduler>)"]
  Disk["config.json (~/.config or %APPDATA%)"]
  Tray["OS System Tray"]
  UI["React Frontend (App.tsx)"]
  Audio["Web Audio API (alertAudio.ts)"]

  RustThread -->|"emit: candle-tick / candle-alert"| UI
  Tray -->|"emit: tray-open-settings / settings-updated"| UI
  UI -->|"invoke: get_settings / save_settings / ..."| State
  State <--> Disk
  State <--> RustThread
  UI --> Audio
```

---

## 2. Tauri IPC Contract

Defined in `src-tauri/src/lib.rs` and consumed in `src/lib/tauriBridge.ts`.

### Commands (`invoke`)

| Command | Arguments | Return | Behavior |
| --- | --- | --- | --- |
| `get_settings` | none | `AppSettings` | Returns current in-memory settings loaded from disk. |
| `save_settings` | `{ settings: AppSettings }` | `void` | Persists to `config.json`, updates `CandleScheduler`, applies `always_on_top`, updates OS autostart, emits `settings-updated`. |
| `get_clock_diagnostics` | none | `ClockDiagnostics` | Returns local timestamp, IANA timezone, and OS NTP sync status (`timedatectl` on Linux, `w32tm` on Windows). |
| `minimize_widget` | none | `void` | Minimizes the `main` window to the OS Dock/Taskbar (scheduler continues running). |
| `quit_app` | none | `void` | Exits the desktop application cleanly (`app.exit(0)`). |
| `resize_widget` | `{ width: f64, height: f64 }` | `void` | Resizes the `main` window dynamically based on enabled sections (`showNyClock`, `showKillzones`, `showMacros`, `debugMode`, or Settings `288×560`). |

### Events (`listen`)

| Event | Payload | Emitter | Purpose |
| --- | --- | --- | --- |
| `candle-tick` | `SchedulerSnapshot` | Rust scheduler thread | Updates live countdowns and debug overlay (~every 200 ms or shorter near boundary). |
| `candle-alert` | `CandleAlertEvent` | Rust scheduler thread | Triggers alert banner animation and Web Audio chime. |
| `tray-open-settings` | `()` | System tray menu (`Settings`) | Shows window and switches UI to `SettingsPanel`. |
| `settings-updated` | `AppSettings` | `save_settings` or Tray Pause/Resume | Keeps React state in sync when changed from tray or backend. |

---

## 3. Settings & Persistence Schema

- **Linux:** `~/.config/candle-alert/config.json` (via `dirs::config_dir()`)
- **Windows:** `%APPDATA%\candle-alert\config.json`
- **Browser preview:** `localStorage` key `candle-alert:settings:v1`

Example `config.json`:

```json
{
  "settings": {
    "timeframes": {
      "M5": { "enabled": true, "preAlertEnabled": false, "preAlertSeconds": 10 },
      "M15": { "enabled": true, "preAlertEnabled": false, "preAlertSeconds": 30 },
      "H1": { "enabled": true, "preAlertEnabled": false, "preAlertSeconds": 60 }
    },
    "soundEnabled": true,
    "volume": 0.7,
    "alwaysOnTop": true,
    "startWithSystem": false,
    "debugMode": false,
    "paused": false,
    "theme": "dark",
    "showNyClock": true,
    "showKillzones": true,
    "showMacros": true
  },
  "windowPosition": { "x": 1200, "y": 40 }
}
```

Window position is saved automatically on `WindowEvent::Moved` and restored on startup.

---

## 3.5 ICT Time Modules (`America/New_York`, Auto-DST)

All ICT features are pure client-side wall-clock calculations anchored to `America/New_York` (zero external APIs):

- **New York Clock (`src/components/NyClockSection.tsx` + `formatNewYorkClock` in `src/lib/candleTime.ts`):**
  - Displays 24h NY time (`HH:MM:SS`) with automatic `EST` / `EDT` badge.
- **ICT Killzones (`src/components/KillzoneSection.tsx` + `getIctKillzoneStatus` in `src/lib/ictSessions.ts`):**
  - 4 active windows defined in `ICT_KILLZONES` (`src/constants/candle.ts`):
    - `Asia`: `20:00–00:00 NY` (blue)
    - `London`: `02:00–05:00 NY` (green)
    - `NY AM`: `09:30–11:00 NY` (orange)
    - `NY PM`: `13:30–16:00 NY` (purple)
  - Outside these windows, shows `Off Session` + upcoming session name, start time, and countdown (`in HH:MM:SS`).
- **ICT Macro Windows (`src/components/MacroSection.tsx` + `getIctMacroStatus` in `src/lib/ictSessions.ts`):**
  - 9 standard ICT algorithmic delivery windows defined in `ICT_MACROS` (`02:33–03:00`, `04:03–04:30`, `08:50–09:10`, `09:50–10:10`, `10:50–11:10`, `11:50–12:10`, `13:10–13:40`, `14:50–15:10`, `15:15–15:45` NY).
  - States: `ACTIVE` (remaining `MM:SS`), `SOON` (≤ 10 minutes before start), and `WAIT` (countdown to next macro).

---

## 3.6 Release Pipeline (`.github/workflows/release.yml`)

- Triggered on `v*` tag push (or manual `workflow_dispatch`).
- Runs `npm test` and `cargo test` before building on `ubuntu-22.04` and `windows-latest`.
- Uses `tauri-apps/tauri-action@v0` to publish versioned installers, then uploads stable-named 1-click download assets & SHA-256 checksums via `gh release upload --clobber`:
  - `Candle-Alert-Windows-Setup.zip` (WiX `.msi` installer + install guide — avoids raw `.exe` browser download blocks)
  - `Candle-Alert-Windows-Portable.zip` (standalone `candle-alert.exe` — no installer required)
  - `Candle-Alert-Windows-Setup.exe` (NSIS `.exe` kept for backward compatibility)
  - `Candle-Alert-Ubuntu.deb`
  - `Candle-Alert-Linux.AppImage`
  - `SHA256SUMS-windows.txt` & `SHA256SUMS-linux.txt`
- `README.md` links directly to `.../releases/latest/download/<stable-name>` so download links never need manual updates.

---

## 4. Platform-Specific Behavior & Known Quirks

### Ubuntu Linux (GNOME Wayland vs XWayland)
- **Wayland (`XDG_SESSION_TYPE=wayland`):** GNOME Wayland blocks applications from programmatically setting `Always on Top` and restoring absolute window coordinates.
  - **Automatic fix (`src-tauri/src/main.rs`):** On Linux startup (before GTK initializes), if `WAYLAND_DISPLAY` and `DISPLAY` (XWayland) are both present and `GDK_BACKEND` is not explicitly set, `main.rs` sets `GDK_BACKEND=x11` automatically so `alwaysOnTop` and saved window positions work out of the box.
  - Users can still override this explicitly by passing `GDK_BACKEND=wayland`.
- **Autostart:** managed by writing/removing `~/.config/autostart/candle-alert.desktop` (`src-tauri/src/autostart.rs`).
- **Clock diagnostics:** runs `timedatectl show -p NTPSynchronized --value` (`src-tauri/crates/candle-core/src/clock_info.rs`).

### Windows 10 / 11
- **`alwaysOnTop` and `set_position`** work natively without workarounds.
- **Autostart:** manages `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` value `CandleAlert` using `reg.exe` with `CREATE_NO_WINDOW` (`0x0800_0000`).
- **Clock diagnostics:** runs `w32tm /query /status` with `CREATE_NO_WINDOW` and parses `Source:` / `not synchronized` via `parse_w32tm_status()`.
- **Packaging:** `src-tauri/tauri.conf.json` uses `"targets": "all"` and includes `icons/icon.ico` (32×32 + 128×128). Run `npm run tauri build` on Windows to produce NSIS `.exe` / `.msi` installers.

---

## 5. Extension Recipes

### How to Add a New Setting
1. **Rust state (`src-tauri/src/state.rs`):** Add the field to `AppSettings` with `#[serde(default = "...")]` and update `Default::default()`.
2. **Rust side effects (`src-tauri/src/lib.rs`):** If the setting affects native behavior (window/tray/scheduler), apply it in both `.setup(...)` and `save_settings`.
3. **TypeScript types & defaults:** Add the field to `AppSettings` in `src/types/candle.ts` and `DEFAULT_SETTINGS` in `src/constants/candle.ts`.
4. **UI control:** Wire it in `src/components/SettingsPanel.tsx` (and `CandleWidget.tsx` if it needs a quick toggle).
5. **Verify:** Run `npm run build`, `npm test`, and `cargo check --manifest-path src-tauri/Cargo.toml`.

### How to Add a New Tauri Command
1. Implement `#[tauri::command]` in `src-tauri/src/lib.rs` and register it in `tauri::generate_handler![...]`.
2. If it uses new window/core APIs, add the permission to `src-tauri/capabilities/default.json`.
3. Add a typed wrapper (with browser-mode fallback) in `src/lib/tauriBridge.ts`.
