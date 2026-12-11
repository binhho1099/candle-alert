import type { MouseEvent } from 'react';
import { SOUND_PRESET_OPTIONS, TIMEFRAMES } from '../constants/candle';
import { playAlertSound } from '../lib/alertAudio';
import { formatWallClock } from '../lib/candleTime';
import { startNativeDrag } from '../lib/tauriBridge';
import type { AppSettings, ClockDiagnostics, SoundPreset, Timeframe } from '../types/candle';

export interface SettingsPanelProps {
  settings: AppSettings;
  diagnostics: ClockDiagnostics;
  nowMs: number;
  onChange: (nextSettings: AppSettings) => void;
  onClose: () => void;
}

/**
 * Simple settings panel for timeframes, pre-alerts, sound/volume, window options,
 * developer debug mode, and system clock/timezone diagnostics.
 *
 * @param props - Panel props `{ settings, diagnostics, nowMs, onChange, onClose }`.
 */
export function SettingsPanel({
  settings,
  diagnostics,
  nowMs,
  onChange,
  onClose,
}: SettingsPanelProps) {
  /**
   * Starts native window drag from the settings header.
   *
   * @param event - Mouse down event on the header bar.
   */
  function beginDrag(event: MouseEvent<HTMLDivElement>): void {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest('button')) return;
    startNativeDrag().catch(() => {
      // No-op in browser preview.
    });
  }

  /**
   * Updates one timeframe's settings immutably and emits the updated AppSettings.
   *
   * @param tf - Target timeframe ('M5' | 'M15' | 'H1').
   * @param patch - Partial update for that timeframe's config.
   */
  function updateTimeframe(
    tf: Timeframe,
    patch: Partial<AppSettings['timeframes'][Timeframe]>,
  ): void {
    onChange({
      ...settings,
      timeframes: {
        ...settings.timeframes,
        [tf]: {
          ...settings.timeframes[tf],
          ...patch,
        },
      },
    });
  }

  /**
   * Selects a unified notification sound preset and plays a quick preview if sound is enabled.
   *
   * @param preset - Sound preset identifier ('chime' | 'bell' | 'double' | 'radar').
   */
  function selectSoundPreset(preset: SoundPreset): void {
    onChange({ ...settings, soundPreset: preset });
    if (settings.soundEnabled) {
      playAlertSound('close', preset, settings.volume);
    }
  }

  /**
   * Plays a preview of the currently selected alert sound preset.
   */
  function testCurrentSound(): void {
    playAlertSound('close', settings.soundPreset, settings.volume);
  }

  return (
    <div className="settings-shell">
      <div className="widget-header" data-tauri-drag-region onMouseDown={beginDrag}>
        <span className="widget-title" data-tauri-drag-region>
          Candle Alert — Settings
        </span>
        <button
          type="button"
          className="icon-btn"
          onClick={onClose}
          title="Back to widget"
          aria-label="Back to widget"
        >
          ✕
        </button>
      </div>

      <div className="settings-scroll">
        <section className="settings-section">
          <h2 className="section-title">Appearance</h2>
          <div className="theme-toggle-row" role="group" aria-label="Theme mode">
            <button
              type="button"
              className={`pill-btn ${settings.theme === 'dark' ? 'pill-btn--active' : ''}`}
              aria-pressed={settings.theme === 'dark'}
              onClick={() => onChange({ ...settings, theme: 'dark' })}
            >
              ☾ Dark
            </button>
            <button
              type="button"
              className={`pill-btn ${settings.theme === 'light' ? 'pill-btn--active' : ''}`}
              aria-pressed={settings.theme === 'light'}
              onClick={() => onChange({ ...settings, theme: 'light' })}
            >
              ☀ Light
            </button>
          </div>
        </section>

        <section className="settings-section">
          <h2 className="section-title">ICT Features</h2>
          <label className="check-item">
            <input
              type="checkbox"
              checked={settings.showNyClock}
              onChange={(e) => onChange({ ...settings, showNyClock: e.target.checked })}
            />
            <span>New York Clock (EST / EDT)</span>
          </label>
          <label className="check-item">
            <input
              type="checkbox"
              checked={settings.showKillzones}
              onChange={(e) => onChange({ ...settings, showKillzones: e.target.checked })}
            />
            <span>ICT Killzones (Sessions)</span>
          </label>
          <label className="check-item">
            <input
              type="checkbox"
              checked={settings.showMacros}
              onChange={(e) => onChange({ ...settings, showMacros: e.target.checked })}
            />
            <span>ICT Macro Windows</span>
          </label>
        </section>

        <section className="settings-section">
          <h2 className="section-title">Timeframes</h2>
          <div className="checkbox-row">
            {TIMEFRAMES.map((tf) => (
              <label key={tf} className="check-item">
                <input
                  type="checkbox"
                  checked={settings.timeframes[tf].enabled}
                  onChange={(e) => updateTimeframe(tf, { enabled: e.target.checked })}
                />
                <span>{tf}</span>
              </label>
            ))}
          </div>
        </section>

        <section className="settings-section">
          <h2 className="section-title">Pre-alert</h2>
          <div className="prealert-list">
            {TIMEFRAMES.map((tf) => {
              const cfg = settings.timeframes[tf];
              return (
                <div key={tf} className="prealert-row">
                  <label className="check-item">
                    <input
                      type="checkbox"
                      checked={cfg.preAlertEnabled}
                      onChange={(e) =>
                        updateTimeframe(tf, { preAlertEnabled: e.target.checked })
                      }
                    />
                    <span>{tf}</span>
                  </label>
                  <div className="seconds-input-wrap">
                    <input
                      type="number"
                      min={1}
                      max={300}
                      className="seconds-input"
                      value={cfg.preAlertSeconds}
                      disabled={!cfg.preAlertEnabled}
                      onChange={(e) => {
                        const parsed = Math.max(1, Math.min(300, Number(e.target.value) || 1));
                        updateTimeframe(tf, { preAlertSeconds: parsed });
                      }}
                    />
                    <span className="unit-label">sec</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="settings-section">
          <h2 className="section-title">Sound</h2>
          <label className="check-item">
            <input
              type="checkbox"
              checked={settings.soundEnabled}
              onChange={(e) => onChange({ ...settings, soundEnabled: e.target.checked })}
            />
            <span>Enabled</span>
          </label>
          <div className="volume-row">
            <span className="field-label">Volume</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.volume}
              disabled={!settings.soundEnabled}
              onChange={(e) => onChange({ ...settings, volume: Number(e.target.value) })}
            />
            <span className="volume-pct">{Math.round(settings.volume * 100)}%</span>
          </div>
          <div className="sound-preset-grid" role="group" aria-label="Notification sound">
            {SOUND_PRESET_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                className={`pill-btn ${settings.soundPreset === option.id ? 'pill-btn--active' : ''}`}
                aria-pressed={settings.soundPreset === option.id}
                disabled={!settings.soundEnabled}
                onClick={() => selectSoundPreset(option.id)}
              >
                {option.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="pill-btn test-sound-btn"
            disabled={!settings.soundEnabled}
            onClick={testCurrentSound}
          >
            ▶ Test Sound
          </button>
        </section>

        <section className="settings-section">
          <h2 className="section-title">Window &amp; Alerts</h2>
          <label className="check-item">
            <input
              type="checkbox"
              checked={settings.alwaysOnTop}
              onChange={(e) => onChange({ ...settings, alwaysOnTop: e.target.checked })}
            />
            <span>Always on top</span>
          </label>
          <label className="check-item">
            <input
              type="checkbox"
              checked={settings.startWithSystem}
              onChange={(e) => onChange({ ...settings, startWithSystem: e.target.checked })}
            />
            <span>Start with system</span>
          </label>
          <label className="check-item">
            <input
              type="checkbox"
              checked={settings.paused}
              onChange={(e) => onChange({ ...settings, paused: e.target.checked })}
            />
            <span>Pause alerts</span>
          </label>
          <label className="check-item">
            <input
              type="checkbox"
              checked={settings.debugMode}
              onChange={(e) => onChange({ ...settings, debugMode: e.target.checked })}
            />
            <span>Developer accuracy debug</span>
          </label>
        </section>

        <section className="settings-section diagnostics-box">
          <h2 className="section-title">Clock Diagnostics</h2>
          <div className="diag-row">
            <span className="diag-key">System Time</span>
            <span className="diag-val">
              {formatWallClock(nowMs, { timeZone: diagnostics.timezone })}
            </span>
          </div>
          <div className="diag-row">
            <span className="diag-key">Timezone</span>
            <span className="diag-val">{diagnostics.timezone}</span>
          </div>
          <div className="diag-row">
            <span className="diag-key">Clock Status</span>
            <span
              className={`diag-val ${diagnostics.ntpSynced === false ? 'diag-warn' : 'diag-ok'}`}
            >
              {diagnostics.ntpSynced === false ? '⚠ ' : '✓ '}
              {diagnostics.statusLabel}
            </span>
          </div>
          {diagnostics.warning && <p className="diag-warning-text">{diagnostics.warning}</p>}
        </section>
      </div>
    </div>
  );
}
