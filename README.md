<div align="center">

<img src="docs/images/icon.png" width="96" alt="Candle Alert icon" />

# Candle Alert

### Never miss a candle close again.

A small widget that floats above your chart, counts down to each candle close and rings when it happens.

**English** · [Tiếng Việt](README.vi.md)

[![Download](https://img.shields.io/badge/Windows-Download-0078D6?style=for-the-badge)](https://github.com/binhho1099/candle-alert/releases/latest/download/Candle-Alert-Windows-Setup.exe)
&nbsp;
[![Download](https://img.shields.io/badge/Ubuntu-Download-E95420?style=for-the-badge&logo=ubuntu&logoColor=white)](https://github.com/binhho1099/candle-alert/releases/latest/download/Candle-Alert-Ubuntu.deb)
&nbsp;
[![AppImage](https://img.shields.io/badge/Linux-AppImage-334155?style=for-the-badge&logo=linux&logoColor=white)](https://github.com/binhho1099/candle-alert/releases/latest/download/Candle-Alert-Linux.AppImage)

Free and open source. No account, no broker login, works offline.

[![Latest Release](https://img.shields.io/github/v/release/binhho1099/candle-alert?color=0284c7&label=version)](https://github.com/binhho1099/candle-alert/releases/latest)
[![License](https://img.shields.io/badge/license-MIT-10b981)](LICENSE)

<img src="docs/images/demo.gif" width="300" alt="Candle Alert counting down, then alerting when M5, M15 and H1 candles close" />

</div>

---

![Dark theme, light theme and a candle-close alert](docs/images/screenshots.png)

## Why Candle Alert?

- **Wall-Clock Accurate (Zero Drift):** Powered by a native Rust background scheduler anchored to exact local wall-clock boundaries — never drifts like browser timers and keeps alerting even when minimized.
- **Automatic New York DST (`EST` ↔ `EDT`):** All ICT Killzones, Macros, and Weekend schedules calculate directly in `America/New_York`, so your local session times adjust automatically between Winter and Summer.
- **100% Offline & Lightweight:** No broker login, no market data APIs, no telemetry, and minimal RAM/CPU usage while floating cleanly above TradingView or any charting app.

---

## Download & Install

| Platform | Direct Download | How to Install |
| --- | --- | --- |
| **Windows 10 / 11 (Installer)** | **[Candle-Alert-Windows-Setup.exe](https://github.com/binhho1099/candle-alert/releases/latest/download/Candle-Alert-Windows-Setup.exe)** | Double-click `.exe` to install & launch. |
| **Windows 10 / 11 (Portable)** | **[Candle-Alert-Windows-Portable.zip](https://github.com/binhho1099/candle-alert/releases/latest/download/Candle-Alert-Windows-Portable.zip)** | Extract `.zip` & run `candle-alert.exe` (no install). |
| **Ubuntu / Debian** | **[Candle-Alert-Ubuntu.deb](https://github.com/binhho1099/candle-alert/releases/latest/download/Candle-Alert-Ubuntu.deb)** | `sudo apt install ./Candle-Alert-Ubuntu.deb` |
| **Linux (Portable)** | **[Candle-Alert-Linux.AppImage](https://github.com/binhho1099/candle-alert/releases/latest/download/Candle-Alert-Linux.AppImage)** | `chmod +x Candle-Alert-Linux.AppImage && ./Candle-Alert-Linux.AppImage` |

Looking for `.msi`, zipped installer, SHA-256 checksums, or previous versions? Visit **[All Releases & Changelogs](https://github.com/binhho1099/candle-alert/releases)**.

> [!NOTE]
> **Windows warning on first install:** the Windows files are not code-signed yet, so Windows may show *"Windows protected your PC"*. Download only from this page, then click **More info → Run anyway** (or **Keep → Show more → Keep anyway** if the browser asks). You can check your file against `SHA256SUMS-windows.txt` on the release page.

---

## Features

### Candle Close & Pre-Alerts (`M1` / `M5` / `M15` / `H1` / `H4`)

| Timeframe | Default | Purpose | Countdown Format |
| --- | :---: | --- | --- |
| **`M1`** | Off *(1-click enable)* | Precision scalping & Macro entries | `MM:SS` |
| **`M5`** | **On** | Intraday execution & confirmation | `MM:SS` |
| **`M15`** | **On** | Intraday structure & liquidity sweeps | `MM:SS` |
| **`H1`** | **On** | Hourly candle closes & session shifts | `MM:SS` |
| **`H4`** | Off *(1-click enable)* | Higher-timeframe (HTF) bias | `HH:MM:SS` |

- **Combined Simultaneous Alerts:** Overlapping closes (e.g., `M5 + M15 + H1 + H4`) merge into one alert prioritized by highest timeframe (`H4 > H1 > M15 > M5 > M1`).
- **H4 Timing:** `H4` closes follow your computer's local time (`00:00`, `04:00`, `08:00`...), which may differ from your broker's chart.
- **Per-Timeframe Pre-Alerts:** Optional early warning (`1–300s`) before any enabled candle closes.
- **Built-in Alert Sounds:** Master Sound switch, volume slider, and 4 synthesized Web Audio presets (`Chime (H1)`, `Crystal Bell`, `Double Ping`, `Soft Pulse`) with instant `▶ Test Sound` preview.

---

### ICT Trader Time Toolkit *(Auto `America/New_York` EST / EDT)*

- **New York Clock:** Live 24-hour `HH:MM:SS` NY wall clock with automatic `EST` / `EDT` indicator.
- **Customizable ICT Killzones (up to 6 sessions):**
  - Master toggle switch + **individual switches per session** so you can pause any session without deleting it.
  - Edit name (max 20 chars), Start/End NY times (supports overnight sessions crossing midnight), choose from **4 accent colors**, or 1-click **Reset**.
- **Customizable ICT Macro Windows (up to 5 macros):**
  - Shows live `ACTIVE` remaining countdown, `SOON` highlight (≤ 10 minutes before start), and `WAIT` countdown.
  - Edit name (max 20 chars), Start/End NY times, add up to 5 custom macros, or 1-click **Reset**.
- **Weekend Market Closed Mode (`Fri 17:00 – Sun 18:00 NY`):**
  - Automatically switches Killzone & Macro cards to **`WEEKEND / Market Closed`** with a countdown to Sunday `18:00 NY` open.
  - Toggle **OFF** in Settings for **24/7 Crypto** trading.
  - Candle-close alerts keep running on weekends. Use **Pause alerts** to silence them.

<details>
<summary><strong>View Default ICT Killzone & Macro Schedules (NY Time)</strong></summary>

#### Default ICT Killzones
| Session | NY Time Window | Accent Color |
| --- | --- | --- |
| **London** | `02:00 – 05:00 NY` | Green |
| **NY AM** | `09:30 – 11:00 NY` | Orange |
| **NY PM** | `13:30 – 16:00 NY` | Purple |
| **Asia** | `20:00 – 00:00 NY` | Blue |

#### Default ICT Macro Windows
| Macro | NY Time Window |
| --- | --- |
| **NY AM Macro 1** | `09:50 – 10:10 NY` |
| **NY AM Macro 2** | `10:50 – 11:10 NY` |

</details>

---

### Clean Floating Desktop Experience

- **Animated Day / Night Sky Switch:** 1-click Dark & Light mode toggle right on the widget header and inside Settings.
- **Always-on-Top:** Floats above TradingView and desktop apps (automatically selects XWayland on Ubuntu GNOME Wayland).
- **Taskbar & System Tray:** Appears on Dock/Taskbar (`Alt+Tab`), `–` minimizes while alerts keep running in Rust, `✕` exits cleanly, plus System Tray controls (`Show Widget`, `Settings`, `Pause/Resume`, `Quit`).
- **System Integration:** Optional **Start with system** and built-in **NTP Clock Diagnostics** (`w32tm` on Windows / `timedatectl` on Linux).

---

## Quick User Guide

| What you want to do | How to do it |
| --- | --- |
| **Move the widget** | Drag the top header bar (`Candle Alert`). Window position is saved automatically. |
| **Switch Dark / Light mode** | Click the animated **Sun / Moon Sky Switch** on the header or in Settings. |
| **Open / Return from Settings** | Click the gear icon on the header; click **`← Back to Widget`** to return (`✕` exits the app). |
| **Enable `M1` or `H4` candles** | **Settings → Candles & Pre-alert** → toggle `M1` / `H4` ON, optionally toggle `Pre` and set seconds. |
| **Customize Killzones** | **Settings → ICT Killzones (NY)** → toggle individual sessions, click `✎` to edit, `+ Add Killzone` (max 6), or `Reset`. |
| **Customize Macros** | **Settings → Macro Windows (NY)** → click `✎` to edit, `+ Add Macro` (max 5), or `Reset`. |
| **Trade Crypto 24/7 on weekends** | **Settings → General & Appearance** → turn **Weekend Market Closed** OFF. |
| **Pause alerts temporarily** | **Settings → App & System → Pause alerts**, or right-click the **System Tray icon → Pause Alerts**. |
| **Dismiss an active alert** | Click directly on the flashing alert banner on the widget. |

---

## Code Signing Policy & Privacy

- **Code Signing:** Release files are **not code-signed yet**. We plan to apply for free open-source signing through [SignPath Foundation](https://signpath.org/).
- **Team Roles:** Release builds are produced automatically via GitHub Actions and reviewed/approved solely by the repository maintainer ([@binhho1099](https://github.com/binhho1099)).
- **Privacy Policy:** Candle Alert runs **100% offline** on your local machine. It does not collect, store externally, or transmit any user data, analytics, or telemetry.

## License

This project is open-source and licensed under the [MIT License](LICENSE).
