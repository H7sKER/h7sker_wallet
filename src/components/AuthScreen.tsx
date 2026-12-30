import { useState, type FormEvent } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  CreditCard,
  Fingerprint,
  Gift,
  Lock,
  QrCode,
  Send,
  Ticket,
  Wallet,
} from 'lucide-react';
import { H7BrandMark, HHXCoinBadge, HHXSymbol } from './HHXLogo';
import { LanguageSwitcher } from './LanguageSwitcher';
import { MonoVirtualCard } from './MonoVirtualCard';
import { getTranslations, type AppLanguage, type TranslationStrings } from '../utils/i18n';
import { normalizeUsername, validateUsername } from '../utils/walletLogic';
import { playErrorSound, playSuccessSound, playTap } from '../utils/sound';

interface AuthScreenProps {
  language: AppLanguage;
  onChangeLanguage: (next: AppLanguage) => void;
  t: TranslationStrings;
  onGoogleSignIn: () => Promise<void>;
  signingIn: boolean;
  error: string | null;
}

type PreviewTab = 'wallet' | 'card' | 'redeem';

export function AuthScreen({
  language,
  onChangeLanguage,
  t,
  onGoogleSignIn,
  signingIn,
  error,
}: AuthScreenProps) {
  const [previewTab, setPreviewTab] = useState<PreviewTab>('wallet');

  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      {/* Top Bar */}
      <header className="w-full max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-4 border-b border-white/10">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <H7BrandMark size={30} />
          <span className="font-display font-extrabold text-lg tracking-tight text-white">
            H7SKER
          </span>
        </div>

        <nav className="hidden md:flex items-center gap-7 text-xs font-semibold tracking-wider uppercase text-neutral-400">
          <a href="#coin" className="hover:text-white transition-colors whitespace-nowrap">
            {t.heroNavCoin}
          </a>
          <a href="#legal" className="hover:text-white transition-colors whitespace-nowrap">
            {t.heroNavLegal}
          </a>
          <a href="#card" className="hover:text-white transition-colors whitespace-nowrap">
            {t.heroNavCard}
          </a>
          <a href="#security" className="hover:text-white transition-colors whitespace-nowrap">
            {t.heroNavSecurity}
          </a>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <LanguageSwitcher language={language} onChange={onChangeLanguage} compact />
          <button
            type="button"
            onClick={() => {
              playTap();
              onGoogleSignIn();
            }}
            disabled={signingIn}
            className="px-4 sm:px-5 h-10 rounded-xl bg-white hover:bg-neutral-200 disabled:opacity-50 text-black text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {signingIn ? t.connecting : t.signIn}
          </button>
        </div>
      </header>

      {/* Split Hero */}
      <main className="flex-1 w-full max-w-[1280px] mx-auto px-6 py-10 lg:py-16 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          {/* Left Column */}
          <div className="lg:col-span-6 space-y-7">
            <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-mono font-semibold uppercase tracking-widest text-neutral-400">
              <span>{t.heroTagline1}</span>
              <span aria-hidden="true">·</span>
              <span>1 HHX = $0.78</span>
              <span aria-hidden="true">·</span>
              <span>{t.heroTagline2}</span>
            </div>

            <h1 className="font-display text-5xl sm:text-6xl lg:text-[64px] font-extrabold leading-[1.02] tracking-tight text-white">
              {t.heroTitleLine1}
              <br />
              {t.heroTitleLine2}
            </h1>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  playTap();
                  onGoogleSignIn();
                }}
                disabled={signingIn}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-7 py-4 rounded-2xl bg-white hover:bg-neutral-200 disabled:opacity-50 text-black font-bold text-sm transition-colors cursor-pointer"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#000000" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#404040" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#737373" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="#262626" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                {signingIn ? t.signingIn : t.continueWithGoogle}
                <ArrowRight className="w-4 h-4" />
              </button>

              {error && (
                <p role="alert" className="w-full text-sm text-rose-400 font-medium">
                  {error}
                </p>
              )}
            </div>

            {/* Minimal Metric Strip */}
            <div className="grid grid-cols-3 gap-3 max-w-md pt-4 border-t border-white/10">
              <div>
                <div className="font-mono text-lg font-bold text-white">0.00</div>
                <div className="text-[11px] text-neutral-500 uppercase tracking-wider">{t.metricStart}</div>
              </div>
              <div>
                <div className="font-mono text-lg font-bold text-white">10 FX</div>
                <div className="text-[11px] text-neutral-500 uppercase tracking-wider">{t.metricLegal}</div>
              </div>
              <div>
                <div className="font-mono text-lg font-bold text-white">SHA-256</div>
                <div className="text-[11px] text-neutral-500 uppercase tracking-wider">{t.metricMono}</div>
              </div>
            </div>
          </div>

          {/* Right Column: Pure White Interactive Preview Card */}
          <div className="lg:col-span-6" id="coin">
            <div className="bg-white text-black rounded-3xl p-5 sm:p-7 space-y-5 shadow-2xl shadow-white/[0.04]">
              <div className="flex items-center justify-between gap-3">
                <div className="grid grid-cols-3 gap-1 p-1 bg-neutral-100 rounded-xl w-full sm:w-auto">
                  {([
                    ['wallet', t.previewWallet, t.previewWallet, Wallet],
                    ['card', t.navCard, t.previewCard, CreditCard],
                    ['redeem', t.previewRedeem, t.previewRedeem, Ticket],
                  ] as [PreviewTab, string, string, typeof Wallet][]).map(([id, shortLabel, fullLabel, Icon]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        playTap();
                        setPreviewTab(id);
                      }}
                      className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                        previewTab === id
                          ? 'bg-black text-white'
                          : 'text-neutral-500 hover:text-black'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="sm:hidden">{shortLabel}</span>
                      <span className="hidden sm:inline">{fullLabel}</span>
                    </button>
                  ))}
                </div>
                <div className="hidden sm:flex items-center gap-1 p-1 bg-neutral-100 rounded-xl text-[11px] font-bold">
                  <span className="px-2.5 py-1 rounded-lg bg-black text-white">Coin</span>
                  <span className="px-2.5 py-1 text-neutral-400 inline-flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    Legal
                  </span>
                </div>
              </div>

              {previewTab === 'wallet' && (
                <div className="space-y-5 pt-1">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                        HHX Coin
                      </div>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="inline-flex items-center gap-1.5 font-display text-4xl font-extrabold tabular-nums">
                          <HHXSymbol size={28} />
                          0.00
                        </span>
                        <span className="font-mono text-sm font-bold text-neutral-500">HHX</span>
                      </div>
                      <div className="font-mono text-xs text-neutral-500 mt-0.5 tabular-nums">
                        $0.00 USD · ₨0.00 PKR
                      </div>
                    </div>
                    <HHXCoinBadge size={48} variant="dark" />
                  </div>

                  <div className="grid grid-cols-4 gap-2.5">
                    {[
                      { label: 'Send', Icon: Send, bg: 'bg-black text-white' },
                      { label: 'Receive', Icon: ArrowDownLeft, bg: 'bg-neutral-900 text-white' },
                      { label: 'Redeem', Icon: Ticket, bg: 'bg-neutral-100 text-black' },
                      { label: 'QR', Icon: QrCode, bg: 'bg-neutral-100 text-black' },
                    ].map(({ label, Icon, bg }) => (
                      <div key={label} className="flex flex-col items-center gap-1.5">
                        <div className={`w-11 h-11 rounded-2xl flex items-center justify-center ${bg}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <span className="text-[11px] font-bold text-neutral-700">{label}</span>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-3 gap-2.5 pt-4 border-t border-neutral-200 text-center">
                    <div className="bg-neutral-100 rounded-xl py-3 px-2">
                      <div className="font-mono text-sm font-bold">0%</div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500">Fee</div>
                    </div>
                    <div className="bg-neutral-100 rounded-xl py-3 px-2">
                      <div className="font-mono text-sm font-bold">$0.78</div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500">Rate</div>
                    </div>
                    <div className="bg-neutral-100 rounded-xl py-3 px-2">
                      <div className="font-mono text-sm font-bold">Touch</div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500">Lock</div>
                    </div>
                  </div>
                </div>
              )}

              {previewTab === 'card' && (
                <div className="space-y-4 pt-1 flex flex-col items-center">
                  <MonoVirtualCard
                    cardNumber="4756842019385541"
                    holderName="H7SKER MEMBER"
                    holderUsername="handle"
                    expiry="12/30"
                    cvv="742"
                    preview
                    variant="obsidian"
                  />
                  <div className="w-full flex items-center justify-between text-xs font-mono text-neutral-500 bg-neutral-100 rounded-xl px-4 py-3">
                    <span>FREEZE · CVV · LIMIT</span>
                    <span className="font-bold text-black">BIN 4756</span>
                  </div>
                </div>
              )}

              {previewTab === 'redeem' && (
                <div className="space-y-4 pt-1">
                  <div className="bg-black text-white rounded-2xl p-5 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-[10px] font-mono uppercase tracking-widest text-neutral-400">
                        Voucher
                      </div>
                      <div className="font-display font-bold text-lg mt-0.5">{t.previewRedeemTitle}</div>
                    </div>
                    <div className="w-11 h-11 rounded-xl bg-white text-black flex items-center justify-center shrink-0">
                      <Gift className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="bg-neutral-100 rounded-xl py-4 px-4 font-mono text-base font-bold text-center tracking-[0.14em] text-neutral-500">
                    H7SK-XXXX-XXXX-XXXX
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Crisp Monochrome Feature Index */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-16 pt-10 border-t border-white/10">
          <div id="legal" className="space-y-2 scroll-mt-20">
            <ArrowLeftRight className="w-5 h-5 text-white" />
            <h2 className="font-display text-lg font-bold text-white">{t.featureDualTitle}</h2>
            <p className="font-mono text-xs text-neutral-400 leading-relaxed">
              USD · PKR · INR · EUR · GBP
              <br />
              AED · SAR · CAD · AUD · JPY
            </p>
          </div>
          <div id="card" className="space-y-2 scroll-mt-20">
            <CreditCard className="w-5 h-5 text-white" />
            <h2 className="font-display text-lg font-bold text-white">{t.featureMonoTitle}</h2>
            <p className="font-mono text-xs text-neutral-400">
              Obsidian · Pearl · Freeze · Rotate CVV
            </p>
          </div>
          <div id="security" className="space-y-2 scroll-mt-20">
            <Fingerprint className="w-5 h-5 text-white" />
            <h2 className="font-display text-lg font-bold text-white">{t.featureSecurityTitle}</h2>
            <p className="font-mono text-xs text-neutral-400">
              WebAuthn · 4-Digit PIN · Sound Kit
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}

interface OnboardingScreenProps {
  email: string;
  initialDisplayName: string;
  language: AppLanguage;
  onChangeLanguage: (next: AppLanguage) => void;
  t?: TranslationStrings;
  onCreateWallet: (displayName: string, username: string) => Promise<void>;
  onSignOut: () => Promise<void>;
  submitting: boolean;
  error: string | null;
}

export function OnboardingScreen({
  email,
  initialDisplayName,
  language,
  onChangeLanguage,
  t = getTranslations(language),
  onCreateWallet,
  onSignOut,
  submitting,
  error,
}: OnboardingScreenProps) {
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [username, setUsername] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeUsername(username);
    const err = validateUsername(cleaned);
    if (err) {
      playErrorSound();
      setLocalError(err);
      return;
    }
    if (!displayName.trim()) {
      playErrorSound();
      setLocalError(t.displayNameRequired);
      return;
    }
    setLocalError(null);
    playSuccessSound();
    await onCreateWallet(displayName.trim(), cleaned);
  };

  return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white text-black rounded-3xl p-7 sm:p-9 space-y-6 animate-sheet-up">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <H7BrandMark size={32} inverted />
            <span className="font-display font-extrabold text-lg tracking-tight">H7SKER</span>
          </div>
          <div className="flex items-center gap-2">
            <LanguageSwitcher language={language} onChange={onChangeLanguage} variant="light" compact />
            <button
              type="button"
              onClick={() => {
                playTap();
                onSignOut();
              }}
              className="text-xs font-bold text-neutral-500 hover:text-black cursor-pointer whitespace-nowrap"
            >
              {t.signOut}
            </button>
          </div>
        </div>

        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
            {t.claimHandle}
          </h1>
          <p className="text-xs font-mono text-neutral-500 mt-1 truncate">{email}</p>
        </div>

        <div className="flex items-center justify-between bg-neutral-100 rounded-2xl px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <HHXCoinBadge size={34} variant="dark" />
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                {t.openingBalance}
              </div>
              <div className="font-mono font-bold text-sm tabular-nums">Ħ 0.00 HHX</div>
            </div>
          </div>
          <span className="font-mono text-[11px] font-bold text-neutral-600">+ MONO CARD</span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="onboard-name" className="block text-xs font-bold text-neutral-600 mb-1.5">
              {t.displayName}
            </label>
            <input
              id="onboard-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={60}
              required
              placeholder={t.displayNamePlaceholder}
              className="w-full px-4 py-3 rounded-xl bg-neutral-100 text-black placeholder:text-neutral-400 border-2 border-transparent focus:border-black focus:bg-white outline-none text-sm font-medium transition-colors"
            />
          </div>

          <div>
            <label htmlFor="onboard-username" className="block text-xs font-bold text-neutral-600 mb-1.5">
              {t.usernameLabel}
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 font-mono font-bold text-neutral-500">
                @
              </span>
              <input
                id="onboard-username"
                type="text"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 20));
                  setLocalError(null);
                }}
                maxLength={20}
                required
                placeholder={t.usernamePlaceholder}
                className="w-full pl-9 pr-4 py-3 rounded-xl bg-neutral-100 text-black placeholder:text-neutral-400 border-2 border-transparent focus:border-black focus:bg-white outline-none font-mono text-sm font-semibold transition-colors"
              />
            </div>
          </div>

          {(localError || error) && (
            <p role="alert" className="text-xs font-semibold text-rose-600">
              {localError || error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl bg-black hover:bg-neutral-800 disabled:opacity-50 text-white font-bold text-sm transition-colors cursor-pointer"
          >
            {submitting ? t.creating : t.activateWallet}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
