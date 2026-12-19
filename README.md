<div align="center">

# Candle Alert

**Lightweight Desktop Floating Candle-Close & ICT Session Widget for Windows & Ubuntu**

[![Latest Release](https://img.shields.io/github/v/release/binhho1099/candle-alert?style=for-the-badge&color=0284c7&label=Latest%20Version)](https://github.com/binhho1099/candle-alert/releases/latest)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20Ubuntu-1e293b?style=for-the-badge)](#download--install)
[![Stack](https://img.shields.io/badge/Tauri%20v2-React%20%2B%20Rust-f97316?style=for-the-badge)](https://v2.tauri.app/)

*Wall-clock accurate **M1 / M5 / M15 / H1 / H4** candle close alerts, **New York Clock (Auto EST/EDT)**, **Customizable ICT Killzones**, **Customizable ICT Macro Windows**, and **Weekend Market Closed** detection — 100% offline, ultra-lightweight, zero trading bloat.*

<br />

[![Download for Windows](https://img.shields.io/badge/Download%20for%20Windows-.zip%20Installer-0078D6?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/binhho1099/candle-alert/releases/latest/download/Candle-Alert-Windows-Setup.zip)
&nbsp;
[![Download for Ubuntu](https://img.shields.io/badge/Download%20for%20Ubuntu-.deb%20Package-E95420?style=for-the-badge&logo=ubuntu&logoColor=white)](https://github.com/binhho1099/candle-alert/releases/latest/download/Candle-Alert-Ubuntu.deb)
&nbsp;
[![Download Linux AppImage](https://img.shields.io/badge/Linux%20Portable-.AppImage-334155?style=for-the-badge&logo=linux&logoColor=white)](https://github.com/binhho1099/candle-alert/releases/latest/download/Candle-Alert-Linux.AppImage)

</div>

---

## Download & Install

Click your operating system below to **start downloading the latest version immediately**:

| Operating System | Direct Download (1-Click) | How to Install |
| --- | --- | --- |
| **Windows 10 / 11 (Installer)** | **[Candle-Alert-Windows-Setup.zip](https://github.com/binhho1099/candle-alert/releases/latest/download/Candle-Alert-Windows-Setup.zip)** | Extract `.zip` & run `Candle-Alert-Setup.msi`. |
| **Windows 10 / 11 (Portable)** | **[Candle-Alert-Windows-Portable.zip](https://github.com/binhho1099/candle-alert/releases/latest/download/Candle-Alert-Windows-Portable.zip)** | Extract `.zip` & run `candle-alert.exe` (no install). |
| **Ubuntu / Debian** | **[Candle-Alert-Ubuntu.deb](https://github.com/binhho1099/candle-alert/releases/latest/download/Candle-Alert-Ubuntu.deb)** | `sudo apt install ./Candle-Alert-Ubuntu.deb` |
| **Linux (Portable)** | **[Candle-Alert-Linux.AppImage](https://github.com/binhho1099/candle-alert/releases/latest/download/Candle-Alert-Linux.AppImage)** | `chmod +x Candle-Alert-Linux.AppImage && ./Candle-Alert-Linux.AppImage` |

Looking for direct `.exe`, `.msi`, SHA-256 checksums, or older versions? View **[All Releases & Changelogs](https://github.com/binhho1099/candle-alert/releases)**.

> **Windows SmartScreen & Browser note:** Because Candle Alert is an independent open-source app without a paid Code Signing certificate:
> - **Before extracting (recommended):** Right-click the downloaded `.zip` → **Properties** → check **Unblock** → **OK**, then extract and run.
> - **If Edge/Chrome warns during download:** Click `...` → **Keep** → **Show more** → **Keep anyway**.
> - **If Windows shows *"Windows protected your PC"*:** Click **More info → Run anyway** to proceed.

---

## Features

### 1. Wall-Clock Accurate Candle Alerts (`M1` / `M5` / `M15` / `H1` / `H4`)
- **Zero drift:** Calculates exact local-timezone candle boundaries from absolute wall-clock time — never accumulates `setInterval` drift and recovers cleanly after OS sleep/wake.
- **5 supported timeframes:** `M5`, `M15`, and `H1` are enabled by default; optional **`M1`** (scalping & Macro entries) and **`H4`** (HTF bias with `HH:MM:SS` countdown) can be enabled with 1 click in Settings.
- **Native Rust scheduler:** Runs on a dedicated Rust background thread immune to WebView throttling even when minimized.
- **Combined simultaneous alerts:** Merges overlapping closes (e.g., `M5 + M15 + H1 + H4`) into a single alert prioritized by highest timeframe (`H4 > H1 > M15 > M5 > M1`).
- **Pre-alerts & Synthesized Audio:** Configurable per-timeframe early warning (`1–300s` before close), master Sound toggle, volume slider, and 4 built-in Web Audio presets (`Chime (H1)`, `Crystal Bell`, `Double Ping`, `Soft Pulse`) with instant preview — zero external audio files.

### 2. ICT Trader Time Toolkit *(100% `America/New_York`, Auto EST ↔ EDT)*
All ICT clocks, sessions, macros, and weekend rules are anchored to **`America/New_York`** and **automatically adjust for US Daylight Saving Time (Winter `EST` ↔ Summer `EDT`)** — no manual offset changes needed when clocks change.

- **New York Clock:** Live 24-hour `HH:MM:SS` NY clock with automatic `EST` / `EDT` badge.
- **Customizable ICT Killzones (up to 6 sessions):**
  - Master switch to show/hide the Killzone card, plus **individual switches on every session** so you can pause a session without deleting it.
  - 4 ICT defaults included out of the box (all editable & resettable):
    - **London:** `02:00 – 05:00 NY` *(Green)*
    - **NY AM:** `09:30 – 11:00 NY` *(Orange)*
    - **NY PM:** `13:30 – 16:00 NY` *(Purple)*
    - **Asia:** `20:00 – 00:00 NY` *(Blue)*
  - Edit name (up to 20 chars), Start/End NY times (including overnight sessions crossing midnight), and choose from 4 accent colors.
- **Customizable ICT Macro Windows (up to 5 macros):**
  - Master switch to show/hide, `ACTIVE` remaining countdown, `SOON` highlight (≤ 10 minutes before start), and `WAIT` countdown.
  - 2 NY defaults included out of the box (all editable & resettable):
    - **NY AM Macro 1:** `09:50 – 10:10 NY`
    - **NY AM Macro 2:** `10:50 – 11:10 NY`
  - Add up to 5 custom macros with name (up to 20 chars) and Start/End NY times.
- **Weekend Market Closed Mode (`Fri 17:00 – Sun 18:00 NY`):**
  - Automatically switches Killzone and Macro cards to **`WEEKEND / Market Closed`** with a live countdown to Sunday `18:00 NY` market open.
  - Toggle **OFF** in Settings (`General & Appearance → Weekend Market Closed`) for 24/7 **Crypto** trading or weekend testing.

### 3. Clean Floating Desktop Experience
- **Animated Day / Night Sky Switch:** 1-click Dark & Light mode toggle right on the widget header and inside Settings.
- **Always-on-Top:** Stays cleanly above TradingView or charting apps (auto-selects XWayland on Ubuntu GNOME Wayland so Always-on-Top and saved window positions work out of the box).
- **Normal Desktop Controls:** Appears on Dock/Taskbar (`Alt+Tab`), `–` minimizes cleanly while alerts keep running in Rust, `✕` exits cleanly, plus System Tray menu (`Show Widget`, `Settings`, `Pause/Resume`, `Quit`).
- **System Integration:** Optional **Start with system** (Windows Registry / Linux XDG autostart) and built-in **NTP Clock Diagnostics** (`w32tm` on Windows / `timedatectl` on Linux).

---

## Quick User Guide

| Action | How to Do It |
| --- | --- |
| **Move the widget** | Click and drag the top header bar (`Candle Alert`). Position is saved automatically. |
| **Switch Dark / Light mode** | Click the animated **Sun / Moon Sky Switch** on the widget header or in Settings. |
| **Open / Exit Settings** | Click the gear icon on the header to open Settings; click **`← Back to Widget`** to return. (`✕` always exits the app.) |
| **Enable `M1` or `H4` candles** | Open **Settings → Candles & Pre-alert** → toggle `M1` / `H4` ON, optionally enable `Pre` and set seconds (`1–300s`). |
| **Customize Killzones** | Open **Settings → ICT Killzones (NY)** → use each session's switch to pause/resume, `✎` to edit name/time/color, `+ Add Killzone` (max 6), or `Reset`. |
| **Customize Macros** | Open **Settings → Macro Windows (NY)** → click `✎` to edit, `+ Add Macro` (max 5), or `Reset` to restore the 2 default NY macros. |
| **Trade Crypto 24/7 on weekends** | Open **Settings → General & Appearance** → turn **Weekend Market Closed** OFF. |
| **Pause alerts temporarily** | Open **Settings → App & System → Pause alerts**, or right-click the **System Tray icon → Pause Alerts**. |
| **Dismiss an active alert** | Click directly on the flashing alert banner on the widget. |

---

## Publishing a New Release (Maintainer)

Whenever you finish an update and want GitHub to automatically build and publish new **Windows (`.zip`/`.msi`/`.exe`)** and **Ubuntu (`.deb`/`.AppImage`)** installers:

1. Update `"version"` in `package.json`, `src-tauri/tauri.conf.json`, and `src-tauri/Cargo.toml` (e.g., `1.1.0`).
2. Commit and push a matching git tag:

```bash
git add -A
git commit -m "Release v1.1.0"
git tag v1.1.0
git push origin main --tags
```

GitHub Actions (`.github/workflows/release.yml`) will automatically run all frontend & Rust tests, build installers for both Windows and Ubuntu, generate SHA-256 checksums, and publish them to **Releases → Latest** (~5–10 minutes).

---

## Development & Build from Source

<details>
<summary>Click to expand local setup & build commands</summary>

### Prerequisites

- **All platforms:** Node.js **20+** and Rust (`cargo` / `rustc`)
- **Ubuntu 22.04 / 24.04:**
  ```bash
  sudo apt update && sudo apt install -y \
    libwebkit2gtk-4.1-dev \
    libgtk-3-dev \
    libayatana-appindicator3-dev \
    librsvg2-dev \
    libssl-dev \
    pkg-config
  ```
- **Windows 10 / 11:** Microsoft C++ Build Tools (*Desktop development with C++*) & WebView2 Runtime.

### Commands

```bash
# Install frontend dependencies
npm install

# Run automated timing, ICT session & scheduler tests
npm test
cargo test --manifest-path src-tauri/crates/candle-core/Cargo.toml

# Run frontend-only preview in browser (no Rust required)
npm run dev

# Run desktop app in development mode
npm run tauri dev

# Build native installers for your current OS
npm run tauri build
```

</details>
