import { ALERT_TONES, PRE_ALERT_TONE } from '../constants/candle';
import type { AlertKind, AlertSeverity } from '../types/candle';

let sharedAudioCtx: AudioContext | null = null;

/**
 * Returns or lazily creates a Web Audio `AudioContext` for alert chimes.
 */
function ensureAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return null;

  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtor();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {
      // Autoplay policies may keep context suspended until first click.
    });
  }
  return sharedAudioCtx;
}

/**
 * Plays a short synthesized chime distinct for M5 (1 light chime),
 * M15 (2 rising chimes), H1 (3 resonant chimes), or pre-alert (1 soft tick).
 *
 * @param kind - Alert kind ('close' | 'pre-alert').
 * @param severity - Highest timeframe severity ('M5' | 'M15' | 'H1').
 * @param volume - Master volume from 0.0 to 1.0.
 */
export function playAlertSound(kind: AlertKind, severity: AlertSeverity, volume: number): void {
  const clampedVol = Math.max(0, Math.min(1, volume));
  if (clampedVol <= 0.001) return;

  const ctx = ensureAudioContext();
  if (!ctx) return;

  const startAt = ctx.currentTime + 0.01;

  if (kind === 'pre-alert') {
    scheduleTone(
      ctx,
      PRE_ALERT_TONE.freq,
      startAt,
      PRE_ALERT_TONE.durationSec,
      clampedVol * PRE_ALERT_TONE.gainScale * 0.25,
      'sine',
    );
    return;
  }

  const notes = ALERT_TONES[severity];
  for (const note of notes) {
    scheduleTone(
      ctx,
      note.freq,
      startAt + note.delaySec,
      note.durationSec,
      clampedVol * note.gainScale * 0.3,
      severity === 'H1' ? 'triangle' : 'sine',
    );
  }
}

/**
 * Schedules a single smooth-envelope oscillator tone on the given AudioContext.
 *
 * @param ctx - Active Web Audio context.
 * @param freq - Frequency in Hz.
 * @param startSec - AudioContext start time in seconds.
 * @param durationSec - Tone duration in seconds.
 * @param peakGain - Peak amplitude (0..1).
 * @param wave - Oscillator waveform type.
 */
function scheduleTone(
  ctx: AudioContext,
  freq: number,
  startSec: number,
  durationSec: number,
  peakGain: number,
  wave: OscillatorType,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = wave;
  osc.frequency.setValueAtTime(freq, startSec);

  gain.gain.setValueAtTime(0.0001, startSec);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peakGain), startSec + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, startSec + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startSec);
  osc.stop(startSec + durationSec + 0.02);
}
