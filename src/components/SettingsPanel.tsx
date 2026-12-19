import { useState } from 'react';
import type { MouseEvent } from 'react';
import {
  DEFAULT_MACROS,
  MACRO_NAME_MAX_LENGTH,
  MAX_CUSTOM_MACROS,
  SOUND_PRESET_OPTIONS,
  TIMEFRAMES,
} from '../constants/candle';
import { playAlertSound } from '../lib/alertAudio';
import { formatWallClock } from '../lib/candleTime';
import { parseTimeToMinutes, validateMacroDraft } from '../lib/ictSessions';
import { startNativeDrag } from '../lib/tauriBridge';
import type {
  AppSettings,
  ClockDiagnostics,
  IctMacroConfig,
  SoundPreset,
  Timeframe,
} from '../types/candle';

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
  const [editingMacroId, setEditingMacroId] = useState<string | null>(null);
  const [isAddingMacro, setIsAddingMacro] = useState(false);
  const [macroDraft, setMacroDraft] = useState({
    name: '',
    startTime: '08:50',
    endTime: '09:10',
  });
  const [macroError, setMacroError] = useState<string | null>(null);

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
   * Opens the inline editor to create a new custom NY macro.
   */
  function startAddMacro(): void {
    if (settings.macros.length >= MAX_CUSTOM_MACROS) return;
    setEditingMacroId(null);
    setIsAddingMacro(true);
    setMacroDraft({
      name: '',
      startTime: '08:50',
      endTime: '09:10',
    });
    setMacroError(null);
  }

  /**
   * Opens the inline editor populated with an existing macro's values.
   *
   * @param macro - Existing macro configuration to edit.
   */
  function startEditMacro(macro: IctMacroConfig): void {
    setIsAddingMacro(false);
    setEditingMacroId(macro.id);
    setMacroDraft({
      name: macro.name,
      startTime: macro.startTime,
      endTime: macro.endTime,
    });
    setMacroError(null);
  }

  /**
   * Closes the inline macro editor without saving changes.
   */
  function cancelMacroEdit(): void {
    setIsAddingMacro(false);
    setEditingMacroId(null);
    setMacroError(null);
  }

  /**
   * Validates and saves the current macro draft (adding or updating), sorted chronologically.
   */
  function saveMacroDraft(): void {
    const error = validateMacroDraft(macroDraft);
    if (error) {
      setMacroError(error);
      return;
    }

    const cleaned: IctMacroConfig = {
      id: isAddingMacro ? `macro-${Date.now()}` : (editingMacroId ?? `macro-${Date.now()}`),
      name: macroDraft.name.trim().slice(0, MACRO_NAME_MAX_LENGTH),
      startTime: macroDraft.startTime.trim(),
      endTime: macroDraft.endTime.trim(),
    };

    const nextList = isAddingMacro
      ? [...settings.macros, cleaned].slice(0, MAX_CUSTOM_MACROS)
      : settings.macros.map((item) => (item.id === cleaned.id ? cleaned : item));

    nextList.sort(
      (a, b) =>
        (parseTimeToMinutes(a.startTime) ?? 0) - (parseTimeToMinutes(b.startTime) ?? 0) ||
        (parseTimeToMinutes(a.endTime) ?? 0) - (parseTimeToMinutes(b.endTime) ?? 0),
    );

    onChange({ ...settings, macros: nextList });
    cancelMacroEdit();
  }

  /**
   * Removes a macro by id from settings.
   *
   * @param id - Macro identifier to remove.
   */
  function deleteMacro(id: string): void {
    if (editingMacroId === id) {
      cancelMacroEdit();
    }
    onChange({
      ...settings,
      macros: settings.macros.filter((item) => item.id !== id),
    });
  }

  /**
   * Restores the default 2 NY macro windows (`NY AM Macro 1` and `NY AM Macro 2`).
   */
  function resetDefaultMacros(): void {
    cancelMacroEdit();
    onChange({
      ...settings,
      macros: DEFAULT_MACROS.map((item) => ({ ...item })),
    });
  }

  /**
   * Toggles the ICT Macro Windows feature on or off, closing any active inline editor when disabled.
   *
   * @param enabled - Next enabled state for `showMacros`.
   */
  function toggleMacrosEnabled(enabled: boolean): void {
    if (!enabled) {
      cancelMacroEdit();
    }
    onChange({ ...settings, showMacros: enabled });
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
        </section>

        <section
          className={`settings-section macro-settings-section ${settings.showMacros ? '' : 'macro-settings-section--disabled'}`}
        >
          <div className="section-header-row">
            <div className="macro-title-group">
              <h2 className="section-title">Macro Windows (NY)</h2>
              <span className="macro-count-badge">
                {settings.macros.length}/{MAX_CUSTOM_MACROS}
              </span>
            </div>
            <div className="macro-header-actions">
              <button
                type="button"
                className="text-action-btn"
                disabled={!settings.showMacros}
                onClick={resetDefaultMacros}
                title="Reset to 2 default NY macros"
              >
                Reset
              </button>
              <button
                type="button"
                role="switch"
                aria-checked={settings.showMacros}
                aria-label="Toggle ICT Macro Windows"
                className={`toggle-switch ${settings.showMacros ? 'toggle-switch--on' : ''}`}
                onClick={() => toggleMacrosEnabled(!settings.showMacros)}
              >
                <span className="toggle-switch-thumb" />
              </button>
            </div>
          </div>

          <div className="macro-section-body" aria-disabled={!settings.showMacros}>
            <div className="macro-manage-list">
              {settings.macros.length === 0 ? (
                <div className="macro-empty-hint">
                  No macros configured. Add up to {MAX_CUSTOM_MACROS}.
                </div>
              ) : (
                settings.macros.map((macro) => (
                  <div
                    key={macro.id}
                    className={`macro-manage-item ${editingMacroId === macro.id ? 'macro-manage-item--editing' : ''}`}
                  >
                    <div className="macro-manage-info">
                      <span className="macro-manage-name" title={macro.name}>
                        {macro.name}
                      </span>
                      <span className="macro-manage-time">
                        {macro.startTime}–{macro.endTime} NY
                      </span>
                    </div>
                    <div className="macro-manage-btns">
                      <button
                        type="button"
                        className="mini-icon-btn"
                        disabled={!settings.showMacros}
                        onClick={() => startEditMacro(macro)}
                        title="Edit macro"
                        aria-label={`Edit ${macro.name}`}
                      >
                        ✎
                      </button>
                      <button
                        type="button"
                        className="mini-icon-btn mini-icon-btn--danger"
                        disabled={!settings.showMacros}
                        onClick={() => deleteMacro(macro.id)}
                        title="Delete macro"
                        aria-label={`Delete ${macro.name}`}
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {settings.showMacros && (isAddingMacro || editingMacroId !== null) && (
              <div className="macro-editor-box">
                <div className="macro-editor-field">
                  <div className="macro-field-head">
                    <label className="field-label" htmlFor="macro-name-input">
                      Name
                    </label>
                    <span className="char-counter">
                      {macroDraft.name.length}/{MACRO_NAME_MAX_LENGTH}
                    </span>
                  </div>
                  <input
                    id="macro-name-input"
                    type="text"
                    className="macro-text-input"
                    maxLength={MACRO_NAME_MAX_LENGTH}
                    placeholder="e.g. NY Open Macro"
                    value={macroDraft.name}
                    onChange={(e) => {
                      setMacroDraft((prev) => ({
                        ...prev,
                        name: e.target.value.slice(0, MACRO_NAME_MAX_LENGTH),
                      }));
                      setMacroError(null);
                    }}
                  />
                </div>

                <div className="macro-time-grid">
                  <div className="macro-editor-field">
                    <label className="field-label" htmlFor="macro-start-input">
                      Start (NY)
                    </label>
                    <input
                      id="macro-start-input"
                      type="time"
                      className="macro-time-input"
                      value={macroDraft.startTime}
                      onChange={(e) => {
                        setMacroDraft((prev) => ({ ...prev, startTime: e.target.value }));
                        setMacroError(null);
                      }}
                    />
                  </div>
                  <div className="macro-editor-field">
                    <label className="field-label" htmlFor="macro-end-input">
                      End (NY)
                    </label>
                    <input
                      id="macro-end-input"
                      type="time"
                      className="macro-time-input"
                      value={macroDraft.endTime}
                      onChange={(e) => {
                        setMacroDraft((prev) => ({ ...prev, endTime: e.target.value }));
                        setMacroError(null);
                      }}
                    />
                  </div>
                </div>

                {macroError && <p className="macro-error-text">{macroError}</p>}

                <div className="macro-editor-actions">
                  <button
                    type="button"
                    className="pill-btn pill-btn--active"
                    onClick={saveMacroDraft}
                  >
                    Save
                  </button>
                  <button type="button" className="pill-btn" onClick={cancelMacroEdit}>
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {(!settings.showMacros || (!isAddingMacro && editingMacroId === null)) && (
              <button
                type="button"
                className="pill-btn macro-add-btn"
                disabled={!settings.showMacros || settings.macros.length >= MAX_CUSTOM_MACROS}
                onClick={startAddMacro}
              >
                {settings.macros.length >= MAX_CUSTOM_MACROS
                  ? `Max ${MAX_CUSTOM_MACROS} macros reached`
                  : '+ Add Macro'}
              </button>
            )}
          </div>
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
