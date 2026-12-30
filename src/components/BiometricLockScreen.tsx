import { useState, type FormEvent } from 'react';
import { Fingerprint, Lock, ShieldCheck } from 'lucide-react';
import { verifyBiometric } from '../utils/biometrics';
import { hashSecurityPin } from '../utils/walletLogic';
import { getTranslations, type TranslationStrings } from '../utils/i18n';
import { playErrorSound, playTap, playUnlockSound } from '../utils/sound';
import { H7BrandMark } from './HHXLogo';

interface BiometricLockScreenProps {
  uid: string;
  username: string;
  hasBiometric: boolean;
  hasPin: boolean;
  pinHash: string;
  t?: TranslationStrings;
  onUnlock: () => void;
}

export function BiometricLockScreen({
  uid,
  username,
  hasBiometric,
  hasPin,
  pinHash,
  t = getTranslations('en'),
  onUnlock,
}: BiometricLockScreenProps) {
  const [pinInput, setPinInput] = useState('');
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleBiometric = async () => {
    setError(null);
    setScanning(true);
    try {
      const ok = await verifyBiometric(uid);
      if (ok) {
        playUnlockSound();
        onUnlock();
      } else {
        playErrorSound();
        setError(t.verificationFailed);
      }
    } catch {
      playErrorSound();
      setError(t.biometricCancelled);
    } finally {
      setScanning(false);
    }
  };

  const handlePinSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const hashed = await hashSecurityPin(pinInput, uid);
    if (hashed === pinHash) {
      playUnlockSound();
      onUnlock();
    } else {
      playErrorSound();
      setPinInput('');
      setError(t.incorrectPin);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-black text-white flex flex-col items-center justify-center p-6 safe-top-pad safe-bottom-pad animate-fade-in">
      <div className="w-full max-w-xs space-y-8 text-center animate-fade-up">
        <div className="flex flex-col items-center gap-3">
          <H7BrandMark size={48} />
          <div>
            <div className="font-display text-2xl font-extrabold tracking-tight">H7SKER</div>
            <div className="font-mono text-xs text-neutral-400 mt-0.5">@{username}</div>
          </div>
        </div>

        {hasBiometric && (
          <div className="space-y-3">
            <button
              type="button"
              onClick={handleBiometric}
              disabled={scanning}
              className={`w-24 h-24 rounded-full bg-white text-black mx-auto flex items-center justify-center transition-transform active:scale-95 cursor-pointer ${
                scanning ? 'animate-scan-pulse' : 'hover:scale-105'
              }`}
              aria-label={t.touchToUnlock}
            >
              <Fingerprint className="w-11 h-11" />
            </button>
            <div className="text-xs font-semibold text-neutral-300 tracking-wider uppercase">
              {scanning ? t.scanning : t.touchToUnlock}
            </div>
          </div>
        )}

        {hasPin && (
          <form onSubmit={handlePinSubmit} className="space-y-3">
            <div className="relative">
              <Lock className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                  setError(null);
                }}
                placeholder={t.pinPlaceholder}
                className="w-full pl-10 pr-4 py-3.5 rounded-xl bg-neutral-900 border border-neutral-800 focus:border-white text-white placeholder:text-neutral-500 outline-none font-mono text-center text-lg tracking-[0.4em]"
              />
            </div>
            <button
              type="submit"
              disabled={pinInput.length !== 4}
              onClick={() => playTap()}
              className="w-full py-3 rounded-xl bg-white hover:bg-neutral-200 disabled:opacity-30 text-black font-bold text-sm transition-colors cursor-pointer"
            >
              {t.unlock}
            </button>
          </form>
        )}

        {!hasBiometric && !hasPin && (
          <button
            type="button"
            onClick={() => {
              playUnlockSound();
              onUnlock();
            }}
            className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-xl bg-white text-black font-bold text-sm cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            {t.unlock}
          </button>
        )}

        {error && (
          <p role="alert" className="text-xs font-semibold text-rose-400">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
