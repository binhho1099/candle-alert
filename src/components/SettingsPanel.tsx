import { useState } from 'react';
import type { MouseEvent } from 'react';
import {
  DEFAULT_KILLZONES,
  DEFAULT_MACROS,
  KILLZONE_NAME_MAX_LENGTH,
  KILLZONE_TONE_OPTIONS,
  MACRO_NAME_MAX_LENGTH,
  MAX_CUSTOM_KILLZONES,
  MAX_CUSTOM_MACROS,
  SOUND_PRESET_OPTIONS,
  TIMEFRAMES,
} from '../constants/candle';
import { playAlertSound } from '../lib/alertAudio';
import { formatWallClock } from '../lib/candleTime';
import {
  parseTimeToMinutes,
  validateKillzoneDraft,
  validateMacroDraft,
} from '../lib/ictSessions';
import { startNativeDrag } from '../lib/tauriBridge';
import type {
  AppSettings,
  ClockDiagnostics,
  IctKillzoneConfig,
  IctMacroConfig,
  KillzoneTone,
  SoundPreset,
  Timeframe,
} from '../types/candle';
import { ThemeSkySwitch } from './ThemeSkySwitch';

export interface SettingsPanelProps {
  settings: AppSettings;
  diagnostics: ClockDiagnostics;
  nowMs: number;
  onChange: (nextSettings: AppSettings) => void;
  onClose: () => void;
  onMinimizeWidget: () => void;
  onCloseApp: () => void;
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
  onMinimizeWidget,
  onCloseApp,
}: SettingsPanelProps) {
  const [editingKillzoneId, setEditingKillzoneId] = useState<string | null>(null);
  const [isAddingKillzone, setIsAddingKillzone] = useState(false);
  const [killzoneDraft, setKillzoneDraft] = useState<{
    name: string;
    startTime: string;
    endTime: string;
    tone: KillzoneTone;
  }>({
    name: '',
    startTime: '08:00',
    endTime: '10:00',
    tone: 'ny-am',
  });
  const [killzoneError, setKillzoneError] = useState<string | null>(null);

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
   * Opens the inline editor to create a new custom NY killzone.
   */
  function startAddKillzone(): void {
    if (settings.killzones.length >= MAX_CUSTOM_KILLZONES) return;
    setEditingKillzoneId(null);
    setIsAddingKillzone(true);
    setKillzoneDraft({
      name: '',
      startTime: '08:00',
      endTime: '10:00',
      tone: 'ny-am',
    });
    setKillzoneError(null);
  }

  /**
   * Opens the inline editor populated with an existing killzone's values.
   *
   * @param kz - Existing killzone configuration to edit.
   */
  function startEditKillzone(kz: IctKillzoneConfig): void {
    setIsAddingKillzone(false);
    setEditingKillzoneId(kz.id);
    setKillzoneDraft({
      name: kz.name,
      startTime: kz.startTime,
      endTime: kz.endTime,
      tone: kz.tone,
    });
    setKillzoneError(null);
  }

  /**
   * Closes the inline killzone editor without saving changes.
   */
  function cancelKillzoneEdit(): void {
    setIsAddingKillzone(false);
    setEditingKillzoneId(null);
    setKillzoneError(null);
  }

  /**
   * Validates and saves the current killzone draft (adding or updating), sorted chronologically.
   */
  function saveKillzoneDraft(): void {
    const error = validateKillzoneDraft(killzoneDraft);
    if (error) {
      setKillzoneError(error);
      return;
    }

    const existing = editingKillzoneId
      ? settings.killzones.find((item) => item.id === editingKillzoneId)
      : undefined;

    const cleaned: IctKillzoneConfig = {
      id: isAddingKillzone ? `kz-${Date.now()}` : (editingKillzoneId ?? `kz-${Date.now()}`),
      name: killzoneDraft.name.trim().slice(0, KILLZONE_NAME_MAX_LENGTH),
      startTime: killzoneDraft.startTime.trim(),
      endTime: killzoneDraft.endTime.trim(),
      tone: killzoneDraft.tone,
      enabled: existing ? existing.enabled : true,
    };

    const nextList = isAddingKillzone
      ? [...settings.killzones, cleaned].slice(0, MAX_CUSTOM_KILLZONES)
      : settings.killzones.map((item) => (item.id === cleaned.id ? cleaned : item));

    nextList.sort(
      (a, b) =>
        (parseTimeToMinutes(a.startTime) ?? 0) - (parseTimeToMinutes(b.startTime) ?? 0) ||
        (parseTimeToMinutes(a.endTime) ?? 0) - (parseTimeToMinutes(b.endTime) ?? 0),
    );

    onChange({ ...settings, killzones: nextList });
    cancelKillzoneEdit();
  }

  /**
   * Toggles an individual killzone session on or off without deleting it.
   *
   * @param id - Killzone identifier to toggle.
   */
  function toggleKillzoneItemEnabled(id: string): void {
    onChange({
      ...settings,
      killzones: settings.killzones.map((item) =>
        item.id === id ? { ...item, enabled: !item.enabled } : item,
      ),
    });
  }

  /**
   * Removes a killzone by id from settings.
   *
   * @param id - Killzone identifier to remove.
   */
  function deleteKillzone(id: string): void {
    if (editingKillzoneId === id) {
      cancelKillzoneEdit();
    }
    onChange({
      ...settings,
      killzones: settings.killzones.filter((item) => item.id !== id),
    });
  }

  /**
   * Restores the default 4 ICT killzones (London, NY AM, NY PM, Asia).
   */
  function resetDefaultKillzones(): void {
    cancelKillzoneEdit();
    onChange({
      ...settings,
      killzones: DEFAULT_KILLZONES.map((item) => ({ ...item })),
    });
  }

  /**
   * Toggles the ICT Killzones feature on or off, closing any active inline editor when disabled.
   *
   * @param enabled - Next enabled state for `showKillzones`.
   */
  function toggleKillzonesEnabled(enabled: boolean): void {
    if (!enabled) {
      cancelKillzoneEdit();
    }
    onChange({ ...settings, showKillzones: enabled });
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
        <div className="widget-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={onMinimizeWidget}
            title="Minimize"
            aria-label="Minimize window"
          >
            –
          </button>
          <button
            type="button"
            className="icon-btn icon-btn--close"
            onClick={onCloseApp}
            title="Close app"
            aria-label="Close app"
          >
            ✕
          </button>
        </div>
      </div>

      <div className="settings-scroll">
        <div className="settings-nav-row">
          <button
            type="button"
            className="settings-back-btn"
            onClick={onClose}
            title="Back to widget"
            aria-label="Back to widget"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="back-icon-svg"
              aria-hidden="true"
            >
              <path d="M19 12H5" />
              <path d="M12 19l-7-7 7-7" />
            </svg>
            <span>Back to Widget</span>
          </button>
        </div>

        <section className="settings-section">
          <div className="section-header-row">
            <h2 className="section-title">General &amp; Appearance</h2>
          </div>
          <div className="switch-group-list">
            <div className="setting-switch-row">
              <div className="setting-row-copy">
                <span className="setting-row-label">Appearance</span>
                <span className="setting-row-hint">
                  {settings.theme === 'dark' ? 'Dark Mode' : 'Light Mode'}
                </span>
              </div>
              <ThemeSkySwitch
                theme={settings.theme}
                onToggle={() =>
                  onChange({
                    ...settings,
                    theme: settings.theme === 'dark' ? 'light' : 'dark',
                  })
                }
              />
            </div>
            <div className="setting-switch-row">
              <div className="setting-row-copy">
                <span className="setting-row-label">New York Clock</span>
                <span className="setting-row-hint">Auto EST / EDT</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.showNyClock}
                aria-label="Toggle New York Clock"
                className={`toggle-switch ${settings.showNyClock ? 'toggle-switch--on' : ''}`}
                onClick={() => onChange({ ...settings, showNyClock: !settings.showNyClock })}
              >
                <span className="toggle-switch-thumb" />
              </button>
            </div>
            <div className="setting-switch-row">
              <div className="setting-row-copy">
                <span className="setting-row-label">Weekend Market Closed</span>
                <span className="setting-row-hint">Fri 17:00 – Sun 18:00 NY</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.weekendMode}
                aria-label="Toggle Weekend Market Closed mode"
                className={`toggle-switch ${settings.weekendMode ? 'toggle-switch--on' : ''}`}
                onClick={() => onChange({ ...settings, weekendMode: !settings.weekendMode })}
              >
                <span className="toggle-switch-thumb" />
              </button>
            </div>
          </div>
        </section>

        <section className="settings-section">
          <div className="section-header-row">
            <h2 className="section-title">Candles &amp; Pre-alert</h2>
            <span className="section-hint-pill">Close + Early</span>
          </div>
          <div className="tf-config-list">
            {TIMEFRAMES.map((tf) => {
              const cfg = settings.timeframes[tf];
              const tfClass = `tf-label--${tf.toLowerCase()}`;
              return (
                <div
                  key={tf}
                  className={`tf-config-row ${cfg.enabled ? '' : 'tf-config-row--off'}`}
                >
                  <div className="tf-config-left">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={cfg.enabled}
                      aria-label={`Toggle ${tf} candle alert`}
                      className={`toggle-switch toggle-switch--sm ${cfg.enabled ? 'toggle-switch--on' : ''}`}
                      onClick={() => updateTimeframe(tf, { enabled: !cfg.enabled })}
                    >
                      <span className="toggle-switch-thumb" />
                    </button>
                    <span className={`tf-label ${tfClass}`}>{tf}</span>
                  </div>
                  <div className="tf-config-right">
                    <button
                      type="button"
                      className={`prealert-chip ${cfg.preAlertEnabled ? 'prealert-chip--on' : ''}`}
                      disabled={!cfg.enabled}
                      aria-pressed={cfg.preAlertEnabled}
                      title="Toggle pre-alert before candle close"
                      onClick={() => updateTimeframe(tf, { preAlertEnabled: !cfg.preAlertEnabled })}
                    >
                      Pre
                    </button>
                    <div className="seconds-input-wrap">
                      <input
                        type="number"
                        min={1}
                        max={300}
                        className="seconds-input"
                        value={cfg.preAlertSeconds}
                        disabled={!cfg.enabled || !cfg.preAlertEnabled}
                        aria-label={`${tf} pre-alert seconds`}
                        onChange={(e) => {
                          const parsed = Math.max(1, Math.min(300, Number(e.target.value) || 1));
                          updateTimeframe(tf, { preAlertSeconds: parsed });
                        }}
                      />
                      <span className="unit-label">s</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section
          className={`settings-section macro-settings-section ${settings.showKillzones ? '' : 'macro-settings-section--disabled'}`}
        >
          <div className="section-header-row">
            <div className="macro-title-group">
              <h2 className="section-title">ICT Killzones (NY)</h2>
              <span className="macro-count-badge">
                {settings.killzones.length}/{MAX_CUSTOM_KILLZONES}
              </span>
            </div>
            <div className="macro-header-actions">
              <button
                type="button"
                className="text-action-btn"
                disabled={!settings.showKillzones}
                onClick={resetDefaultKillzones}
                title="Reset to 4 default ICT killzones"
              >
                Reset
              </button>
              <button
                type="button"
                role="switch"
                aria-checked={settings.showKillzones}
                aria-label="Toggle ICT Killzones"
                className={`toggle-switch ${settings.showKillzones ? 'toggle-switch--on' : ''}`}
                onClick={() => toggleKillzonesEnabled(!settings.showKillzones)}
              >
                <span className="toggle-switch-thumb" />
              </button>
            </div>
          </div>

          <div className="macro-section-body" aria-disabled={!settings.showKillzones}>
            <div className="macro-manage-list">
              {settings.killzones.length === 0 ? (
                <div className="macro-empty-hint">
                  No killzones configured. Add up to {MAX_CUSTOM_KILLZONES}.
                </div>
              ) : (
                settings.killzones.map((kz) => (
                  <div
                    key={kz.id}
                    className={`macro-manage-item kz-manage-item kz-tone--${kz.tone} ${kz.enabled ? '' : 'kz-manage-item--off'} ${editingKillzoneId === kz.id ? 'macro-manage-item--editing' : ''}`}
                  >
                    <div className="macro-manage-info">
                      <span className="macro-manage-name" title={kz.name}>
                        {kz.name}
                      </span>
                      <span className="macro-manage-time">
                        {kz.startTime}–{kz.endTime} NY
                      </span>
                    </div>
                    <div className="macro-manage-btns">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={kz.enabled}
                        aria-label={`Toggle ${kz.name} session`}
                        title={kz.enabled ? `Disable ${kz.name}` : `Enable ${kz.name}`}
                        disabled={!settings.showKillzones}
                        className={`toggle-switch toggle-switch--sm kz-item-switch ${kz.enabled ? 'toggle-switch--on' : ''}`}
                        onClick={() => toggleKillzoneItemEnabled(kz.id)}
                      >
                        <span className="toggle-switch-thumb" />
                      </button>
                      <button
                        type="button"
                        className="mini-icon-btn"
                        disabled={!settings.showKillzones}
                        onClick={() => startEditKillzone(kz)}
                        title="Edit killzone"
                        aria-label={`Edit ${kz.name}`}
                      >
                        ✎
                      </button>
                      <button
                        type="button"
                        className="mini-icon-btn mini-icon-btn--danger"
                        disabled={!settings.showKillzones}
                        onClick={() => deleteKillzone(kz.id)}
                        title="Delete killzone"
                        aria-label={`Delete ${kz.name}`}
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {settings.showKillzones && (isAddingKillzone || editingKillzoneId !== null) && (
              <div className="macro-editor-box">
                <div className="macro-editor-field">
                  <div className="macro-field-head">
                    <label className="field-label" htmlFor="kz-name-input">
                      Name
                    </label>
                    <span className="char-counter">
                      {killzoneDraft.name.length}/{KILLZONE_NAME_MAX_LENGTH}
                    </span>
                  </div>
                  <input
                    id="kz-name-input"
                    type="text"
                    className="macro-text-input"
                    maxLength={KILLZONE_NAME_MAX_LENGTH}
                    placeholder="e.g. London Open"
                    value={killzoneDraft.name}
                    onChange={(e) => {
                      setKillzoneDraft((prev) => ({
                        ...prev,
                        name: e.target.value.slice(0, KILLZONE_NAME_MAX_LENGTH),
                      }));
                      setKillzoneError(null);
                    }}
                  />
                </div>

                <div className="macro-time-grid">
                  <div className="macro-editor-field">
                    <label className="field-label" htmlFor="kz-start-input">
                      Start (NY)
                    </label>
                    <input
                      id="kz-start-input"
                      type="time"
                      className="macro-time-input"
                      value={killzoneDraft.startTime}
                      onChange={(e) => {
                        setKillzoneDraft((prev) => ({ ...prev, startTime: e.target.value }));
                        setKillzoneError(null);
                      }}
                    />
                  </div>
                  <div className="macro-editor-field">
                    <label className="field-label" htmlFor="kz-end-input">
                      End (NY)
                    </label>
                    <input
                      id="kz-end-input"
                      type="time"
                      className="macro-time-input"
                      value={killzoneDraft.endTime}
                      onChange={(e) => {
                        setKillzoneDraft((prev) => ({ ...prev, endTime: e.target.value }));
                        setKillzoneError(null);
                      }}
                    />
                  </div>
                </div>

                <div className="macro-editor-field">
                  <span className="field-label">Color</span>
                  <div className="kz-tone-picker" role="group" aria-label="Killzone accent color">
                    {KILLZONE_TONE_OPTIONS.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        className={`kz-tone-dot kz-tone--${option.id} ${killzoneDraft.tone === option.id ? 'kz-tone-dot--active' : ''}`}
                        aria-label={option.label}
                        aria-pressed={killzoneDraft.tone === option.id}
                        title={option.label}
                        onClick={() => setKillzoneDraft((prev) => ({ ...prev, tone: option.id }))}
                      />
                    ))}
                  </div>
                </div>

                {killzoneError && <p className="macro-error-text">{killzoneError}</p>}

                <div className="macro-editor-actions">
                  <button
                    type="button"
                    className="pill-btn pill-btn--active"
                    onClick={saveKillzoneDraft}
                  >
                    Save
                  </button>
                  <button type="button" className="pill-btn" onClick={cancelKillzoneEdit}>
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {(!settings.showKillzones || (!isAddingKillzone && editingKillzoneId === null)) && (
              <button
                type="button"
                className="pill-btn macro-add-btn"
                disabled={!settings.showKillzones || settings.killzones.length >= MAX_CUSTOM_KILLZONES}
                onClick={startAddKillzone}
              >
                {settings.killzones.length >= MAX_CUSTOM_KILLZONES
                  ? `Max ${MAX_CUSTOM_KILLZONES} killzones reached`
                  : '+ Add Killzone'}
              </button>
            )}
          </div>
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

        <section
          className={`settings-section macro-settings-section ${settings.soundEnabled ? '' : 'macro-settings-section--disabled'}`}
        >
          <div className="section-header-row">
            <div className="macro-title-group">
              <h2 className="section-title">Alert Sound</h2>
              <span className="macro-count-badge">{Math.round(settings.volume * 100)}%</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.soundEnabled}
              aria-label="Toggle Alert Sound"
              className={`toggle-switch ${settings.soundEnabled ? 'toggle-switch--on' : ''}`}
              onClick={() => onChange({ ...settings, soundEnabled: !settings.soundEnabled })}
            >
              <span className="toggle-switch-thumb" />
            </button>
          </div>

          <div className="macro-section-body" aria-disabled={!settings.soundEnabled}>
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
          </div>
        </section>

        <section className="settings-section">
          <div className="section-header-row">
            <h2 className="section-title">App &amp; System</h2>
          </div>

          <div className="switch-group-list">
            <div className="setting-switch-row">
              <span className="setting-row-label">Always on top</span>
              <button
                type="button"
                role="switch"
                aria-checked={settings.alwaysOnTop}
                aria-label="Toggle Always on top"
                className={`toggle-switch toggle-switch--sm ${settings.alwaysOnTop ? 'toggle-switch--on' : ''}`}
                onClick={() => onChange({ ...settings, alwaysOnTop: !settings.alwaysOnTop })}
              >
                <span className="toggle-switch-thumb" />
              </button>
            </div>

            <div className="setting-switch-row">
              <span className="setting-row-label">Start with system</span>
              <button
                type="button"
                role="switch"
                aria-checked={settings.startWithSystem}
                aria-label="Toggle Start with system"
                className={`toggle-switch toggle-switch--sm ${settings.startWithSystem ? 'toggle-switch--on' : ''}`}
                onClick={() =>
                  onChange({ ...settings, startWithSystem: !settings.startWithSystem })
                }
              >
                <span className="toggle-switch-thumb" />
              </button>
            </div>

            <div className="setting-switch-row">
              <span className={`setting-row-label ${settings.paused ? 'setting-row-label--warn' : ''}`}>
                Pause alerts
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={settings.paused}
                aria-label="Toggle Pause alerts"
                className={`toggle-switch toggle-switch--sm ${settings.paused ? 'toggle-switch--on toggle-switch--warn' : ''}`}
                onClick={() => onChange({ ...settings, paused: !settings.paused })}
              >
                <span className="toggle-switch-thumb" />
              </button>
            </div>

            <div className="setting-switch-row">
              <span className="setting-row-label">Accuracy debug</span>
              <button
                type="button"
                role="switch"
                aria-checked={settings.debugMode}
                aria-label="Toggle Developer accuracy debug"
                className={`toggle-switch toggle-switch--sm ${settings.debugMode ? 'toggle-switch--on' : ''}`}
                onClick={() => onChange({ ...settings, debugMode: !settings.debugMode })}
              >
                <span className="toggle-switch-thumb" />
              </button>
            </div>
          </div>

          <div className="diagnostics-subcard">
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
          </div>
        </section>
      </div>
    </div>
  );
}
