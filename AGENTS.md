# AGENTS.md — Candle Alert

This file is the primary onboarding guide for AI coding agents working on **Candle Alert**. For deep-dive IPC schemas, data flow, and extension recipes, also read `docs/ARCHITECTURE.md`.

## 1. Project Purpose & Scope

**Candle Alert** is a lightweight, cross-platform desktop floating widget (**Ubuntu Linux + Windows**) built with **Tauri v2 + React 18 + TypeScript + Rust**.

Its single purpose is to **accurately notify the user whenever a local-timezone M5, M15, or H1 candle closes** (plus optional per-timeframe pre-alerts).

**Non-goals (do not add unless explicitly requested):**
- No trading charts, market data feeds, broker APIs, indicators, or trading signals.
- No heavy background frameworks or unnecessary crates/npm packages.

---

## 2. Tech Stack & Environment Requirements

- **Frontend:** React 18, TypeScript 5.7, Vite 6, Vitest 2 (`src/`).
- **Desktop shell & native scheduler:** Tauri v2, Rust 2021 (`src-tauri/`).
- **Pure timing/scheduling library:** `candle-core` Rust crate (`src-tauri/crates/candle-core/`).
- **Node.js:** **20+** required (Vite 6 fails on Node 16 with `crypto$2.getRandomValues is not a function`).
- **Rust:** `cargo` / `rustc` (`~/.cargo/bin` on Linux).
- **Linux system dev libraries (Ubuntu 24.04):**
  `libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev libssl-dev pkg-config`
- **Windows prerequisites:** Node 20+, Rust (MSVC toolchain), Microsoft C++ Build Tools, WebView2 Runtime.

---

## 3. Essential Commands

Run all commands from the repository root (ensure Node 20+ and `cargo` are on `PATH`):

```bash
# Run frontend unit tests (Vitest)
npm test

# Run Rust timing & scheduler unit tests
cargo test --manifest-path src-tauri/crates/candle-core/Cargo.toml

# Typecheck + build frontend bundle
npm run build

# Check full Tauri Rust app compiles
cargo check --manifest-path src-tauri/Cargo.toml

# Run desktop app in development mode
npm run tauri dev

# Run on Ubuntu GNOME Wayland with working Always-on-Top & window position
GDK_BACKEND=x11 npm run tauri dev

# Run frontend-only preview in browser (uses TypeScript fallback scheduler)
npm run dev

# Build native installers (.deb / AppImage on Linux; .exe NSIS / .msi on Windows)
npm run tauri build
```

---

## 4. Repository Map

```text
candle-alert/
├── AGENTS.md                         # Universal agent guide (this file)
├── CLAUDE.md                         # Pointer to AGENTS.md for Claude Code
├── README.md                         # User-facing overview & install guide
├── docs/
│   └── ARCHITECTURE.md               # IPC contracts, persistence, OS quirks, recipes
├── .agents/rules/project-rules.md    # Workspace rules for Antigravity / .agents tools
├── src/
│   ├── App.tsx                       # Root state, theme, window resize, Tauri/browser bridge
│   ├── styles.css                    # Dark & Light CSS variables + all widget/settings styles
│   ├── constants/candle.ts           # DEFAULT_SETTINGS, timeframe periods, alert tones
│   ├── types/candle.ts               # Shared TS interfaces (must match Rust serde structs)
│   ├── components/
│   │   ├── CandleWidget.tsx          # Compact floating widget + quick theme/settings/hide header
│   │   ├── SettingsPanel.tsx         # Appearance, timeframes, pre-alerts, sound, window, diagnostics
│   │   ├── TimeframeRow.tsx          # Single M5/M15/H1 countdown row
│   │   ├── AlertBanner.tsx           # Animated candle-close / pre-alert banner
│   │   └── DebugOverlay.tsx          # Live ms clock, next boundaries, trigger drift
│   └── lib/
│       ├── candleTime.ts             # Wall-clock boundary math (TS fallback + tests)
│       ├── candleScheduler.ts        # TS scheduler (used in browser preview & tests)
│       ├── alertAudio.ts             # Web Audio API synthesized chimes (zero audio assets)
│       ├── tauriBridge.ts            # Tauri invoke/listen wrapper + localStorage fallback
│       └── __tests__/                # Vitest suites for timing & scheduler
└── src-tauri/
    ├── tauri.conf.json               # Window config, bundle targets ("all"), icons (.png + .ico)
    ├── capabilities/default.json     # Tauri v2 window/event permissions
    ├── icons/                        # 32x32.png, 128x128.png, icon.png, icon.ico
    ├── src/
    │   ├── main.rs                   # Binary entrypoint -> candle_alert_lib::run()
    │   ├── lib.rs                    # Tauri commands, system tray, scheduler thread, window events
    │   ├── state.rs                  # AppSettings, PersistedConfig, disk load/save
    │   └── autostart.rs              # Linux XDG .desktop + Windows HKCU Run registry
    └── crates/candle-core/
        └── src/
            ├── candle_time.rs        # Rust wall-clock boundary math (chrono + chrono-tz)
            ├── scheduler.rs          # Rust CandleScheduler (authoritative in desktop runtime)
            └── clock_info.rs         # Linux timedatectl + Windows w32tm NTP sync check
```

---

## 5. Critical Invariants (Do Not Break)

1. **Wall-clock accuracy, never `setInterval` drift:**
   - Candle boundaries are always computed from absolute local-timezone wall-clock timestamps (`:00/:05/:10...`, `:00/:15/:30/:45`, `:00`).
   - Delays up to `MAX_ALERT_GRACE_MS` (`15_000 ms`) still fire the missed close alert; longer delays are treated as OS sleep/wake and silently advance to the next boundary.
   - Simultaneous closes (e.g., `M5 + M15` or `M5 + M15 + H1`) MUST combine into a single `CandleAlertEvent` with `severity` equal to the highest timeframe (`H1 > M15 > M5`).
2. **Rust ↔ TypeScript contract parity:**
   - `AppSettings`, `CandleAlertEvent`, `SchedulerSnapshot`, and `ClockDiagnostics` use `#[serde(rename_all = "camelCase")]` in Rust and must exactly match `src/types/candle.ts`.
   - Any new field added to `AppSettings` in `src-tauri/src/state.rs` MUST have `#[serde(default = "...")]` so existing `config.json` files upgrade without resetting user preferences.
   - `loadAppSettings()` in `src/lib/tauriBridge.ts` merges loaded settings with `DEFAULT_SETTINGS`.
3. **Cross-platform safety (Linux + Windows):**
   - Platform-specific OS code MUST be gated with `#[cfg(target_os = "linux")]` / `#[cfg(target_os = "windows")]` plus a fallback `#[cfg(not(any(...)))]`.
   - Windows subprocess calls (`reg`, `w32tm`) MUST set `.creation_flags(0x0800_0000)` (`CREATE_NO_WINDOW`) so no console window flashes.
4. **Dual-theme styling (Dark & Light):**
   - Theme is controlled via `data-theme={settings.theme}` on `.app-root` in `src/App.tsx`.
   - Never hardcode dark-only colors in `src/styles.css`; always use CSS variables defined in both `:root` (dark) and `.app-root[data-theme='light']`.
5. **Standard desktop window lifecycle:**
   - `"skipTaskbar": false` so the widget appears on the OS Dock/Taskbar and in `Alt+Tab`.
   - Header `–` calls `minimize_widget` (normal minimize to Dock/Taskbar, alerts continue running in Rust).
   - Header `✕` (or OS window close) exits the application cleanly via `quit_app` / normal close. System Tray also remains available for quick `Show Widget`, `Settings`, `Pause/Resume`, and `Quit`.
6. **Code quality conventions:**
   - Do not use optional chaining for direct function invocation (`callback?.()`); use explicit checks (`if (callback) callback()`).
   - Keep reusable constants in `src/constants/candle.ts` (avoid module top-level data constants inside component/logic files).
   - Update JSDoc whenever adding or changing named TypeScript functions.

---

## 6. Verification Checklist Before Finishing Any Task

Always run the relevant checks before concluding:
1. `npm run build` (TypeScript typecheck + Vite production bundle)
2. `npm test` (Vitest timing & scheduler tests)
3. `cargo test --manifest-path src-tauri/crates/candle-core/Cargo.toml` (Rust core tests)
4. `cargo check --manifest-path src-tauri/Cargo.toml` (Full Tauri backend compile check)
