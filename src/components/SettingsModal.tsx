import { useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  EyeOff,
  Fingerprint,
  Globe,
  Landmark,
  Lock,
  LogOut,
  Play,
  Smartphone,
  Vibrate,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { LegalCurrency, LegalWalletDoc, SoundTheme } from '../types/wallet';
import { createLegalWallet, updateLegalWalletCurrency } from '../services/walletService';
import { parseReadableError } from '../lib/firebase';
import {
  getTranslations,
  LANGUAGE_LIST,
  type AppLanguage,
  type TranslationStrings,
} from '../utils/i18n';
import {
  hashSecurityPin,
  isValidPin,
  LEGAL_CURRENCY_LIST,
  type DisplayCurrency,
} from '../utils/walletLogic';
import {
  disableBiometric,
  isBiometricAvailable,
  registerBiometric,
} from '../utils/biometrics';
import {
  getSoundSettings,
  playErrorSound,
  playReceiveChime,
  playSuccessSound,
  playTap,
  saveSoundSettings,
} from '../utils/sound';

interface SettingsModalProps {
  open: boolean;
  uid: string;
  username: string;
  email: string;
  legalWallet: LegalWalletDoc | null;
  currency: DisplayCurrency;
  language: AppLanguage;
  t?: TranslationStrings;
  hasPin: boolean;
  requirePinOnOpen: boolean;
  biometricEnabled: boolean;
  privacyDefault: boolean;
  onClose: () => void;
  onChangeCurrency: (next: DisplayCurrency) => void;
  onChangeLanguage: (next: AppLanguage) => void;
  onLegalWalletCreated: (wallet: LegalWalletDoc) => void;
  onPinUpdated: (hash: string | null) => void;
  onToggleRequirePinOnOpen: () => void;
  onBiometricChanged: (enabled: boolean) => void;
  onTogglePrivacyDefault: () => void;
  onLockNow: () => void;
  onSignOut: () => void;
}

function ToggleSwitch({
  checked,
  disabled = false,
  label,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  label: string;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-all duration-200 cursor-pointer disabled:opacity-40 ${
        checked
          ? 'bg-white border-white'
          : 'bg-neutral-800 border-white/15 hover:border-white/30'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full transition-transform duration-200 ease-out shadow-sm ${
          checked ? 'translate-x-6 bg-black' : 'translate-x-1 bg-neutral-400'
        }`}
      />
    </button>
  );
}

export function SettingsModal({
  open,
  uid,
  username,
  email,
  legalWallet,
  currency,
  language,
  t = getTranslations(language),
  hasPin,
  requirePinOnOpen,
  biometricEnabled,
  privacyDefault,
  onClose,
  onChangeCurrency,
  onChangeLanguage,
  onLegalWalletCreated,
  onPinUpdated,
  onToggleRequirePinOnOpen,
  onBiometricChanged,
  onTogglePrivacyDefault,
  onLockNow,
  onSignOut,
}: SettingsModalProps) {
  const [selectedLegalCurrency, setSelectedLegalCurrency] = useState<LegalCurrency>(
    legalWallet?.currency ?? 'USD'
  );
  const [creatingLegal, setCreatingLegal] = useState(false);
  const [legalStatus, setLegalStatus] = useState<{ text: string; ok: boolean } | null>(null);

  const [bioAvailable, setBioAvailable] = useState(false);
  const [bioBusy, setBioBusy] = useState(false);
  const [bioStatus, setBioStatus] = useState<string | null>(null);

  const [soundState, setSoundState] = useState(() => getSoundSettings());

  const [pinDraft, setPinDraft] = useState('');
  const [pinStatus, setPinStatus] = useState<{ text: string; ok: boolean } | null>(null);
  const [savingPin, setSavingPin] = useState(false);

  const [copiedHandle, setCopiedHandle] = useState(false);

  useEffect(() => {
    if (open) {
      isBiometricAvailable().then(setBioAvailable).catch(() => setBioAvailable(false));
      setSoundState(getSoundSettings());
      setSelectedLegalCurrency(legalWallet?.currency ?? 'USD');
      setBioStatus(null);
      setLegalStatus(null);
      setPinStatus(null);
    }
  }, [open, legalWallet]);

  if (!open) return null;

  const updateSound = (patch: Partial<typeof soundState>) => {
    const next = { ...soundState, ...patch };
    setSoundState(next);
    saveSoundSettings(next);
  };

  const handleCreateOrSwitchLegal = async () => {
    setCreatingLegal(true);
    setLegalStatus(null);
    try {
      if (!legalWallet) {
        const created = await createLegalWallet(uid, selectedLegalCurrency);
        playSuccessSound();
        onLegalWalletCreated(created);
        setLegalStatus({ text: `${created.currency} wallet active`, ok: true });
      } else if (legalWallet.balanceMinor === 0 && selectedLegalCurrency !== legalWallet.currency) {
        await updateLegalWalletCurrency(uid, selectedLegalCurrency);
        playSuccessSound();
        setLegalStatus({ text: `Switched to ${selectedLegalCurrency}`, ok: true });
      }
    } catch (err) {
      playErrorSound();
      setLegalStatus({ text: parseReadableError(err, 'Unable to update wallet.'), ok: false });
    } finally {
      setCreatingLegal(false);
    }
  };

  const handleToggleBiometric = async () => {
    setBioBusy(true);
    setBioStatus(null);
    try {
      if (biometricEnabled) {
        disableBiometric(uid);
        onBiometricChanged(false);
        playTap();
      } else {
        await registerBiometric(uid, username);
        onBiometricChanged(true);
        playSuccessSound();
      }
    } catch (err) {
      playErrorSound();
      setBioStatus(parseReadableError(err, 'Biometric lock is not set up on this device.'));
    } finally {
      setBioBusy(false);
    }
  };

  const handleSavePin = async (e: FormEvent) => {
    e.preventDefault();
    if (!isValidPin(pinDraft)) {
      playErrorSound();
      setPinStatus({ text: 'Enter 4 digits', ok: false });
      return;
    }
    setSavingPin(true);
    setPinStatus(null);
    try {
      const hashed = await hashSecurityPin(pinDraft, uid);
      onPinUpdated(hashed);
      setPinDraft('');
      playSuccessSound();
      setPinStatus({ text: 'PIN saved', ok: true });
    } catch {
      playErrorSound();
      setPinStatus({ text: 'Could not save PIN', ok: false });
    } finally {
      setSavingPin(false);
    }
  };

  const handleCopyHandle = async () => {
    try {
      await navigator.clipboard.writeText(`@${username}`);
      playTap();
      setCopiedHandle(true);
      setTimeout(() => setCopiedHandle(false), 1600);
    } catch {
      // Ignore
    }
  };

  const initials = username.slice(0, 2).toUpperCase();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.settings}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4 safe-top-pad animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-neutral-950 text-white border border-white/10 rounded-t-[28px] sm:rounded-[28px] shadow-2xl shadow-black/80 flex flex-col max-h-[88dvh] overflow-hidden animate-sheet-up"
      >
        {/* Mobile grab indicator */}
        <div className="sm:hidden pt-2.5 flex justify-center shrink-0">
          <div className="w-10 h-1 rounded-full bg-white/20" />
        </div>

        {/* Fixed Header — Close button never scrolls away or overlaps */}
        <header className="shrink-0 flex items-center justify-between gap-3 px-5 py-4 border-b border-white/10">
          <h2 className="font-display text-lg font-extrabold tracking-tight text-white">
            {t.settings}
          </h2>
          <button
            type="button"
            onClick={() => {
              playTap();
              onClose();
            }}
            aria-label={t.close}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 active:scale-90 text-white flex items-center justify-center shrink-0 transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Scrollable Body */}
        <div className="flex-1 scroll-touch px-5 py-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] space-y-5">
          {/* Account Card */}
          <section className="bg-neutral-900/90 border border-white/8 rounded-2xl p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-full bg-white text-black font-display font-extrabold text-sm flex items-center justify-center shrink-0">
                {initials}
              </div>
              <div className="min-w-0">
                <button
                  type="button"
                  onClick={handleCopyHandle}
                  className="inline-flex items-center gap-1.5 font-mono text-sm font-bold text-white hover:text-neutral-300 transition-colors cursor-pointer"
                >
                  @{username}
                  {copiedHandle ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-neutral-500" />
                  )}
                </button>
                <div className="text-xs text-neutral-400 truncate">{email}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                playTap();
                onSignOut();
              }}
              aria-label={t.signOut}
              className="w-10 h-10 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 active:scale-95 text-rose-400 flex items-center justify-center shrink-0 transition-all cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </section>

          {/* Security Group */}
          <section className="space-y-2">
            <div className="px-1 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
              Security
            </div>
            <div className="bg-neutral-900/90 border border-white/8 rounded-2xl divide-y divide-white/8 overflow-hidden">
              {/* Biometric Row */}
              <div className="p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-white/10 text-white flex items-center justify-center shrink-0">
                    <Fingerprint className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate">{t.fingerprintLock}</div>
                    <div className="text-[11px] text-neutral-400">
                      {biometricEnabled ? t.active : bioAvailable ? t.sensorReady : 'PIN available'}
                    </div>
                  </div>
                </div>
                <ToggleSwitch
                  checked={biometricEnabled}
                  disabled={bioBusy}
                  label={t.fingerprintLock}
                  onChange={handleToggleBiometric}
                />
              </div>
              {bioStatus && (
                <div className="px-4 py-2.5 text-xs font-medium text-rose-400 bg-rose-500/5">
                  {bioStatus}
                </div>
              )}

              {/* 4-Digit PIN Row */}
              <form onSubmit={handleSavePin} className="p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-white/10 text-white flex items-center justify-center shrink-0">
                      <Lock className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white">4-Digit PIN</div>
                      <div className="text-[11px] text-neutral-400">
                        {hasPin ? 'Active' : 'Not set'}
                      </div>
                    </div>
                  </div>
                  {hasPin && (
                    <button
                      type="button"
                      onClick={() => {
                        playTap();
                        onPinUpdated(null);
                        setPinStatus({ text: 'PIN removed', ok: true });
                      }}
                      className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 text-xs font-bold transition-colors cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={pinDraft}
                    onChange={(e) => {
                      setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4));
                      setPinStatus(null);
                    }}
                    placeholder={hasPin ? '••••' : 'Enter 4 digits'}
                    aria-label="Security PIN"
                    className="flex-1 h-11 px-4 rounded-xl bg-black border border-white/15 focus:border-white text-white placeholder:text-neutral-600 font-mono text-sm font-bold tracking-[0.25em] outline-none transition-colors"
                  />
                  <button
                    type="submit"
                    disabled={savingPin || pinDraft.length !== 4}
                    className="h-11 px-5 rounded-xl bg-white hover:bg-neutral-200 active:scale-95 disabled:opacity-35 text-black text-xs font-bold transition-all cursor-pointer shrink-0"
                  >
                    {hasPin ? 'Update' : 'Save'}
                  </button>
                </div>
                {pinStatus && (
                  <div className={`text-xs font-semibold ${pinStatus.ok ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {pinStatus.text}
                  </div>
                )}
              </form>

              {/* Lock on Open Row */}
              {hasPin && (
                <div className="p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-white/10 text-white flex items-center justify-center shrink-0">
                      <Smartphone className="w-4 h-4" />
                    </div>
                    <span className="text-sm font-bold text-white">Lock on open</span>
                  </div>
                  <ToggleSwitch
                    checked={requirePinOnOpen}
                    label="Lock on open"
                    onChange={() => {
                      playTap();
                      onToggleRequirePinOnOpen();
                    }}
                  />
                </div>
              )}

              {(biometricEnabled || hasPin) && (
                <div className="p-3">
                  <button
                    type="button"
                    onClick={() => {
                      playTap();
                      onClose();
                      onLockNow();
                    }}
                    className="w-full h-11 rounded-xl bg-white/10 hover:bg-white/15 active:scale-[0.98] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    {t.lockNow}
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Wallet & Currency Group */}
          <section className="space-y-2">
            <div className="px-1 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
              Wallet
            </div>
            <div className="bg-neutral-900/90 border border-white/8 rounded-2xl divide-y divide-white/8 overflow-hidden">
              {/* Legal Wallet */}
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <Landmark className="w-4 h-4 text-white" />
                    <span className="text-sm font-bold text-white">{t.settingsLegalWallet}</span>
                  </div>
                  <span className={`font-mono text-[11px] font-bold ${legalWallet ? 'text-emerald-400' : 'text-neutral-500'}`}>
                    {legalWallet ? legalWallet.currency : t.notCreated}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {LEGAL_CURRENCY_LIST.map((meta) => {
                    const active = selectedLegalCurrency === meta.code;
                    const locked = Boolean(
                      legalWallet && legalWallet.balanceMinor > 0 && legalWallet.currency !== meta.code
                    );
                    return (
                      <button
                        key={meta.code}
                        type="button"
                        disabled={locked}
                        onClick={() => {
                          playTap();
                          setSelectedLegalCurrency(meta.code);
                        }}
                        className={`h-12 rounded-xl text-center transition-all active:scale-95 cursor-pointer disabled:opacity-25 ${
                          active
                            ? 'bg-white text-black shadow-sm'
                            : 'bg-black/60 border border-white/10 text-neutral-300 hover:text-white hover:border-white/25'
                        }`}
                      >
                        <div className="font-mono text-[11px] font-bold leading-none">{meta.code}</div>
                        <div className={`text-[10px] mt-1 leading-none ${active ? 'text-neutral-600' : 'text-neutral-500'}`}>
                          {meta.symbol}
                        </div>
                      </button>
                    );
                  })}
                </div>
                {!legalWallet ? (
                  <button
                    type="button"
                    onClick={handleCreateOrSwitchLegal}
                    disabled={creatingLegal}
                    className="w-full h-11 rounded-xl bg-white hover:bg-neutral-200 active:scale-[0.98] disabled:opacity-50 text-black text-xs font-bold transition-all cursor-pointer"
                  >
                    {creatingLegal ? t.creating : `${t.createLegalWallet} (${selectedLegalCurrency})`}
                  </button>
                ) : legalWallet.balanceMinor === 0 && selectedLegalCurrency !== legalWallet.currency ? (
                  <button
                    type="button"
                    onClick={handleCreateOrSwitchLegal}
                    disabled={creatingLegal}
                    className="w-full h-11 rounded-xl bg-white hover:bg-neutral-200 active:scale-[0.98] disabled:opacity-50 text-black text-xs font-bold transition-all cursor-pointer"
                  >
                    {creatingLegal ? t.loading : `${t.switchCurrency} ${selectedLegalCurrency}`}
                  </button>
                ) : null}
                {legalStatus && (
                  <div className={`text-xs font-semibold ${legalStatus.ok ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {legalStatus.text}
                  </div>
                )}
              </div>

              {/* Display Currency */}
              <div className="p-4 space-y-3">
                <div className="text-sm font-bold text-white">{t.displayCurrency}</div>
                <div className="grid grid-cols-5 gap-1.5">
                  {LEGAL_CURRENCY_LIST.map((meta) => {
                    const active = currency === meta.code;
                    return (
                      <button
                        key={meta.code}
                        type="button"
                        onClick={() => {
                          playTap();
                          onChangeCurrency(meta.code);
                        }}
                        className={`h-9 rounded-xl font-mono text-[11px] font-bold transition-all active:scale-95 cursor-pointer ${
                          active
                            ? 'bg-white text-black'
                            : 'bg-black/60 border border-white/10 text-neutral-400 hover:text-white'
                        }`}
                      >
                        {meta.code}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Privacy Mode */}
              <div className="p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-white/10 text-white flex items-center justify-center shrink-0">
                    <EyeOff className="w-4 h-4" />
                  </div>
                  <span className="text-sm font-bold text-white">{t.privacyMode}</span>
                </div>
                <ToggleSwitch
                  checked={privacyDefault}
                  label={t.privacyMode}
                  onChange={() => {
                    playTap();
                    onTogglePrivacyDefault();
                  }}
                />
              </div>
            </div>
          </section>

          {/* Preferences Group */}
          <section className="space-y-2">
            <div className="px-1 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
              Preferences
            </div>
            <div className="bg-neutral-900/90 border border-white/8 rounded-2xl divide-y divide-white/8 overflow-hidden">
              {/* Sound */}
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-white/10 text-white flex items-center justify-center shrink-0">
                      {soundState.enabled ? (
                        <Volume2 className="w-4 h-4" />
                      ) : (
                        <VolumeX className="w-4 h-4 text-neutral-500" />
                      )}
                    </div>
                    <span className="text-sm font-bold text-white">Sound</span>
                  </div>
                  <ToggleSwitch
                    checked={soundState.enabled}
                    label="Sound"
                    onChange={() => {
                      const nextEnabled = !soundState.enabled;
                      updateSound({ enabled: nextEnabled });
                      if (nextEnabled) {
                        setTimeout(() => playReceiveChime(), 40);
                      }
                    }}
                  />
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex-1 grid grid-cols-3 gap-1 p-1 bg-black/70 rounded-xl border border-white/10">
                    {(['studio', 'minimal', 'classic'] as SoundTheme[]).map((theme) => (
                      <button
                        key={theme}
                        type="button"
                        onClick={() => {
                          updateSound({ theme });
                          setTimeout(() => playReceiveChime(), 20);
                        }}
                        className={`h-8 rounded-lg text-xs font-bold capitalize transition-all cursor-pointer ${
                          soundState.theme === theme
                            ? 'bg-white text-black'
                            : 'text-neutral-400 hover:text-white'
                        }`}
                      >
                        {theme}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => playReceiveChime()}
                    aria-label="Preview sound"
                    className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 active:scale-90 text-white flex items-center justify-center shrink-0 transition-all cursor-pointer"
                  >
                    <Play className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Haptics */}
              <div className="p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-white/10 text-white flex items-center justify-center shrink-0">
                    <Vibrate className="w-4 h-4" />
                  </div>
                  <span className="text-sm font-bold text-white">Haptics</span>
                </div>
                <ToggleSwitch
                  checked={soundState.haptics}
                  label="Haptics"
                  onChange={() => {
                    updateSound({ haptics: !soundState.haptics });
                    playTap();
                  }}
                />
              </div>

              {/* Language */}
              <div className="p-4 space-y-3">
                <div className="flex items-center gap-2.5 text-sm font-bold text-white">
                  <Globe className="w-4 h-4" />
                  {t.settingsLanguage}
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                  {LANGUAGE_LIST.map((item) => {
                    const active = language === item.code;
                    return (
                      <button
                        key={item.code}
                        type="button"
                        onClick={() => {
                          playTap();
                          onChangeLanguage(item.code);
                        }}
                        className={`py-2.5 px-1.5 rounded-xl text-center transition-all active:scale-95 cursor-pointer ${
                          active
                            ? 'bg-white text-black'
                            : 'bg-black/60 border border-white/10 text-neutral-300 hover:text-white'
                        }`}
                      >
                        <div className="text-xs font-bold leading-tight">{item.nativeLabel}</div>
                        <div className={`font-mono text-[9px] mt-0.5 ${active ? 'text-neutral-600' : 'text-neutral-500'}`}>
                          {item.shortLabel}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* Sign Out Button */}
          <button
            type="button"
            onClick={() => {
              playTap();
              onSignOut();
            }}
            className="w-full h-12 rounded-2xl bg-rose-500/12 hover:bg-rose-500/20 active:scale-[0.98] border border-rose-500/25 text-rose-400 text-sm font-bold inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            {t.signOut}
          </button>
        </div>
      </div>
    </div>
  );
}
