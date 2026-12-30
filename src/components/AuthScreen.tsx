import { useState, type FormEvent } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  CreditCard,
  Eye,
  EyeOff,
  Fingerprint,
  Gift,
  Lock,
  Mail,
  MailCheck,
  QrCode,
  Send,
  Ticket,
  User,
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
  onEmailLogin: (email: string, password: string) => Promise<void>;
  onEmailSignup: (params: {
    displayName: string;
    username: string;
    email: string;
    password: string;
  }) => Promise<void>;
  onForgotPassword: (email: string) => Promise<string>;
  signingIn: boolean;
  error: string | null;
}

type AuthTab = 'login' | 'signup';
type PreviewTab = 'wallet' | 'card' | 'redeem';

export function AuthScreen({
  language,
  onChangeLanguage,
  t,
  onGoogleSignIn,
  onEmailLogin,
  onEmailSignup,
  onForgotPassword,
  signingIn,
  error,
}: AuthScreenProps) {
  const [authTab, setAuthTab] = useState<AuthTab>('login');
  const [previewTab, setPreviewTab] = useState<PreviewTab>('wallet');

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [resetNotice, setResetNotice] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setResetNotice(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      playErrorSound();
      setLocalError('Enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      playErrorSound();
      setLocalError('Password must be at least 6 characters.');
      return;
    }

    if (authTab === 'login') {
      await onEmailLogin(trimmedEmail, password);
      return;
    }

    const cleanUsername = normalizeUsername(username);
    const usernameErr = validateUsername(cleanUsername);
    if (usernameErr) {
      playErrorSound();
      setLocalError(usernameErr);
      return;
    }
    if (!displayName.trim()) {
      playErrorSound();
      setLocalError(t.displayNameRequired);
      return;
    }

    await onEmailSignup({
      displayName: displayName.trim(),
      username: cleanUsername,
      email: trimmedEmail,
      password,
    });
  };

  const handleReset = async () => {
    setLocalError(null);
    setResetNotice(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      playErrorSound();
      setLocalError('Enter your email first to receive a password reset link.');
      return;
    }
    try {
      const msg = await onForgotPassword(trimmedEmail);
      playSuccessSound();
      setResetNotice(msg);
    } catch (err) {
      playErrorSound();
      setLocalError(err instanceof Error ? err.message : 'Could not send reset email.');
    }
  };

  const combinedError = localError || error;

  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      {/* Top Bar with OLED Safe Area */}
      <header className="sticky top-0 z-30 bg-black/90 backdrop-blur-md border-b border-white/10 safe-top-pad">
        <div className="w-full max-w-[1280px] mx-auto px-5 sm:px-6 h-16 flex items-center justify-between gap-4">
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
          </div>
        </div>
      </header>

      {/* Split Auth + Preview Hero */}
      <main className="flex-1 w-full max-w-[1280px] mx-auto px-5 sm:px-6 py-8 lg:py-14 flex flex-col justify-center safe-bottom-pad">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          {/* Left Column: Auth Form Card */}
          <div className="lg:col-span-6 space-y-6 animate-fade-up">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-mono font-semibold uppercase tracking-widest text-neutral-400">
                <span>{t.heroTagline1}</span>
                <span aria-hidden="true">·</span>
                <span>1 HHX = $0.78</span>
                <span aria-hidden="true">·</span>
                <span>{t.heroTagline2}</span>
              </div>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[56px] font-extrabold leading-[1.02] tracking-tight text-white">
                {t.heroTitleLine1} {t.heroTitleLine2}
              </h1>
            </div>

            {/* White Auth Card */}
            <div className="bg-white text-black rounded-3xl p-5 sm:p-7 space-y-5 shadow-2xl shadow-white/[0.04] max-w-md w-full">
              <div className="grid grid-cols-2 gap-1 p-1 bg-neutral-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setAuthTab('login');
                    setLocalError(null);
                    setResetNotice(null);
                  }}
                  className={`py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    authTab === 'login' ? 'bg-black text-white shadow-sm' : 'text-neutral-500 hover:text-black'
                  }`}
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setAuthTab('signup');
                    setLocalError(null);
                    setResetNotice(null);
                  }}
                  className={`py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    authTab === 'signup' ? 'bg-black text-white shadow-sm' : 'text-neutral-500 hover:text-black'
                  }`}
                >
                  Sign Up
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3.5">
                {authTab === 'signup' && (
                  <>
                    <div className="relative">
                      <User className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={displayName}
                        onChange={(e) => {
                          setDisplayName(e.target.value);
                          setLocalError(null);
                        }}
                        maxLength={60}
                        placeholder="Full name"
                        autoComplete="name"
                        className="w-full pl-10 pr-4 py-3 rounded-xl bg-neutral-100 text-black placeholder:text-neutral-400 border-2 border-transparent focus:border-black focus:bg-white outline-none text-sm font-medium transition-colors"
                      />
                    </div>
                    <div className="relative">
                      <span className="font-mono font-bold text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2">
                        @
                      </span>
                      <input
                        type="text"
                        value={username}
                        onChange={(e) => {
                          setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 20));
                          setLocalError(null);
                        }}
                        maxLength={20}
                        placeholder="username"
                        autoComplete="username"
                        className="w-full pl-9 pr-4 py-3 rounded-xl bg-neutral-100 text-black placeholder:text-neutral-400 border-2 border-transparent focus:border-black focus:bg-white outline-none font-mono text-sm font-semibold transition-colors"
                      />
                    </div>
                  </>
                )}

                <div className="relative">
                  <Mail className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setLocalError(null);
                    }}
                    placeholder="Email address"
                    autoComplete="email"
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-neutral-100 text-black placeholder:text-neutral-400 border-2 border-transparent focus:border-black focus:bg-white outline-none text-sm font-medium transition-colors"
                  />
                </div>

                <div className="relative">
                  <Lock className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setLocalError(null);
                    }}
                    placeholder={authTab === 'signup' ? 'Create password (6+ chars)' : 'Password'}
                    autoComplete={authTab === 'signup' ? 'new-password' : 'current-password'}
                    className="w-full pl-10 pr-11 py-3 rounded-xl bg-neutral-100 text-black placeholder:text-neutral-400 border-2 border-transparent focus:border-black focus:bg-white outline-none text-sm font-medium transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="p-1.5 text-neutral-400 hover:text-black absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {authTab === 'login' && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleReset}
                      className="text-xs font-semibold text-neutral-500 hover:text-black cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                )}

                {combinedError && (
                  <p role="alert" className="text-xs font-semibold text-rose-600 leading-relaxed">
                    {combinedError}
                  </p>
                )}

                {resetNotice && (
                  <p role="status" className="text-xs font-semibold text-emerald-700 leading-relaxed">
                    {resetNotice}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={signingIn}
                  className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl bg-black hover:bg-neutral-800 disabled:opacity-50 text-white font-bold text-sm transition-all active:scale-[0.98] cursor-pointer"
                >
                  {signingIn
                    ? authTab === 'signup'
                      ? 'Creating account...'
                      : 'Signing in...'
                    : authTab === 'signup'
                      ? 'Create H7SKER Account'
                      : 'Login to Wallet'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div className="flex items-center gap-3 text-[11px] font-mono text-neutral-400">
                <div className="flex-1 h-px bg-neutral-200" />
                <span>OR</span>
                <div className="flex-1 h-px bg-neutral-200" />
              </div>

              <button
                type="button"
                onClick={() => {
                  playTap();
                  onGoogleSignIn();
                }}
                disabled={signingIn}
                className="w-full inline-flex items-center justify-center gap-3 px-5 py-3 rounded-xl bg-neutral-100 hover:bg-neutral-200 disabled:opacity-50 text-black font-bold text-sm transition-all active:scale-[0.98] cursor-pointer"
              >
                <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#000000" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#404040" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#737373" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="#262626" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                {t.continueWithGoogle}
              </button>
            </div>
          </div>

          {/* Right Column: Pure White Interactive Preview Card */}
          <div className="lg:col-span-6 animate-fade-up" id="coin">
            <div className="bg-neutral-950 border border-white/10 text-white rounded-3xl p-5 sm:p-7 space-y-5 shadow-2xl">
              <div className="flex items-center justify-between gap-3">
                <div className="grid grid-cols-3 gap-1 p-1 bg-white/5 rounded-xl w-full sm:w-auto">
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
                      className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                        previewTab === id
                          ? 'bg-white text-black'
                          : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="sm:hidden">{shortLabel}</span>
                      <span className="hidden sm:inline">{fullLabel}</span>
                    </button>
                  ))}
                </div>
                <div className="hidden sm:flex items-center gap-1 p-1 bg-white/5 rounded-xl text-[11px] font-bold">
                  <span className="px-2.5 py-1 rounded-lg bg-white text-black">Coin</span>
                  <span className="px-2.5 py-1 text-neutral-400 inline-flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    Legal
                  </span>
                </div>
              </div>

              {previewTab === 'wallet' && (
                <div className="space-y-5 pt-1 animate-fade-in">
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
                    <HHXCoinBadge size={48} variant="light" />
                  </div>

                  <div className="grid grid-cols-4 gap-2.5">
                    {[
                      { label: 'Send', Icon: Send, bg: 'bg-white text-black' },
                      { label: 'Receive', Icon: ArrowDownLeft, bg: 'bg-white/10 text-white' },
                      { label: 'Redeem', Icon: Ticket, bg: 'bg-white/10 text-white' },
                      { label: 'QR', Icon: QrCode, bg: 'bg-white/10 text-white' },
                    ].map(({ label, Icon, bg }) => (
                      <div key={label} className="flex flex-col items-center gap-1.5">
                        <div className={`w-11 h-11 rounded-2xl flex items-center justify-center ${bg}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <span className="text-[11px] font-bold text-neutral-400">{label}</span>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-3 gap-2.5 pt-4 border-t border-white/10 text-center">
                    <div className="bg-white/5 rounded-xl py-3 px-2">
                      <div className="font-mono text-sm font-bold">0%</div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500">Fee</div>
                    </div>
                    <div className="bg-white/5 rounded-xl py-3 px-2">
                      <div className="font-mono text-sm font-bold">$0.78</div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500">Rate</div>
                    </div>
                    <div className="bg-white/5 rounded-xl py-3 px-2">
                      <div className="font-mono text-sm font-bold">Touch</div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500">Lock</div>
                    </div>
                  </div>
                </div>
              )}

              {previewTab === 'card' && (
                <div className="space-y-4 pt-1 flex flex-col items-center animate-fade-in">
                  <MonoVirtualCard
                    cardNumber="4756842019385541"
                    holderName="H7SKER MEMBER"
                    holderUsername="handle"
                    expiry="12/30"
                    cvv="742"
                    preview
                    variant="obsidian"
                  />
                  <div className="w-full flex items-center justify-between text-xs font-mono text-neutral-400 bg-white/5 rounded-xl px-4 py-3">
                    <span>FREEZE · CVV · PAY</span>
                    <span className="font-bold text-white">BIN 4756</span>
                  </div>
                </div>
              )}

              {previewTab === 'redeem' && (
                <div className="space-y-4 pt-1 animate-fade-in">
                  <div className="bg-white text-black rounded-2xl p-5 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-[10px] font-mono uppercase tracking-widest text-neutral-500">
                        Voucher
                      </div>
                      <div className="font-display font-bold text-lg mt-0.5">{t.previewRedeemTitle}</div>
                    </div>
                    <div className="w-11 h-11 rounded-xl bg-black text-white flex items-center justify-center shrink-0">
                      <Gift className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="bg-white/5 rounded-xl py-4 px-4 font-mono text-base font-bold text-center tracking-[0.14em] text-neutral-400">
                    H7SK-XXXX-XXXX-XXXX
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Crisp Monochrome Feature Index */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-14 pt-8 border-t border-white/10">
          <div id="legal" className="space-y-2 scroll-mt-20">
            <ArrowLeftRight className="w-5 h-5 text-white" />
            <h2 className="font-display text-lg font-bold text-white">{t.featureDualTitle}</h2>
            <p className="font-mono text-xs text-neutral-400 leading-relaxed">
              USD · PKR · INR · EUR · GBP · AED · SAR · CAD · AUD · JPY
            </p>
          </div>
          <div id="card" className="space-y-2 scroll-mt-20">
            <CreditCard className="w-5 h-5 text-white" />
            <h2 className="font-display text-lg font-bold text-white">{t.featureMonoTitle}</h2>
            <p className="font-mono text-xs text-neutral-400">
              Obsidian · Pearl · Direct Pay · Rotate CVV
            </p>
          </div>
          <div id="security" className="space-y-2 scroll-mt-20">
            <Fingerprint className="w-5 h-5 text-white" />
            <h2 className="font-display text-lg font-bold text-white">{t.featureSecurityTitle}</h2>
            <p className="font-mono text-xs text-neutral-400">
              Native Biometrics · 4-Digit PIN · Sound Kit
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}

interface EmailVerificationScreenProps {
  email: string;
  language: AppLanguage;
  onChangeLanguage: (next: AppLanguage) => void;
  busy: boolean;
  message: string | null;
  error: string | null;
  onCheckVerified: () => Promise<void>;
  onResendEmail: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function EmailVerificationScreen({
  email,
  language,
  onChangeLanguage,
  busy,
  message,
  error,
  onCheckVerified,
  onResendEmail,
  onSignOut,
}: EmailVerificationScreenProps) {
  return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center p-6 safe-top-pad safe-bottom-pad">
      <div className="w-full max-w-md bg-white text-black rounded-3xl p-7 sm:p-9 space-y-6 animate-sheet-up">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <H7BrandMark size={30} inverted />
            <span className="font-display font-extrabold text-lg tracking-tight">H7SKER</span>
          </div>
          <LanguageSwitcher language={language} onChange={onChangeLanguage} variant="light" compact />
        </div>

        <div className="flex flex-col items-center text-center space-y-3 py-2">
          <div className="w-16 h-16 rounded-2xl bg-black text-white flex items-center justify-center animate-pop-in">
            <MailCheck className="w-8 h-8" />
          </div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight">Verify your email</h1>
          <p className="text-xs text-neutral-600 leading-relaxed">
            We sent a verification link to <strong className="text-black font-mono">{email}</strong>. Open the link, then tap Continue below.
          </p>
        </div>

        {message && (
          <p role="status" className="text-xs font-semibold text-emerald-700 bg-emerald-50 rounded-xl p-3 text-center">
            {message}
          </p>
        )}

        {error && (
          <p role="alert" className="text-xs font-semibold text-rose-600 bg-rose-50 rounded-xl p-3 text-center">
            {error}
          </p>
        )}

        <div className="space-y-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              playTap();
              onCheckVerified();
            }}
            className="w-full py-3.5 rounded-xl bg-black hover:bg-neutral-800 disabled:opacity-50 text-white font-bold text-sm cursor-pointer active:scale-[0.98]"
          >
            {busy ? 'Checking...' : "I've Verified — Continue"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              playTap();
              onResendEmail();
            }}
            className="w-full py-3 rounded-xl bg-neutral-100 hover:bg-neutral-200 disabled:opacity-50 text-black font-bold text-xs cursor-pointer"
          >
            Resend verification email
          </button>
          <button
            type="button"
            onClick={() => {
              playTap();
              onSignOut();
            }}
            className="w-full py-2 text-xs font-bold text-neutral-500 hover:text-black cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </div>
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
    <div className="min-h-screen bg-black text-white flex items-center justify-center p-6 safe-top-pad safe-bottom-pad">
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
