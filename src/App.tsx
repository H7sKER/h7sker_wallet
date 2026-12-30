import { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  where,
  type Timestamp,
} from 'firebase/firestore';
import {
  ArrowDownLeft,
  Bell,
  CreditCard,
  History,
  LayoutDashboard,
  Lock,
  LogOut,
  Send,
  Settings,
  Shield,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  parseReadableError,
} from './lib/firebase';
import {
  checkIsAdmin,
  createWalletAccount,
  fetchUserTransactions,
  markAllNotificationsRead,
  markNotificationRead,
} from './services/walletService';
import type {
  ActiveWalletMode,
  AppView,
  LegalWalletDoc,
  NotificationDoc,
  PrivateMonoCardDoc,
  PublicProfileDoc,
  TransactionDoc,
  UserDoc,
  WalletDoc,
} from './types/wallet';
import {
  applyLanguageToDocument,
  getTranslations,
  LANGUAGE_STORAGE_KEY,
  loadSavedLanguage,
  type AppLanguage,
} from './utils/i18n';
import { LEGAL_CURRENCIES, type DisplayCurrency } from './utils/walletLogic';
import { getBiometricState } from './utils/biometrics';
import { playReceiveChime, playTap } from './utils/sound';
import { AdminView } from './components/AdminView';
import { AuthScreen, EmailVerificationScreen, OnboardingScreen } from './components/AuthScreen';
import { BiometricLockScreen } from './components/BiometricLockScreen';
import { CardView } from './components/CardView';
import { ConvertModal } from './components/ConvertModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { H7BrandMark } from './components/HHXLogo';
import { HistoryView } from './components/HistoryView';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import { OverviewView } from './components/OverviewView';
import { QRReceiveModal } from './components/QRReceiveModal';
import { NotificationDrawer, ReceiveBanner } from './components/ReceiveBanner';
import { ReceiveView } from './components/ReceiveView';
import { RedeemModal } from './components/RedeemModal';
import { SendView } from './components/SendView';
import { SettingsModal } from './components/SettingsModal';

function H7SKERApp() {
  const [authReady, setAuthReady] = useState(false);
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyMessage, setVerifyMessage] = useState<string | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const [profileLoading, setProfileLoading] = useState(false);
  const [userDoc, setUserDoc] = useState<UserDoc | null>(null);
  const [wallet, setWallet] = useState<WalletDoc | null>(null);
  const [legalWallet, setLegalWallet] = useState<LegalWalletDoc | null>(null);
  const [activeWalletMode, setActiveWalletMode] = useState<ActiveWalletMode>('coin');
  const [privateCard, setPrivateCard] = useState<PrivateMonoCardDoc | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [onboarding, setOnboarding] = useState(false);
  const [onboardingBusy, setOnboardingBusy] = useState(false);
  const [onboardingError, setOnboardingError] = useState<string | null>(null);
  const [accountLoadError, setAccountLoadError] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [language, setLanguage] = useState<AppLanguage>(() => loadSavedLanguage());
  const t = getTranslations(language);

  useEffect(() => {
    applyLanguageToDocument(language);
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // Ignore storage errors
    }
  }, [language]);

  const [view, setView] = useState<AppView>('overview');
  const [transactions, setTransactions] = useState<TransactionDoc[]>([]);
  const [txLoading, setTxLoading] = useState(false);

  const [notifications, setNotifications] = useState<NotificationDoc[]>([]);
  const [activeBanner, setActiveBanner] = useState<NotificationDoc | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [redeemModalOpen, setRedeemModalOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [convertModalOpen, setConvertModalOpen] = useState(false);
  const [quickSendTarget, setQuickSendTarget] = useState<PublicProfileDoc | null>(null);

  const [currency, setCurrency] = useState<DisplayCurrency>(() => {
    try {
      const saved = localStorage.getItem('h7sker_currency') as DisplayCurrency | null;
      if (saved && saved in LEGAL_CURRENCIES) return saved;
    } catch {
      // Ignore
    }
    return 'USD';
  });

  const [privacyDefault, setPrivacyDefault] = useState<boolean>(() => {
    try {
      return localStorage.getItem('h7sker_privacy') === 'true';
    } catch {
      return false;
    }
  });

  const [pinHash, setPinHash] = useState<string | null>(null);
  const [requirePinOnOpen, setRequirePinOnOpen] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [appLocked, setAppLocked] = useState(false);
  const lockCheckedRef = useRef(false);

  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const initialNotifLoadRef = useRef(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFbUser(user);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const loadUserTransactions = useCallback(async (uid: string) => {
    setTxLoading(true);
    try {
      const list = await fetchUserTransactions(uid);
      setTransactions(list);
    } catch {
      // Errors logged via handleFirestoreError
    } finally {
      setTxLoading(false);
    }
  }, []);

  const loadUserAccount = useCallback(
    async (user: User) => {
      setProfileLoading(true);
      setAuthError(null);
      setAccountLoadError(null);
      setSyncError(null);
      try {
        const [uSnap, adminFlag] = await Promise.all([
          getDoc(doc(db, 'users', user.uid)),
          checkIsAdmin(user.uid, user.email, user.emailVerified),
        ]);
        setIsAdmin(adminFlag);

        if (!uSnap.exists()) {
          // If this user signed up with Email/Password and just verified, auto-claim their handle
          const isPasswordUser = user.providerData.some((p) => p.providerId === 'password');
          if (user.emailVerified && isPasswordUser && user.email) {
            try {
              const rawPending = localStorage.getItem(`h7sker_pending_signup_${user.uid}`);
              if (rawPending) {
                const pending = JSON.parse(rawPending) as { displayName?: string; username?: string };
                if (pending.displayName && pending.username) {
                  const created = await createWalletAccount({
                    uid: user.uid,
                    email: user.email,
                    displayName: pending.displayName,
                    rawUsername: pending.username,
                  });
                  localStorage.removeItem(`h7sker_pending_signup_${user.uid}`);
                  setUserDoc(created.user);
                  setWallet(created.wallet);
                  setPrivateCard(created.privateCard);
                  setOnboarding(false);
                  await loadUserTransactions(user.uid);
                  return;
                }
              }
            } catch (autoErr) {
              setOnboardingError(parseReadableError(autoErr, 'Please confirm your @username to finish setup.'));
            }
          }
          setUserDoc(null);
          setWallet(null);
          setLegalWallet(null);
          setPrivateCard(null);
          setOnboarding(true);
          return;
        }

        const uData = uSnap.data() as UserDoc;
        setUserDoc(uData);
        setOnboarding(false);
        await loadUserTransactions(user.uid);
      } catch (err) {
        const msg = parseReadableError(err, 'Unable to load wallet.');
        setAccountLoadError(msg);
        setAuthError(msg);
      } finally {
        setProfileLoading(false);
      }
    },
    [loadUserTransactions]
  );

  useEffect(() => {
    if (!authReady) return;
    if (!fbUser) {
      setUserDoc(null);
      setWallet(null);
      setLegalWallet(null);
      setActiveWalletMode('coin');
      setPrivateCard(null);
      setIsAdmin(false);
      setOnboarding(false);
      setAccountLoadError(null);
      setSyncError(null);
      setVerifyMessage(null);
      setVerifyError(null);
      setTransactions([]);
      setNotifications([]);
      setActiveBanner(null);
      setAppLocked(false);
      lockCheckedRef.current = false;
      seenNotifIdsRef.current.clear();
      initialNotifLoadRef.current = true;
      return;
    }
    const isPasswordOnly = fbUser.providerData.some((p) => p.providerId === 'password');
    if (!fbUser.emailVerified && isPasswordOnly) {
      setProfileLoading(false);
      return;
    }
    loadUserAccount(fbUser);
  }, [authReady, fbUser, loadUserAccount]);

  const activeUid = userDoc?.uid;
  const activeCardNumber = userDoc?.primaryCardNumber;

  // Load device lock & security prefs once per authenticated UID
  useEffect(() => {
    if (!activeUid) {
      setPinHash(null);
      setRequirePinOnOpen(false);
      setBiometricEnabled(false);
      return;
    }
    try {
      const savedPin = localStorage.getItem(`h7sker_pin_${activeUid}`);
      const pinOpen = localStorage.getItem(`h7sker_pin_open_${activeUid}`) === 'true';
      const bio = getBiometricState(activeUid).enabled;
      setPinHash(savedPin);
      setRequirePinOnOpen(pinOpen);
      setBiometricEnabled(bio);

      if (!lockCheckedRef.current && (bio || (savedPin && pinOpen))) {
        setAppLocked(true);
      }
      lockCheckedRef.current = true;
    } catch {
      setPinHash(null);
    }
  }, [activeUid]);

  const reportSnapshotError = useCallback((err: unknown, op: OperationType, path: string) => {
    try {
      handleFirestoreError(err, op, path);
    } catch (wrapped) {
      setSyncError(parseReadableError(wrapped, 'Real-time sync error.'));
    }
  }, []);

  // Live Coin Wallet listener
  useEffect(() => {
    if (!authReady || !activeUid) return;
    const path = `wallets/${activeUid}`;
    const unsub = onSnapshot(
      doc(db, 'wallets', activeUid),
      (snap) => {
        if (snap.exists()) {
          setWallet(snap.data() as WalletDoc);
          setSyncError(null);
        }
      },
      (err) => reportSnapshotError(err, OperationType.GET, path)
    );
    return unsub;
  }, [authReady, activeUid, reportSnapshotError]);

  // Live Legal Wallet listener (does NOT exist until created inside Settings)
  useEffect(() => {
    if (!authReady || !activeUid) return;
    const path = `legal_wallets/${activeUid}`;
    const unsub = onSnapshot(
      doc(db, 'legal_wallets', activeUid),
      (snap) => {
        if (snap.exists()) {
          setLegalWallet(snap.data() as LegalWalletDoc);
        } else {
          setLegalWallet(null);
          setActiveWalletMode('coin');
        }
      },
      (err) => reportSnapshotError(err, OperationType.GET, path)
    );
    return unsub;
  }, [authReady, activeUid, reportSnapshotError]);

  // Live private Mono card listener
  useEffect(() => {
    if (!authReady || !activeUid || !activeCardNumber) return;
    const path = `users/${activeUid}/private_cards/${activeCardNumber}`;
    const unsub = onSnapshot(
      doc(db, 'users', activeUid, 'private_cards', activeCardNumber),
      (snap) => {
        if (snap.exists()) {
          setPrivateCard(snap.data() as PrivateMonoCardDoc);
        }
      },
      (err) => reportSnapshotError(err, OperationType.GET, path)
    );
    return unsub;
  }, [authReady, activeUid, activeCardNumber, reportSnapshotError]);

  // Live notifications listener (sorted client-side to avoid requiring a composite Firestore index)
  useEffect(() => {
    if (!authReady || !activeUid) return;
    const q = query(
      collection(db, 'notifications'),
      where('recipientUid', '==', activeUid),
      limit(50)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const docs = snap.docs
          .map((d) => d.data() as NotificationDoc)
          .sort((a, b) => {
            const at = (a.createdAt as Timestamp | null)?.toMillis?.() ?? 0;
            const bt = (b.createdAt as Timestamp | null)?.toMillis?.() ?? 0;
            return bt - at;
          })
          .slice(0, 25);
        setNotifications(docs);

        if (initialNotifLoadRef.current) {
          initialNotifLoadRef.current = false;
          docs.forEach((n) => seenNotifIdsRef.current.add(n.notifId));
          const latestUnread = docs.find((n) => !n.read);
          if (latestUnread) {
            setActiveBanner(latestUnread);
          }
          return;
        }

        const freshUnread = docs.find(
          (n) => !n.read && !seenNotifIdsRef.current.has(n.notifId)
        );
        docs.forEach((n) => seenNotifIdsRef.current.add(n.notifId));

        if (freshUnread) {
          setActiveBanner(freshUnread);
          playReceiveChime();
          loadUserTransactions(activeUid);
        }
      },
      (err) => reportSnapshotError(err, OperationType.LIST, 'notifications')
    );
    return unsub;
  }, [authReady, activeUid, loadUserTransactions, reportSnapshotError]);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      if (Capacitor.isNativePlatform()) {
        const result = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true });
        const idToken = result.credential?.idToken;
        if (!idToken) {
          throw new Error('Google sign-in did not return an ID token.');
        }
        await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
      } else {
        await signInWithPopup(auth, googleProvider);
      }
    } catch (err) {
      setAuthError(parseReadableError(err, 'Sign-in cancelled.'));
    } finally {
      setSigningIn(false);
    }
  };

  const handleEmailLogin = async (email: string, password: string) => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      setAuthError(parseReadableError(err, 'Unable to sign in.'));
    } finally {
      setSigningIn(false);
    }
  };

  const handleEmailSignup = async (params: {
    displayName: string;
    username: string;
    email: string;
    password: string;
  }) => {
    setSigningIn(true);
    setAuthError(null);
    setVerifyMessage(null);
    setVerifyError(null);
    try {
      const cred = await createUserWithEmailAndPassword(auth, params.email, params.password);
      await updateProfile(cred.user, { displayName: params.displayName }).catch(() => {});
      try {
        localStorage.setItem(
          `h7sker_pending_signup_${cred.user.uid}`,
          JSON.stringify({ displayName: params.displayName, username: params.username })
        );
      } catch {
        // Ignore storage errors
      }
      await sendEmailVerification(cred.user);
      setVerifyMessage('Verification link sent. Check your inbox (and spam folder).');
    } catch (err) {
      setAuthError(parseReadableError(err, 'Unable to create account.'));
    } finally {
      setSigningIn(false);
    }
  };

  const handleForgotPassword = async (email: string): Promise<string> => {
    try {
      await sendPasswordResetEmail(auth, email);
      return `Password reset link sent to ${email}.`;
    } catch (err) {
      throw new Error(parseReadableError(err, 'Could not send reset email.'));
    }
  };

  const handleCheckEmailVerified = async () => {
    if (!fbUser) return;
    setVerifyBusy(true);
    setVerifyError(null);
    setVerifyMessage(null);
    try {
      await fbUser.reload();
      await fbUser.getIdToken(true);
      const refreshed = auth.currentUser;
      if (!refreshed || !refreshed.emailVerified) {
        setVerifyError('Email is not verified yet. Open the link in your inbox, then try again.');
        return;
      }
      setFbUser(refreshed);
      await loadUserAccount(refreshed);
    } catch (err) {
      setVerifyError(parseReadableError(err, 'Verification check failed.'));
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleResendVerification = async () => {
    if (!fbUser) return;
    setVerifyBusy(true);
    setVerifyError(null);
    setVerifyMessage(null);
    try {
      await sendEmailVerification(fbUser);
      setVerifyMessage('A fresh verification link has been sent to your email.');
    } catch (err) {
      setVerifyError(parseReadableError(err, 'Please wait a moment before resending.'));
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setView('overview');
  };

  const handleCreateWallet = async (displayName: string, username: string) => {
    if (!fbUser || !fbUser.email) {
      setOnboardingError('Sign in required.');
      return;
    }
    setOnboardingBusy(true);
    setOnboardingError(null);
    try {
      const created = await createWalletAccount({
        uid: fbUser.uid,
        email: fbUser.email,
        displayName,
        rawUsername: username,
      });
      setUserDoc(created.user);
      setWallet(created.wallet);
      setPrivateCard(created.privateCard);
      setOnboarding(false);
      setView('overview');
    } catch (err) {
      setOnboardingError(parseReadableError(err, 'Setup failed.'));
    } finally {
      setOnboardingBusy(false);
    }
  };

  const handleDismissBanner = async () => {
    const current = activeBanner;
    setActiveBanner(null);
    if (current && !current.read) {
      await markNotificationRead(current.notifId).catch(() => {});
    }
  };

  const handleMarkAllRead = async () => {
    const unreadIds = notifications.filter((n) => !n.read).map((n) => n.notifId);
    await markAllNotificationsRead(unreadIds).catch(() => {});
    setActiveBanner(null);
  };

  const handleMarkOneRead = async (id: string) => {
    await markNotificationRead(id).catch(() => {});
    if (activeBanner?.notifId === id) setActiveBanner(null);
  };

  if (!authReady || (fbUser && profileLoading)) {
    return (
      <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center gap-4">
        <H7BrandMark size={44} />
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-neutral-500">H7SKER</p>
      </div>
    );
  }

  if (!fbUser) {
    return (
      <AuthScreen
        language={language}
        onChangeLanguage={setLanguage}
        t={t}
        onGoogleSignIn={handleGoogleSignIn}
        onEmailLogin={handleEmailLogin}
        onEmailSignup={handleEmailSignup}
        onForgotPassword={handleForgotPassword}
        signingIn={signingIn}
        error={authError}
      />
    );
  }

  const needsEmailVerification =
    !fbUser.emailVerified && fbUser.providerData.some((p) => p.providerId === 'password');

  if (needsEmailVerification) {
    return (
      <EmailVerificationScreen
        email={fbUser.email ?? ''}
        language={language}
        onChangeLanguage={setLanguage}
        busy={verifyBusy}
        message={verifyMessage}
        error={verifyError}
        onCheckVerified={handleCheckEmailVerified}
        onResendEmail={handleResendVerification}
        onSignOut={handleSignOut}
      />
    );
  }

  if (accountLoadError && !onboarding && !userDoc) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white text-black rounded-3xl p-7 sm:p-9 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <H7BrandMark size={30} inverted />
              <span className="font-display font-extrabold text-lg tracking-tight">H7SKER</span>
            </div>
            <LanguageSwitcher language={language} onChange={setLanguage} variant="light" compact />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl font-extrabold">{t.accountLoadErrorTitle}</h1>
            <p className="text-xs text-neutral-600 leading-relaxed">{t.accountLoadErrorBody}</p>
            <p role="alert" className="text-xs font-mono text-rose-600 bg-rose-50 rounded-xl p-3 mt-2 break-words">
              {accountLoadError}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => loadUserAccount(fbUser)}
              className="flex-1 py-3 rounded-xl bg-black hover:bg-neutral-800 text-white text-xs font-bold cursor-pointer"
            >
              {t.retry}
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="px-4 py-3 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-black text-xs font-bold cursor-pointer"
            >
              {t.signOut}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (onboarding || !userDoc || !wallet) {
    return (
      <OnboardingScreen
        email={fbUser.email ?? ''}
        initialDisplayName={fbUser.displayName ?? ''}
        language={language}
        onChangeLanguage={setLanguage}
        t={t}
        onCreateWallet={handleCreateWallet}
        onSignOut={handleSignOut}
        submitting={onboardingBusy}
        error={onboardingError || authError}
      />
    );
  }

  if (appLocked) {
    return (
      <BiometricLockScreen
        uid={userDoc.uid}
        username={userDoc.username}
        hasBiometric={biometricEnabled}
        hasPin={Boolean(pinHash)}
        pinHash={pinHash ?? ''}
        t={t}
        onUnlock={() => setAppLocked(false)}
      />
    );
  }

  const unreadCount = notifications.filter((n) => !n.read).length;

  const navItems: { id: AppView; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: t.navWallet, icon: LayoutDashboard },
    { id: 'send', label: t.navSend, icon: Send },
    { id: 'receive', label: t.navReceive, icon: ArrowDownLeft },
    { id: 'card', label: t.navCard, icon: CreditCard },
    { id: 'history', label: t.navLedger, icon: History },
    ...(isAdmin ? [{ id: 'admin' as AppView, label: t.navAdmin, icon: Shield }] : []),
  ];

  const pageTitle: Record<AppView, string> = {
    overview: activeWalletMode === 'legal' && legalWallet ? `${t.pageLegalWallet} · ${legalWallet.currency}` : t.pageCoinWallet,
    send: t.pageSend,
    receive: t.pageReceive,
    card: t.pageMonoCard,
    history: t.pageLedger,
    admin: t.pageAdmin,
  };

  return (
    <div className="min-h-screen bg-black text-white flex overflow-x-clip">
      {activeBanner && (
        <ReceiveBanner
          notification={activeBanner}
          onDismiss={handleDismissBanner}
          onOpenHistory={() => {
            handleDismissBanner();
            setView('history');
          }}
        />
      )}

      {/* Desktop Pure Black Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 shrink-0 bg-neutral-950 border-r border-white/10 p-5 safe-top-pad safe-bottom-pad justify-between sticky top-0 h-screen">
        <div className="space-y-8">
          <div className="flex items-center gap-2.5 px-2">
            <H7BrandMark size={32} />
            <span className="font-display font-extrabold text-lg tracking-tight text-white whitespace-nowrap">
              H7SKER
            </span>
          </div>

          <nav aria-label="Primary navigation" className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    playTap();
                    setView(item.id);
                  }}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-2xl text-sm font-bold transition-all active:scale-[0.98] whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white text-black shadow-sm'
                      : 'text-neutral-400 hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 border-t border-white/10 pt-4">
          <div className="px-2">
            <div className="font-display font-bold text-sm text-white truncate">
              {userDoc.displayName}
            </div>
            <div className="font-mono text-xs text-neutral-500 truncate">
              @{userDoc.username}
              {isAdmin ? ' · ADMIN' : ''}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              playTap();
              setSettingsModalOpen(true);
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-neutral-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4" />
            {t.settings}
          </button>
          <button
            type="button"
            onClick={() => {
              playTap();
              handleSignOut();
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-neutral-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            {t.signOut}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:pb-10">
        <header className="sticky top-0 z-30 safe-top-pad bg-black/95 backdrop-blur-md border-b border-white/10">
          <div className="h-16 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="lg:hidden shrink-0">
              <H7BrandMark size={28} />
            </div>
            <h1 className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-white truncate">
              {pageTitle[view]}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <LanguageSwitcher language={language} onChange={setLanguage} compact />
            {(biometricEnabled || pinHash) && (
              <button
                type="button"
                onClick={() => {
                  playTap();
                  setAppLocked(true);
                }}
                aria-label={t.lockWallet}
                className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-neutral-900 hover:bg-neutral-800 active:scale-90 border border-white/10 text-neutral-300 hover:text-white transition-all cursor-pointer"
              >
                <Lock className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                playTap();
                setSettingsModalOpen(true);
              }}
              aria-label={t.settings}
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-neutral-900 hover:bg-neutral-800 active:scale-90 border border-white/10 text-neutral-300 hover:text-white transition-all cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                playTap();
                setDrawerOpen(true);
              }}
              aria-label={`${t.alerts} (${unreadCount})`}
              className="relative inline-flex items-center justify-center h-10 min-w-[40px] px-3 rounded-full bg-neutral-900 hover:bg-neutral-800 active:scale-90 border border-white/10 text-white transition-all cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="ml-1.5 font-mono text-xs font-bold text-emerald-400">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-8 py-6 sm:py-8">
          {syncError && (
            <div
              role="alert"
              className="mb-5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-200 px-4 py-3 text-xs font-mono flex items-center justify-between gap-3"
            >
              <span className="break-words">{syncError}</span>
              <button
                type="button"
                onClick={() => setSyncError(null)}
                className="shrink-0 font-bold text-white hover:underline cursor-pointer"
              >
                {t.close}
              </button>
            </div>
          )}
          {view === 'overview' && (
            <OverviewView
              uid={userDoc.uid}
              username={userDoc.username}
              wallet={wallet}
              legalWallet={legalWallet}
              activeMode={activeWalletMode}
              card={privateCard}
              transactions={transactions}
              currency={currency}
              defaultHidden={privacyDefault}
              t={t}
              onSwitchMode={setActiveWalletMode}
              onNavigate={setView}
              onOpenRedeemModal={() => setRedeemModalOpen(true)}
              onOpenQRModal={() => setQrModalOpen(true)}
              onOpenSettingsModal={() => setSettingsModalOpen(true)}
              onOpenConvertModal={() => setConvertModalOpen(true)}
              onQuickSend={(recipient) => {
                setQuickSendTarget(recipient);
                setView('send');
              }}
            />
          )}
          {view === 'send' && (
            <SendView
              currentUid={userDoc.uid}
              currentUsername={userDoc.username}
              wallet={wallet}
              legalWallet={legalWallet}
              ownCard={privateCard}
              transactions={transactions}
              currency={currency}
              pinHash={pinHash}
              preselectedRecipient={quickSendTarget}
              onClearPreselected={() => setQuickSendTarget(null)}
              onOpenSettingsModal={() => setSettingsModalOpen(true)}
              onSuccess={() => loadUserTransactions(userDoc.uid)}
            />
          )}
          {view === 'receive' && (
            <ReceiveView
              currentUid={userDoc.uid}
              currentUsername={userDoc.username}
              ownCard={privateCard}
              onOpenRedeemModal={() => setRedeemModalOpen(true)}
              onOpenQRModal={() => setQrModalOpen(true)}
              onSuccess={() => loadUserTransactions(userDoc.uid)}
            />
          )}
          {view === 'card' && (
            <CardView
              uid={userDoc.uid}
              username={userDoc.username}
              card={privateCard}
              onCardUpdated={() => {}}
            />
          )}
          {view === 'history' && (
            <HistoryView
              currentUid={userDoc.uid}
              transactions={transactions}
              currency={currency}
              loading={txLoading}
            />
          )}
          {view === 'admin' && isAdmin && (
            <AdminView
              adminUid={userDoc.uid}
              adminUsername={userDoc.username}
              onWalletUpdated={() => loadUserTransactions(userDoc.uid)}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-neutral-950/95 backdrop-blur-md border-t border-white/10 safe-bottom-pad"
      >
        <div
          className={`h-16 grid ${
            isAdmin ? 'grid-cols-6' : 'grid-cols-5'
          } items-center`}
        >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                playTap();
                setView(item.id);
              }}
              className={`flex flex-col items-center justify-center h-full gap-1 text-[10px] font-bold transition-all active:scale-95 cursor-pointer ${
                active ? 'text-white' : 'text-neutral-500'
              }`}
            >
              <Icon className={`w-5 h-5 transition-transform ${active ? 'scale-105' : ''}`} />
              <span className="truncate max-w-full px-1">{item.label}</span>
            </button>
          );
        })}
        </div>
      </nav>

      <NotificationDrawer
        open={drawerOpen}
        notifications={notifications}
        onClose={() => setDrawerOpen(false)}
        onMarkAllRead={handleMarkAllRead}
        onMarkOneRead={handleMarkOneRead}
      />

      <RedeemModal
        open={redeemModalOpen}
        uid={userDoc.uid}
        username={userDoc.username}
        email={userDoc.email}
        currentBalanceUnits={wallet.balanceUnits}
        currency={currency}
        onClose={() => setRedeemModalOpen(false)}
        onRedeemed={() => loadUserTransactions(userDoc.uid)}
      />

      <QRReceiveModal
        open={qrModalOpen}
        username={userDoc.username}
        displayName={userDoc.displayName}
        cardNumber={privateCard?.cardNumber}
        onClose={() => setQrModalOpen(false)}
      />

      {legalWallet && (
        <ConvertModal
          open={convertModalOpen}
          uid={userDoc.uid}
          username={userDoc.username}
          coinBalanceUnits={wallet.balanceUnits}
          legalWallet={legalWallet}
          onClose={() => setConvertModalOpen(false)}
          onConverted={() => loadUserTransactions(userDoc.uid)}
        />
      )}

      <SettingsModal
        open={settingsModalOpen}
        uid={userDoc.uid}
        username={userDoc.username}
        email={userDoc.email}
        legalWallet={legalWallet}
        currency={currency}
        language={language}
        t={t}
        hasPin={Boolean(pinHash)}
        requirePinOnOpen={requirePinOnOpen}
        biometricEnabled={biometricEnabled}
        privacyDefault={privacyDefault}
        onClose={() => setSettingsModalOpen(false)}
        onChangeCurrency={(next) => {
          setCurrency(next);
          try {
            localStorage.setItem('h7sker_currency', next);
          } catch {
            // Ignore
          }
        }}
        onChangeLanguage={setLanguage}
        onLegalWalletCreated={(created) => {
          setLegalWallet(created);
          setActiveWalletMode('legal');
        }}
        onPinUpdated={(nextHash) => {
          setPinHash(nextHash);
          try {
            if (nextHash) {
              localStorage.setItem(`h7sker_pin_${userDoc.uid}`, nextHash);
            } else {
              localStorage.removeItem(`h7sker_pin_${userDoc.uid}`);
              localStorage.removeItem(`h7sker_pin_open_${userDoc.uid}`);
              setRequirePinOnOpen(false);
            }
          } catch {
            // Ignore
          }
        }}
        onToggleRequirePinOnOpen={() => {
          setRequirePinOnOpen((prev) => {
            const next = !prev;
            try {
              localStorage.setItem(`h7sker_pin_open_${userDoc.uid}`, String(next));
            } catch {
              // Ignore
            }
            return next;
          });
        }}
        onBiometricChanged={setBiometricEnabled}
        onTogglePrivacyDefault={() => {
          setPrivacyDefault((prev) => {
            const next = !prev;
            try {
              localStorage.setItem('h7sker_privacy', String(next));
            } catch {
              // Ignore
            }
            return next;
          });
        }}
        onLockNow={() => setAppLocked(true)}
        onSignOut={handleSignOut}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <H7SKERApp />
    </ErrorBoundary>
  );
}
