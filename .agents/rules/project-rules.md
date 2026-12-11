---
description: Core engineering rules and invariants for the Candle Alert repository
---

# Candle Alert Workspace Rules

Always read `AGENTS.md` (and `docs/ARCHITECTURE.md` for IPC/platform details) before making non-trivial edits.

## Mandatory Guardrails
- **Node 20+ required:** Never run Vite/Vitest with Node 16.
- **Rust ↔ TS schema parity:** Keep `src-tauri/src/state.rs` and `src-tauri/crates/candle-core` serde `camelCase` structs strictly aligned with `src/types/candle.ts`.
- **Backwards-compatible settings:** Every new field added to `AppSettings` in `src-tauri/src/state.rs` MUST include `#[serde(default = "...")]`.
- **Cross-platform OS code:** Gate Linux/Windows-only logic with `#[cfg(target_os = "linux")]` / `#[cfg(target_os = "windows")]` and a fallback branch. On Windows, always set `.creation_flags(0x0800_0000)` (`CREATE_NO_WINDOW`) on child processes.
- **Dual-theme CSS:** Never hardcode dark-only colors in `src/styles.css`; use CSS custom properties supporting both `:root` (dark) and `.app-root[data-theme='light']`.
- **ICT time features (`America/New_York`):** Always compute ICT clocks, Killzones, and Macros from `NY_TIMEZONE` (`America/New_York`) for automatic EST/EDT DST handling; wrap each feature in a framed `.widget-card` with a toggle in `AppSettings` and update dynamic height sizing in `src/App.tsx`.
- **Timing accuracy:** Never replace absolute wall-clock boundary calculations with `setInterval`-based accumulation. Keep simultaneous closes (`M5 + M15`, `M5 + M15 + H1`) combined into a single alert.
- **Verification before finishing:** Run `npm run build`, `npm test`, `cargo test --manifest-path src-tauri/crates/candle-core/Cargo.toml`, and `cargo check --manifest-path src-tauri/Cargo.toml`.
