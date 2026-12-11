import {
  ALERT_ALARM_INTERVAL_MS,
  ALERT_ALARM_REPEATS,
  PRE_ALERT_TONE,
  SOUND_PRESET_TONES,
} from '../constants/candle';
import type { AlertKind, SoundPreset } from '../types/candle';

let sharedAudioCtx: AudioContext | null = null;
let sharedCompressor: DynamicsCompressorNode | null = null;
let activeAlarmTimer: ReturnType<typeof setInterval> | null = null;

/**
 * Returns or lazily creates a Web Audio `AudioContext` and master compressor
 * so loud alert tones remain punchy and distortion-free.
 */
function ensureAudioGraph(): { ctx: AudioContext; destination: AudioNode } | null {
  if (typeof window === 'undefined') return null;
  const AudioCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return null;

  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtor();
    sharedCompressor = sharedAudioCtx.createDynamicsCompressor();
    sharedCompressor.threshold.setValueAtTime(-10, sharedAudioCtx.currentTime);
    sharedCompressor.knee.setValueAtTime(12, sharedAudioCtx.currentTime);
    sharedCompressor.ratio.setValueAtTime(6, sharedAudioCtx.currentTime);
    sharedCompressor.attack.setValueAtTime(0.003, sharedAudioCtx.currentTime);
    sharedCompressor.release.setValueAtTime(0.15, sharedAudioCtx.currentTime);
    sharedCompressor.connect(sharedAudioCtx.destination);
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {
      // Autoplay policies may keep context suspended until first click.
    });
  }
  return {
    ctx: sharedAudioCtx,
    destination: sharedCompressor ?? sharedAudioCtx.destination,
  };
}

/**
 * Stops any currently repeating candle-close alarm loop immediately.
 */
export function stopAlertAlarm(): void {
  if (activeAlarmTimer !== null) {
    clearInterval(activeAlarmTimer);
    activeAlarmTimer = null;
  }
}

/**
 * Plays a single loud, rich synthesized chime for preview or one-shot alerts.
 *
 * @param kind - Alert kind ('close' | 'pre-alert').
 * @param preset - Selected sound preset ('chime' | 'bell' | 'double' | 'radar').
 * @param volume - Master volume from 0.0 to 1.0.
 */
export function playAlertSound(kind: AlertKind, preset: SoundPreset, volume: number): void {
  const clampedVol = Math.max(0, Math.min(1, volume));
  if (clampedVol <= 0.001) return;

  const graph = ensureAudioGraph();
  if (!graph) return;

  const { ctx, destination } = graph;
  const startAt = ctx.currentTime + 0.01;

  if (kind === 'pre-alert') {
    scheduleRichTone(
      ctx,
      destination,
      PRE_ALERT_TONE.freq,
      startAt,
      PRE_ALERT_TONE.durationSec,
      clampedVol * PRE_ALERT_TONE.gainScale * 0.72,
      'triangle',
    );
    scheduleRichTone(
      ctx,
      destination,
      PRE_ALERT_TONE.freq * 1.25,
      startAt + 0.2,
      PRE_ALERT_TONE.durationSec,
      clampedVol * PRE_ALERT_TONE.gainScale * 0.78,
      'triangle',
    );
    return;
  }

  const notes = SOUND_PRESET_TONES[preset] ?? SOUND_PRESET_TONES.chime;
  for (const note of notes) {
    scheduleRichTone(
      ctx,
      destination,
      note.freq,
      startAt + note.delaySec,
      note.durationSec,
      clampedVol * note.gainScale * 0.92,
      note.wave,
    );
  }
}

/**
 * Starts a repeating attention-grabbing alarm for candle-close alerts (rings multiple times
 * until either the repeat count finishes or `stopAlertAlarm()` is called on user click).
 * Pre-alerts play a single clear double-beep.
 *
 * @param kind - Alert kind ('close' | 'pre-alert').
 * @param preset - Selected sound preset ('chime' | 'bell' | 'double' | 'radar').
 * @param volume - Master volume from 0.0 to 1.0.
 */
export function startAlertAlarm(kind: AlertKind, preset: SoundPreset, volume: number): void {
  stopAlertAlarm();
  playAlertSound(kind, preset, volume);

  if (kind !== 'close') {
    return;
  }

  let remainingRings = ALERT_ALARM_REPEATS - 1;
  if (remainingRings <= 0) return;

  activeAlarmTimer = setInterval(() => {
    remainingRings -= 1;
    playAlertSound('close', preset, volume);
    if (remainingRings <= 0) {
      stopAlertAlarm();
    }
  }, ALERT_ALARM_INTERVAL_MS);
}

/**
 * Schedules a loud, harmonic-enriched oscillator tone (fundamental + subtle upper octave)
 * through the master compressor so alerts cut through background audio cleanly.
 *
 * @param ctx - Active Web Audio context.
 * @param destination - Master destination node (compressor).
 * @param freq - Fundamental frequency in Hz.
 * @param startSec - AudioContext start time in seconds.
 * @param durationSec - Tone duration in seconds.
 * @param peakGain - Peak amplitude (0..1).
 * @param wave - Primary oscillator waveform type.
 */
function scheduleRichTone(
  ctx: AudioContext,
  destination: AudioNode,
  freq: number,
  startSec: number,
  durationSec: number,
  peakGain: number,
  wave: OscillatorType,
): void {
  const oscMain = ctx.createOscillator();
  const oscHarmonic = ctx.createOscillator();
  const gainMain = ctx.createGain();
  const gainHarmonic = ctx.createGain();

  oscMain.type = wave;
  oscMain.frequency.setValueAtTime(freq, startSec);

  oscHarmonic.type = 'sine';
  oscHarmonic.frequency.setValueAtTime(freq * 2, startSec);

  const clampedPeak = Math.max(0.0002, Math.min(1, peakGain));
  gainMain.gain.setValueAtTime(0.0001, startSec);
  gainMain.gain.exponentialRampToValueAtTime(clampedPeak, startSec + 0.012);
  gainMain.gain.exponentialRampToValueAtTime(0.0001, startSec + durationSec);

  gainHarmonic.gain.setValueAtTime(0.0001, startSec);
  gainHarmonic.gain.exponentialRampToValueAtTime(clampedPeak * 0.32, startSec + 0.012);
  gainHarmonic.gain.exponentialRampToValueAtTime(0.0001, startSec + durationSec * 0.85);

  oscMain.connect(gainMain);
  oscHarmonic.connect(gainHarmonic);
  gainMain.connect(destination);
  gainHarmonic.connect(destination);

  oscMain.start(startSec);
  oscHarmonic.start(startSec);
  oscMain.stop(startSec + durationSec + 0.02);
  oscHarmonic.stop(startSec + durationSec + 0.02);
}
