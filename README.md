# Candle Alert — Desktop Floating Candle-Close Widget

A lightweight Ubuntu Linux desktop application (Tauri v2 + React + TypeScript + Rust) with one purpose: **accurately notify you whenever a new M5, M15, or H1 candle closes**, without any trading analysis, signals, or bloat.

## Key Features

- **Wall-clock accurate boundaries**: Always calculates absolute local-timezone candle-close timestamps (`:00/:05/:10` for M5, `:00/:15/:30/:45` for M15, `:00` for H1) — never accumulates `setInterval` drift.
- **Native Rust scheduler**: Runs in a dedicated Rust thread immune to browser/WebView throttling when minimized or hidden.
- **Combined simultaneous alerts**: Combines `M5 + M15` or `M5 + M15 + H1` into one single notification instead of three overlapping alarms.
- **Distinct alert levels**: Light chime for M5, two-tone chime for M15, resonant three-tone chime for H1, plus optional per-timeframe pre-alerts (`10s / 30s / 60s`).
- **Floating widget**: Compact `184×108`, frameless, always-on-top, draggable, resizable, remembers last screen position on restart.
- **Ubuntu desktop integration**: System tray (`Show Widget`, `Settings`, `Pause Alerts`, `Resume Alerts`, `Quit`), XDG autostart (`~/.config/autostart/candle-alert.desktop`), and `timedatectl` NTP clock sync diagnostics.
- **Developer accuracy mode**: Shows live millisecond system time, next exact candle boundaries, remaining ms, and expected-vs-actual trigger drift.

## Prerequisites

### Ubuntu 24.04 (Linux)

Install the Tauri Linux system dev libraries once:

```bash
sudo apt update && sudo apt install -y \
  libwebkit2gtk-4.1-dev \
  libgtk-3-dev \
  libayatana-appindicator3-dev \
  librsvg2-dev \
  libssl-dev \
  pkg-config
```

### Windows 10 / 11

- **Node.js 20+** and **Rust** (`rustup` with MSVC toolchain)
- **Microsoft C++ Build Tools** (Desktop development with C++)
- **WebView2 Runtime** (pre-installed on Windows 11 and modern Windows 10)

## Running & Building

Make sure Node 20+ and Rust (`cargo`) are on your `PATH`:

```bash
# 1. Run automated timing & scheduler tests (TypeScript + Rust)
npm test
cargo test --manifest-path src-tauri/crates/candle-core/Cargo.toml

# 2. Run in development mode (opens the floating desktop widget)
npm run tauri dev

# 3. Build native installers (.deb / AppImage on Ubuntu, .exe NSIS / .msi on Windows)
npm run tauri build
```
