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
}

function playSequence(tones: ToneSpec[]): void {
  const { enabled } = getSoundSettings();
  if (!enabled) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    let maxEnd = 0;
    for (const t of tones) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = t.type || 'sine';
      osc.frequency.setValueAtTime(t.freq, now + t.start);
      if (t.endFreq) {
        osc.frequency.exponentialRampToValueAtTime(t.endFreq, now + t.start + t.duration);
      }
      gain.gain.setValueAtTime(0.0001, now + t.start);
      gain.gain.exponentialRampToValueAtTime(t.gain, now + t.start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + t.start + t.duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + t.start);
      osc.stop(now + t.start + t.duration + 0.02);
      maxEnd = Math.max(maxEnd, t.start + t.duration);
    }

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, Math.ceil((maxEnd + 0.15) * 1000));
  } catch {
    // Autoplay policies may restrict sound prior to gesture
  }
}

export function playTap(): void {
  const { theme } = getSoundSettings();
  triggerHaptic(8);
  if (theme === 'minimal') {
    playSequence([{ freq: 520, start: 0, duration: 0.04, gain: 0.045, type: 'sine' }]);
  } else if (theme === 'classic') {
    playSequence([{ freq: 680, endFreq: 420, start: 0, duration: 0.045, gain: 0.055, type: 'triangle' }]);
  } else {
    playSequence([{ freq: 920, endFreq: 620, start: 0, duration: 0.05, gain: 0.05, type: 'sine' }]);
  }
}

export function playSwitchSound(): void {
  const { theme } = getSoundSettings();
  triggerHaptic(10);
  if (theme === 'minimal') {
    playSequence([{ freq: 440, start: 0, duration: 0.06, gain: 0.05 }]);
  } else if (theme === 'classic') {
    playSequence([
      { freq: 500, start: 0, duration: 0.05, gain: 0.05, type: 'triangle' },
      { freq: 660, start: 0.045, duration: 0.08, gain: 0.06, type: 'triangle' },
    ]);
  } else {
    playSequence([
      { freq: 620, start: 0, duration: 0.06, gain: 0.055 },
      { freq: 880, start: 0.04, duration: 0.09, gain: 0.055 },
    ]);
  }
}

export function playSendSound(): void {
  const { theme } = getSoundSettings();
  triggerHaptic([14, 30, 22]);
  if (theme === 'minimal') {
    playSequence([
      { freq: 480, endFreq: 760, start: 0, duration: 0.16, gain: 0.08 },
    ]);
  } else if (theme === 'classic') {
    playSequence([
      { freq: 523.25, start: 0, duration: 0.1, gain: 0.09, type: 'triangle' },
      { freq: 783.99, start: 0.07, duration: 0.18, gain: 0.11, type: 'triangle' },
      { freq: 1046.5, start: 0.15, duration: 0.25, gain: 0.09, type: 'sine' },
    ]);
  } else {
    playSequence([
      { freq: 440, endFreq: 660, start: 0, duration: 0.12, gain: 0.09, type: 'sine' },
      { freq: 659.25, endFreq: 987.77, start: 0.09, duration: 0.22, gain: 0.11, type: 'sine' },
      { freq: 1318.5, start: 0.18, duration: 0.28, gain: 0.06, type: 'triangle' },
    ]);
  }
}

export function playReceiveChime(): void {
  const { theme } = getSoundSettings();
  triggerHaptic([18, 40, 24]);
  if (theme === 'minimal') {
    playSequence([
      { freq: 587.33, start: 0, duration: 0.18, gain: 0.09 },
      { freq: 880, start: 0.11, duration: 0.28, gain: 0.1 },
    ]);
  } else if (theme === 'classic') {
    playSequence([
      { freq: 523.25, start: 0, duration: 0.15, gain: 0.1, type: 'triangle' },
      { freq: 659.25, start: 0.09, duration: 0.16, gain: 0.11, type: 'triangle' },
      { freq: 1046.5, start: 0.18, duration: 0.36, gain: 0.12, type: 'sine' },
    ]);
  } else {
    playSequence([
      { freq: 587.33, start: 0, duration: 0.22, gain: 0.11, type: 'sine' },
      { freq: 880, start: 0.08, duration: 0.26, gain: 0.12, type: 'sine' },
      { freq: 1174.66, start: 0.16, duration: 0.38, gain: 0.09, type: 'triangle' },
    ]);
  }
}

export function playRedeemSound(): void {
  const { theme } = getSoundSettings();
  triggerHaptic([20, 30, 20, 30, 45]);
  const type: OscillatorType = theme === 'classic' ? 'triangle' : 'sine';
  playSequence([
    { freq: 523.25, start: 0, duration: 0.12, gain: 0.1, type },
    { freq: 659.25, start: 0.08, duration: 0.14, gain: 0.1, type },
    { freq: 783.99, start: 0.16, duration: 0.16, gain: 0.11, type },
    { freq: 1046.5, start: 0.24, duration: 0.42, gain: 0.13, type: 'sine' },
    { freq: 1318.51, start: 0.3, duration: 0.42, gain: 0.07, type: 'triangle' },
  ]);
}

export function playConvertSound(): void {
  const { theme } = getSoundSettings();
  triggerHaptic([12, 24, 18]);
  const type: OscillatorType = theme === 'classic' ? 'triangle' : 'sine';
  playSequence([
    { freq: 392, endFreq: 523.25, start: 0, duration: 0.14, gain: 0.09, type },
    { freq: 587.33, endFreq: 783.99, start: 0.11, duration: 0.18, gain: 0.1, type },
    { freq: 987.77, start: 0.22, duration: 0.32, gain: 0.1, type: 'sine' },
  ]);
}

export function playCardSound(): void {
  const { theme } = getSoundSettings();
  triggerHaptic(14);
  playSequence([
    { freq: theme === 'minimal' ? 400 : 320, endFreq: 680, start: 0, duration: 0.09, gain: 0.07, type: 'triangle' },
    { freq: 860, start: 0.05, duration: 0.12, gain: 0.05, type: 'sine' },
  ]);
}

export function playSuccessSound(): void {
  triggerHaptic([12, 24, 28]);
  playSequence([
    { freq: 659.25, start: 0, duration: 0.12, gain: 0.09, type: 'sine' },
    { freq: 987.77, start: 0.09, duration: 0.26, gain: 0.11, type: 'sine' },
  ]);
}

export function playErrorSound(): void {
  triggerHaptic([35, 30, 35]);
  playSequence([
    { freq: 240, endFreq: 185, start: 0, duration: 0.14, gain: 0.09, type: 'sawtooth' },
    { freq: 180, endFreq: 145, start: 0.11, duration: 0.18, gain: 0.08, type: 'triangle' },
  ]);
}

export function playUnlockSound(): void {
  triggerHaptic([12, 18, 22]);
  playSequence([
    { freq: 523.25, start: 0, duration: 0.09, gain: 0.08, type: 'sine' },
    { freq: 783.99, start: 0.07, duration: 0.16, gain: 0.1, type: 'sine' },
    { freq: 1046.5, start: 0.13, duration: 0.24, gain: 0.09, type: 'triangle' },
  ]);
}
