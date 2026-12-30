import { useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Download,
  EyeOff,
  Fingerprint,
  Globe,
  Landmark,
  Lock,
  LogOut,
  Package,
  Settings,
  Smartphone,
  Vibrate,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { LegalCurrency, LegalWalletDoc, SoundTheme, TransactionDoc } from '../types/wallet';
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
  serializeTransactionsCSV,
  type DisplayCurrency,
} from '../utils/walletLogic';
import {
  disableBiometric,
  isBiometricAvailable,
  registerBiometric,
} from '../utils/biometrics';
import { downloadH7SKERProjectZip } from '../utils/exportProjectZip';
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
  transactions: TransactionDoc[];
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
  transactions,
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
  const [legalStatus, setLegalStatus] = useState<string | null>(null);

  const [bioAvailable, setBioAvailable] = useState(false);
  const [bioBusy, setBioBusy] = useState(false);
  const [bioStatus, setBioStatus] = useState<string | null>(null);

  const [soundState, setSoundState] = useState(() => getSoundSettings());

  const [pinDraft, setPinDraft] = useState('');
  const [pinStatus, setPinStatus] = useState<string | null>(null);
  const [savingPin, setSavingPin] = useState(false);

  const [zipBusy, setZipBusy] = useState(false);
  const [zipStatus, setZipStatus] = useState<string | null>(null);

  const [copiedHandle, setCopiedHandle] = useState(false);

  useEffect(() => {
    if (open) {
      isBiometricAvailable().then(setBioAvailable).catch(() => setBioAvailable(false));
      setSoundState(getSoundSettings());
      setSelectedLegalCurrency(legalWallet?.currency ?? 'USD');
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
        setLegalStatus(`Created (${created.currency})`);
      } else if (legalWallet.balanceMinor === 0 && selectedLegalCurrency !== legalWallet.currency) {
        await updateLegalWalletCurrency(uid, selectedLegalCurrency);
        playSuccessSound();
        setLegalStatus(`Currency → ${selectedLegalCurrency}`);
      }
    } catch (err) {
      playErrorSound();
      setLegalStatus(parseReadableError(err, 'Failed.'));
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
        setBioStatus('Disabled');
      } else {
        await registerBiometric(uid, username);
        onBiometricChanged(true);
        playSuccessSound();
        setBioStatus('Active');
      }
    } catch (err) {
      playErrorSound();
      setBioStatus(parseReadableError(err, 'Unavailable'));
    } finally {
      setBioBusy(false);
    }
  };

  const handleSavePin = async (e: FormEvent) => {
    e.preventDefault();
    if (!isValidPin(pinDraft)) {
      playErrorSound();
      setPinStatus('4 digits required');
      return;
    }
    setSavingPin(true);
    setPinStatus(null);
    try {
      const hashed = await hashSecurityPin(pinDraft, uid);
      onPinUpdated(hashed);
      setPinDraft('');
      playSuccessSound();
      setPinStatus('PIN active');
    } catch {
      playErrorSound();
      setPinStatus('Failed');
    } finally {
      setSavingPin(false);
    }
  };

  const handleExportCSV = () => {
    playTap();
    const csv = serializeTransactionsCSV(transactions, uid);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `H7SKER-${username}-ledger.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadZip = async () => {
    setZipBusy(true);
    setZipStatus(null);
    try {
      const res = await downloadH7SKERProjectZip();
      playSuccessSound();
      setZipStatus(`${res.fileCount} files · ${(res.sizeBytes / 1024).toFixed(0)} KB`);
    } catch (err) {
      playErrorSound();
      setZipStatus(parseReadableError(err, 'ZIP failed'));
    } finally {
      setZipBusy(false);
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-xs p-0 sm:p-4"
    >
      <div className="w-full max-w-lg bg-white text-black rounded-t-3xl sm:rounded-3xl p-6 space-y-6 animate-sheet-up max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between sticky top-0 bg-white pb-3 border-b border-neutral-200 z-10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-black text-white flex items-center justify-center">
              <Settings className="w-4 h-4" />
            </div>
            <h2 className="font-display text-lg font-extrabold">{t.settings}</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              playTap();
              onClose();
            }}
            aria-label={t.close}
            className="p-2 -mr-2 rounded-lg text-neutral-500 hover:text-black hover:bg-neutral-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 0. Language Selector */}
        <section className="space-y-3">
          <div className="flex items-center gap-2 font-display font-bold text-sm">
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
                  className={`py-2 px-1.5 rounded-xl text-center transition-colors cursor-pointer ${
                    active ? 'bg-black text-white' : 'bg-neutral-100 text-black hover:bg-neutral-200'
                  }`}
                >
                  <div className="text-xs font-bold leading-tight">{item.nativeLabel}</div>
                  <div className={`font-mono text-[10px] mt-0.5 ${active ? 'text-neutral-300' : 'text-neutral-500'}`}>
                    {item.shortLabel}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 1. Legal Wallet Create / Currency */}
        <section className="space-y-3 pt-4 border-t border-neutral-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-display font-bold text-sm">
              <Landmark className="w-4 h-4" />
              {t.settingsLegalWallet}
            </div>
            <span className="font-mono text-[11px] font-bold uppercase text-neutral-500">
              {legalWallet ? `${legalWallet.currency} · ${t.active}` : t.notCreated}
            </span>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {LEGAL_CURRENCY_LIST.map((meta) => {
              const active = selectedLegalCurrency === meta.code;
              const locked = Boolean(legalWallet && legalWallet.balanceMinor > 0 && legalWallet.currency !== meta.code);
              return (
                <button
                  key={meta.code}
                  type="button"
                  disabled={locked}
                  onClick={() => {
                    playTap();
                    setSelectedLegalCurrency(meta.code);
                  }}
                  className={`py-2 px-1 rounded-xl text-center transition-colors cursor-pointer disabled:opacity-30 ${
                    active ? 'bg-black text-white' : 'bg-neutral-100 text-black hover:bg-neutral-200'
                  }`}
                >
                  <div className="font-mono text-xs font-bold">{meta.code}</div>
                  <div className={`text-[10px] ${active ? 'text-neutral-300' : 'text-neutral-500'}`}>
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
              className="w-full py-3 rounded-xl bg-black hover:bg-neutral-800 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
            >
              {creatingLegal ? t.creating : `${t.createLegalWallet} (${selectedLegalCurrency})`}
            </button>
          ) : legalWallet.balanceMinor === 0 && selectedLegalCurrency !== legalWallet.currency ? (
            <button
              type="button"
              onClick={handleCreateOrSwitchLegal}
              disabled={creatingLegal}
              className="w-full py-2.5 rounded-xl bg-neutral-900 hover:bg-black text-white text-xs font-bold cursor-pointer"
            >
              {creatingLegal ? t.loading : `${t.switchCurrency} ${selectedLegalCurrency}`}
            </button>
          ) : null}

          {legalStatus && (
            <div className="font-mono text-xs font-bold text-emerald-600">{legalStatus}</div>
          )}
        </section>

        {/* 2. Fingerprint / Biometric Lock */}
        <section className="space-y-3 pt-4 border-t border-neutral-200">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-neutral-100 text-black flex items-center justify-center shrink-0">
                <Fingerprint className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-bold">{t.fingerprintLock}</div>
                <div className="font-mono text-[10px] text-neutral-500 uppercase">
                  {biometricEnabled ? t.active : bioAvailable ? t.sensorReady : t.deviceSensor}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleToggleBiometric}
              disabled={bioBusy}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                biometricEnabled ? 'bg-black text-white' : 'bg-neutral-100 text-black hover:bg-neutral-200'
              }`}
            >
              {bioBusy ? '...' : biometricEnabled ? t.on : t.enable}
            </button>
          </div>

          {bioStatus && (
            <div className="font-mono text-xs font-bold text-neutral-600">{bioStatus}</div>
          )}

          {(biometricEnabled || hasPin) && (
            <button
              type="button"
              onClick={() => {
                playTap();
                onClose();
                onLockNow();
              }}
              className="w-full py-2.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-black text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" />
              {t.lockNow}
            </button>
          )}
        </section>

        {/* 3. 4-Digit Security PIN */}
        <section className="space-y-3 pt-4 border-t border-neutral-200">
          <form onSubmit={handleSavePin} className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold">
                <Lock className="w-4 h-4" />
                4-Digit PIN
              </div>
              <span className={`font-mono text-[11px] font-bold ${hasPin ? 'text-emerald-600' : 'text-neutral-400'}`}>
                {hasPin ? 'ON' : 'OFF'}
              </span>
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
                placeholder={hasPin ? 'New PIN' : 'Set PIN'}
                aria-label="Security PIN"
                className="flex-1 px-4 py-2.5 rounded-xl bg-neutral-100 text-black font-mono text-sm font-bold tracking-[0.25em] outline-none border-2 border-transparent focus:border-black"
              />
              <button
                type="submit"
                disabled={savingPin}
                className="px-4 py-2.5 rounded-xl bg-black hover:bg-neutral-800 text-white text-xs font-bold cursor-pointer"
              >
                {hasPin ? 'Update' : 'Save'}
              </button>
            </div>
            {hasPin && (
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    onToggleRequirePinOnOpen();
                  }}
                  className="text-xs font-bold text-black inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  Lock on Open: <span className="font-mono">{requirePinOnOpen ? 'ON' : 'OFF'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    onPinUpdated(null);
                    setPinStatus('Removed');
                  }}
                  className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                >
                  Remove
                </button>
              </div>
            )}
            {pinStatus && <div className="font-mono text-xs font-bold text-neutral-600">{pinStatus}</div>}
          </form>
        </section>

        {/* 4. Sound Pack & Haptics */}
        <section className="space-y-3 pt-4 border-t border-neutral-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold">
              {soundState.enabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-neutral-400" />}
              Sound &amp; Haptics
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  updateSound({ enabled: !soundState.enabled });
                  if (!soundState.enabled) {
                    setTimeout(() => playReceiveChime(), 40);
                  }
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  soundState.enabled ? 'bg-black text-white' : 'bg-neutral-100 text-neutral-500'
                }`}
              >
                {soundState.enabled ? 'On' : 'Off'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5 p-1 bg-neutral-100 rounded-xl">
            {(['studio', 'minimal', 'classic'] as SoundTheme[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  updateSound({ theme: t });
                  setTimeout(() => playReceiveChime(), 20);
                }}
                className={`py-2 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                  soundState.theme === t ? 'bg-black text-white' : 'text-neutral-500 hover:text-black'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                updateSound({ haptics: !soundState.haptics });
                playTap();
              }}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-black cursor-pointer"
            >
              <Vibrate className="w-3.5 h-3.5" />
              Haptics: <span className="font-mono">{soundState.haptics ? 'ON' : 'OFF'}</span>
            </button>
            <button
              type="button"
              onClick={() => playReceiveChime()}
              className="px-3 py-1.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-black text-xs font-bold cursor-pointer"
            >
              Test Sound
            </button>
          </div>
        </section>

        {/* 5. Display Currency & Privacy */}
        <section className="space-y-3 pt-4 border-t border-neutral-200">
            <div className="text-sm font-bold">{t.displayCurrency}</div>
          <div className="grid grid-cols-5 gap-1.5">
            {LEGAL_CURRENCY_LIST.map((meta) => (
              <button
                key={meta.code}
                type="button"
                onClick={() => {
                  playTap();
                  onChangeCurrency(meta.code);
                }}
                className={`py-2 rounded-xl font-mono text-xs font-bold cursor-pointer ${
                  currency === meta.code ? 'bg-black text-white' : 'bg-neutral-100 text-neutral-600 hover:text-black'
                }`}
              >
                {meta.code}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-2 text-sm font-bold">
              <EyeOff className="w-4 h-4" />
              {t.privacyMode}
            </div>
            <button
              type="button"
              onClick={() => {
                playTap();
                onTogglePrivacyDefault();
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                privacyDefault ? 'bg-black text-white' : 'bg-neutral-100 text-neutral-500'
              }`}
            >
              {privacyDefault ? t.on : t.off}
            </button>
          </div>
        </section>

        {/* 6. Export CSV + Download APK-Ready ZIP */}
        <section className="space-y-2.5 pt-4 border-t border-neutral-200">
          <button
            type="button"
            onClick={handleDownloadZip}
            disabled={zipBusy}
            className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-xl bg-black hover:bg-neutral-800 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
          >
            <Package className="w-4 h-4" />
            {zipBusy ? t.packingZip : t.downloadZip}
          </button>
          {zipStatus && (
            <div className="text-center font-mono text-[11px] font-bold text-emerald-600">
              {zipStatus}
            </div>
          )}

          <button
            type="button"
            onClick={handleExportCSV}
            disabled={transactions.length === 0}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-neutral-100 hover:bg-neutral-200 disabled:opacity-40 text-black text-xs font-bold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            {t.exportCsv}
          </button>
        </section>

        {/* 7. Account */}
        <section className="pt-4 border-t border-neutral-200 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <button
              type="button"
              onClick={handleCopyHandle}
              className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-black cursor-pointer"
            >
              @{username}
              {copiedHandle ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-neutral-400" />}
            </button>
            <div className="text-[11px] text-neutral-500 truncate">{email}</div>
          </div>

          <button
            type="button"
            onClick={() => {
              playTap();
              onSignOut();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-neutral-100 hover:bg-rose-50 text-rose-600 text-xs font-bold cursor-pointer shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            {t.signOut}
          </button>
        </section>
      </div>
    </div>
  );
}
