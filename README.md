<div align="center">

# Candle Alert

**Lightweight Desktop Floating Candle-Close & ICT Session Widget for Windows & Ubuntu**

[![Latest Release](https://img.shields.io/github/v/release/binhho1099/candle-alert?style=for-the-badge&color=0284c7&label=Latest%20Version)](https://github.com/binhho1099/candle-alert/releases/latest)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20Ubuntu-1e293b?style=for-the-badge)](#download--install)
[![Stack](https://img.shields.io/badge/Tauri%20v2-React%20%2B%20Rust-f97316?style=for-the-badge)](https://v2.tauri.app/)

*Wall-clock accurate **M5 / M15 / H1** candle close alerts, **New York Clock (EST/EDT)**, **ICT Killzones**, and **ICT Macro Windows** — 100% offline, ultra-lightweight, zero trading bloat.*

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

### Wall-Clock Accurate Candle Alerts
- **Zero drift:** Calculates exact local-timezone candle boundaries (`M5`, `M15`, `H1`) from absolute wall-clock time — never accumulates `setInterval` drift.
- **Native Rust scheduler:** Runs on a dedicated Rust thread immune to WebView background throttling when minimized.
- **Combined simultaneous alerts:** Merges overlapping closes (`M5 + M15`, `M5 + M15 + H1`) into a single alert prioritized by highest timeframe (`H1 > M15 > M5`).
- **Distinct synthesized chimes:** Web Audio chimes (1 tone for M5, 2 tones for M15, 3 tones for H1) + configurable per-timeframe **pre-alerts** (`1–300s`) and volume slider.

### ICT Trader Time Toolkit *(Toggleable in Settings)*
All ICT windows are computed in **`America/New_York`** and automatically adjust for Daylight Saving Time (**EST ↔ EDT**):

- **New York Clock:** Live `HH:MM:SS` NY clock with automatic `EST` / `EDT` badge.
- **ICT Killzones:** Live active session & remaining countdown, or `Off Session` with countdown to the next session:
  - **Asia:** `20:00 – 00:00 NY`
  - **London:** `02:00 – 05:00 NY`
  - **NY AM:** `09:30 – 11:00 NY`
  - **NY PM:** `13:30 – 16:00 NY`
- **ICT Macro Windows:** Tracks the 9 standard ICT algorithmic delivery windows (`London`, `NY AM`, `NY Lunch`, `NY PM`, `NY Close`) with `ACTIVE` countdown and `SOON` highlight (≤ 10 min before start).

### Clean Floating Desktop Experience
- **Dark & Light Mode:** 1-click toggle (`☀` / `☾`) right on the widget header or in Settings.
- **Always-on-Top:** Stays visible above TradingView/charts (automatically selects XWayland on Ubuntu GNOME Wayland so Always-on-Top works out of the box).
- **Normal Desktop Controls:** Appears on Dock/Taskbar (`Alt+Tab`), `–` minimizes cleanly while alerts keep running, `✕` exits cleanly, plus System Tray controls (`Show Widget`, `Settings`, `Pause/Resume`, `Quit`).
- **System Integration:** Optional **Start with system** (Windows Registry / Linux XDG autostart) and **NTP Clock Diagnostics** (`w32tm` on Windows / `timedatectl` on Linux).

---

## Publishing a New Release (Maintainer)

Whenever you finish an update and want GitHub to automatically build and publish new **Windows (`.exe`/`.msi`)** and **Ubuntu (`.deb`/`.AppImage`)** installers:

1. Update `"version"` in `package.json`, `src-tauri/tauri.conf.json`, and `src-tauri/Cargo.toml` (e.g., `1.0.1`).
2. Commit and push a matching git tag:

```bash
git commit -am "Release v1.0.1"
git tag v1.0.1
git push origin main --tags
```

GitHub Actions (`.github/workflows/release.yml`) will automatically run tests, build installers for both Windows and Ubuntu, and publish them to **Releases → Latest** (~5–10 minutes).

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
- **Windows 10 / 11:** Microsoft C++ Build Tools (Desktop development with C++) & WebView2 Runtime.

### Commands

```bash
# Install frontend dependencies
npm install

# Run automated timing, ICT session & scheduler tests
npm test
cargo test --manifest-path src-tauri/crates/candle-core/Cargo.toml

# Run desktop app in development mode
npm run tauri dev

# Build native installers for your current OS
npm run tauri build
```

</details>
