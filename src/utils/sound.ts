import type { SoundTheme } from '../types/wallet';

const SOUND_ENABLED_KEY = 'h7sker_sound_enabled';
const SOUND_THEME_KEY = 'h7sker_sound_theme';
const HAPTICS_ENABLED_KEY = 'h7sker_haptics_enabled';

export interface SoundSettings {
  enabled: boolean;
  theme: SoundTheme;
  haptics: boolean;
}

export function getSoundSettings(): SoundSettings {
  try {
    const enabled = localStorage.getItem(SOUND_ENABLED_KEY);
    const theme = localStorage.getItem(SOUND_THEME_KEY) as SoundTheme | null;
    const haptics = localStorage.getItem(HAPTICS_ENABLED_KEY);
    return {
      enabled: enabled !== 'false',
      theme: theme === 'minimal' || theme === 'classic' ? theme : 'studio',
      haptics: haptics !== 'false',
    };
  } catch {
    return { enabled: true, theme: 'studio', haptics: true };
  }
}

export function saveSoundSettings(settings: SoundSettings): void {
  try {
    localStorage.setItem(SOUND_ENABLED_KEY, String(settings.enabled));
    localStorage.setItem(SOUND_THEME_KEY, settings.theme);
    localStorage.setItem(HAPTICS_ENABLED_KEY, String(settings.haptics));
  } catch {
    // Ignore storage errors
  }
}

export function triggerHaptic(pattern: number | number[] = 12): void {
  try {
    if (!getSoundSettings().haptics) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Silently ignore unsupported devices
  }
}

interface ToneSpec {
  freq: number;
  endFreq?: number;
  start: number;
  duration: number;
  gain: number;
  type?: OscillatorType;
  harmonic?: number;
}

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedCtx || sharedCtx.state === 'closed') {
      sharedCtx = new AudioCtx();
    }
    if (sharedCtx.state === 'suspended') {
      sharedCtx.resume().catch(() => {});
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

function playSequence(tones: ToneSpec[]): void {
  const { enabled } = getSoundSettings();
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.85, now);
    master.connect(ctx.destination);

    for (const t of tones) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = t.type || 'sine';
      osc.frequency.setValueAtTime(t.freq, now + t.start);
      if (t.endFreq) {
        osc.frequency.exponentialRampToValueAtTime(t.endFreq, now + t.start + t.duration);
      }

      const attack = Math.min(0.018, t.duration * 0.25);
      gain.gain.setValueAtTime(0.0001, now + t.start);
      gain.gain.exponentialRampToValueAtTime(t.gain, now + t.start + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + t.start + t.duration);

      osc.connect(gain);
      gain.connect(master);
      osc.start(now + t.start);
      osc.stop(now + t.start + t.duration + 0.03);

      // Subtle warm overtone for richer musical chimes
      if (t.harmonic) {
        const over = ctx.createOscillator();
        const overGain = ctx.createGain();
        over.type = 'sine';
        over.frequency.setValueAtTime(t.freq * t.harmonic, now + t.start);
        if (t.endFreq) {
          over.frequency.exponentialRampToValueAtTime(
            t.endFreq * t.harmonic,
            now + t.start + t.duration
          );
        }
        overGain.gain.setValueAtTime(0.0001, now + t.start);
        overGain.gain.exponentialRampToValueAtTime(t.gain * 0.26, now + t.start + attack);
        overGain.gain.exponentialRampToValueAtTime(0.0001, now + t.start + t.duration * 0.85);
        over.connect(overGain);
        overGain.connect(master);
        over.start(now + t.start);
        over.stop(now + t.start + t.duration + 0.03);
      }
    }
  } catch {
    // Autoplay policies may restrict sound prior to user gesture
  }
}

export function playTap(): void {
  const { theme } = getSoundSettings();
  triggerHaptic(8);
  if (theme === 'minimal') {
    playSequence([
      { freq: 587.33, endFreq: 493.88, start: 0, duration: 0.055, gain: 0.055, type: 'sine' },
    ]);
  } else if (theme === 'classic') {
    playSequence([
      { freq: 740, endFreq: 520, start: 0, duration: 0.055, gain: 0.06, type: 'triangle', harmonic: 2 },
    ]);
  } else {
    playSequence([
      { freq: 987.77, endFreq: 659.25, start: 0, duration: 0.06, gain: 0.06, type: 'sine', harmonic: 1.5 },
    ]);
  }
}

export function playSwitchSound(): void {
  const { theme } = getSoundSettings();
  triggerHaptic(10);
  if (theme === 'minimal') {
    playSequence([
      { freq: 523.25, start: 0, duration: 0.08, gain: 0.06, harmonic: 2 },
    ]);
  } else if (theme === 'classic') {
    playSequence([
      { freq: 493.88, start: 0, duration: 0.07, gain: 0.065, type: 'triangle' },
      { freq: 739.99, start: 0.055, duration: 0.14, gain: 0.075, type: 'sine', harmonic: 2 },
    ]);
  } else {
    playSequence([
      { freq: 587.33, start: 0, duration: 0.09, gain: 0.065, harmonic: 1.5 },
      { freq: 880, start: 0.055, duration: 0.16, gain: 0.07, harmonic: 2 },
    ]);
  }
}

export function playSendSound(): void {
  const { theme } = getSoundSettings();
  triggerHaptic([14, 28, 22]);
  if (theme === 'minimal') {
    playSequence([
      { freq: 523.25, endFreq: 783.99, start: 0, duration: 0.22, gain: 0.09, harmonic: 2 },
      { freq: 1046.5, start: 0.11, duration: 0.34, gain: 0.08, type: 'sine' },
    ]);
  } else if (theme === 'classic') {
    playSequence([
      { freq: 523.25, start: 0, duration: 0.16, gain: 0.09, type: 'triangle', harmonic: 2 },
      { freq: 659.25, start: 0.08, duration: 0.2, gain: 0.1, type: 'triangle' },
      { freq: 783.99, start: 0.16, duration: 0.28, gain: 0.11, type: 'sine', harmonic: 2 },
      { freq: 1046.5, start: 0.24, duration: 0.42, gain: 0.09, type: 'sine' },
    ]);
  } else {
    playSequence([
      { freq: 440, endFreq: 659.25, start: 0, duration: 0.18, gain: 0.09, type: 'sine', harmonic: 1.5 },
      { freq: 659.25, start: 0.09, duration: 0.28, gain: 0.1, type: 'sine', harmonic: 2 },
      { freq: 987.77, start: 0.18, duration: 0.42, gain: 0.1, type: 'triangle', harmonic: 1.5 },
    ]);
  }
}

export function playReceiveChime(): void {
  const { theme } = getSoundSettings();
  triggerHaptic([18, 36, 26]);
  if (theme === 'minimal') {
    playSequence([
      { freq: 587.33, start: 0, duration: 0.26, gain: 0.1, harmonic: 2 },
      { freq: 880, start: 0.12, duration: 0.44, gain: 0.11, harmonic: 1.5 },
    ]);
  } else if (theme === 'classic') {
    playSequence([
      { freq: 523.25, start: 0, duration: 0.2, gain: 0.1, type: 'triangle', harmonic: 2 },
      { freq: 659.25, start: 0.09, duration: 0.24, gain: 0.11, type: 'triangle' },
      { freq: 783.99, start: 0.18, duration: 0.28, gain: 0.11, type: 'sine' },
      { freq: 1046.5, start: 0.27, duration: 0.55, gain: 0.12, type: 'sine', harmonic: 2 },
    ]);
  } else {
    playSequence([
      { freq: 523.25, start: 0, duration: 0.28, gain: 0.1, type: 'sine', harmonic: 2 },
      { freq: 783.99, start: 0.08, duration: 0.34, gain: 0.11, type: 'sine', harmonic: 1.5 },
      { freq: 1046.5, start: 0.17, duration: 0.48, gain: 0.11, type: 'sine', harmonic: 2 },
      { freq: 1318.51, start: 0.26, duration: 0.58, gain: 0.08, type: 'triangle' },
    ]);
  }
}

export function playRedeemSound(): void {
  const { theme } = getSoundSettings();
  triggerHaptic([20, 28, 20, 28, 48]);
  const type: OscillatorType = theme === 'classic' ? 'triangle' : 'sine';
  playSequence([
    { freq: 523.25, start: 0, duration: 0.18, gain: 0.1, type, harmonic: 2 },
    { freq: 659.25, start: 0.09, duration: 0.2, gain: 0.1, type },
    { freq: 783.99, start: 0.18, duration: 0.24, gain: 0.11, type, harmonic: 1.5 },
    { freq: 1046.5, start: 0.27, duration: 0.52, gain: 0.13, type: 'sine', harmonic: 2 },
    { freq: 1318.51, start: 0.34, duration: 0.55, gain: 0.09, type: 'triangle' },
    { freq: 1567.98, start: 0.42, duration: 0.62, gain: 0.07, type: 'sine' },
  ]);
}

export function playConvertSound(): void {
  const { theme } = getSoundSettings();
  triggerHaptic([12, 22, 18]);
  const type: OscillatorType = theme === 'classic' ? 'triangle' : 'sine';
  playSequence([
    { freq: 392, endFreq: 523.25, start: 0, duration: 0.2, gain: 0.09, type, harmonic: 2 },
    { freq: 587.33, endFreq: 783.99, start: 0.12, duration: 0.24, gain: 0.1, type },
    { freq: 1046.5, start: 0.24, duration: 0.44, gain: 0.1, type: 'sine', harmonic: 1.5 },
  ]);
}

export function playCardSound(): void {
  const { theme } = getSoundSettings();
  triggerHaptic(14);
  playSequence([
    {
      freq: theme === 'minimal' ? 420 : 340,
      endFreq: 740,
      start: 0,
      duration: 0.12,
      gain: 0.08,
      type: 'triangle',
      harmonic: 2,
    },
    { freq: 987.77, start: 0.07, duration: 0.22, gain: 0.06, type: 'sine' },
  ]);
}

export function playSuccessSound(): void {
  triggerHaptic([12, 22, 28]);
  playSequence([
    { freq: 587.33, start: 0, duration: 0.16, gain: 0.09, type: 'sine', harmonic: 2 },
    { freq: 880, start: 0.09, duration: 0.26, gain: 0.11, type: 'sine', harmonic: 1.5 },
    { freq: 1174.66, start: 0.18, duration: 0.36, gain: 0.08, type: 'triangle' },
  ]);
}

export function playErrorSound(): void {
  triggerHaptic([35, 28, 35]);
  playSequence([
    { freq: 240, endFreq: 185, start: 0, duration: 0.15, gain: 0.085, type: 'triangle' },
    { freq: 180, endFreq: 140, start: 0.11, duration: 0.22, gain: 0.075, type: 'sine' },
  ]);
}

export function playUnlockSound(): void {
  triggerHaptic([12, 18, 22]);
  playSequence([
    { freq: 523.25, start: 0, duration: 0.14, gain: 0.09, type: 'sine', harmonic: 2 },
    { freq: 783.99, start: 0.08, duration: 0.22, gain: 0.1, type: 'sine', harmonic: 1.5 },
    { freq: 1046.5, start: 0.16, duration: 0.34, gain: 0.1, type: 'triangle' },
  ]);
}
