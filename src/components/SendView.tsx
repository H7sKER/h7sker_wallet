import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  CreditCard,
  Landmark,
  Lock,
  QrCode,
  Search,
  Send,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  LegalWalletDoc,
  PrivateMonoCardDoc,
  PublicProfileDoc,
  TransactionDoc,
  WalletDoc,
} from '../types/wallet';
import { parseReadableError } from '../lib/firebase';
import {
  lookupUserByExactUsername,
  payWithOwnMonoCard,
  searchUsersByUsername,
  sendHHXTransfer,
  sendLegalWalletTransfer,
} from '../services/walletService';
import {
  computeLegalTransferPair,
  computePercentAmountString,
  extractRecentContacts,
  formatExpiryInput,
  formatFiat,
  formatHHX,
  formatLegalAmount,
  hashSecurityPin,
  LEGAL_CURRENCIES,
  maskCardNumber,
  parseAmountToUnits,
  validateTransferInput,
  type DisplayCurrency,
  type ParsedQRPayment,
} from '../utils/walletLogic';
import { playErrorSound, playSendSound, playSwitchSound, playTap } from '../utils/sound';
import { HHXCoinBadge, HHXSymbol } from './HHXLogo';
import { QRScanModal } from './QRScanModal';

interface SendViewProps {
  currentUid: string;
  currentUsername: string;
  wallet: WalletDoc;
  legalWallet: LegalWalletDoc | null;
  ownCard: PrivateMonoCardDoc | null;
  transactions: TransactionDoc[];
  currency: DisplayCurrency;
  pinHash: string | null;
  preselectedRecipient?: PublicProfileDoc | null;
  onClearPreselected?: () => void;
  onOpenSettingsModal?: () => void;
  onSuccess: () => void;
}

type PaymentSource = 'coin' | 'legal' | 'mono';

const CATEGORIES = ['Transfer', 'Bill', 'Gift', 'Shop', 'Work'] as const;

export function SendView({
  currentUid,
  currentUsername,
  wallet,
  legalWallet,
  ownCard,
  transactions,
  currency,
  pinHash,
  preselectedRecipient = null,
  onClearPreselected,
  onOpenSettingsModal,
  onSuccess,
}: SendViewProps) {
  const [source, setSource] = useState<PaymentSource>('coin');
  const [scanOpen, setScanOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [results, setResults] = useState<PublicProfileDoc[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedRecipient, setSelectedRecipient] = useState<PublicProfileDoc | null>(
    preselectedRecipient
  );
  const [amountRaw, setAmountRaw] = useState('');
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('Transfer');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [qrNotice, setQrNotice] = useState<string | null>(null);

  // Confirm modal state
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingUnits, setPendingUnits] = useState(0);
  const [pendingLegalMinor, setPendingLegalMinor] = useState(0);
  const [pinEntry, setPinEntry] = useState('');
  const [monoExpiryConfirm, setMonoExpiryConfirm] = useState('');
  const [monoCvvConfirm, setMonoCvvConfirm] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const [receipt, setReceipt] = useState<{
    txId: string;
    amountUnits: number;
    legalDebitedMinor?: number;
    legalCurrency?: DisplayCurrency;
    cardLast4?: string;
    recipientUsername: string;
    source: PaymentSource;
  } | null>(null);
  const [copiedTx, setCopiedTx] = useState(false);

  useEffect(() => {
    if (preselectedRecipient) {
      setSelectedRecipient(preselectedRecipient);
      onClearPreselected?.();
    }
  }, [preselectedRecipient, onClearPreselected]);

  const recentContacts = useMemo(
    () => extractRecentContacts(transactions, currentUid),
    [transactions, currentUid]
  );

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const list = await searchUsersByUsername(searchQuery, currentUid);
        if (active) setResults(list);
      } catch {
        if (active) setResults([]);
      } finally {
        if (active) setSearching(false);
      }
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [searchQuery, currentUid]);

  const desiredLegalMinor = useMemo(() => {
    const parsed = parseAmountToUnits(amountRaw);
    return parsed ?? 0;
  }, [amountRaw]);

  const legalPairPreview = useMemo(() => {
    if (!legalWallet || desiredLegalMinor <= 0) return null;
    return computeLegalTransferPair(desiredLegalMinor, legalWallet.balanceMinor, legalWallet.currency);
  }, [legalWallet, desiredLegalMinor]);

  const handleQRDecoded = async (payload: ParsedQRPayment) => {
    setError(null);
    setQrNotice(null);
    try {
      const profile = await lookupUserByExactUsername(payload.username);
      if (!profile) {
        playErrorSound();
        setError(`User @${payload.username} not found.`);
        return;
      }
      if (profile.uid === currentUid) {
        playErrorSound();
        setError('That QR code belongs to your own wallet.');
        return;
      }
      setSelectedRecipient(profile);
      if (payload.amount) setAmountRaw(payload.amount);
      if (payload.note) setNote(payload.note);
      if (payload.wallet === 'legal' && legalWallet) {
        setSource('legal');
      }
      setQrNotice(`Scanned @${profile.username}${payload.amount ? ` · ${payload.amount}` : ''}`);
    } catch (err) {
      playErrorSound();
      setError(parseReadableError(err, 'Failed to load recipient from QR code.'));
    }
  };

  const handleSourceSwitch = (next: PaymentSource) => {
    if (next !== source) {
      playSwitchSound();
      setSource(next);
      setAmountRaw('');
      setError(null);
    }
  };

  const handleReview = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setPinEntry('');
    setPinError(null);
    setMonoExpiryConfirm('');
    setMonoCvvConfirm('');

    if (!selectedRecipient) {
      playErrorSound();
      setError('Select a recipient or scan a QR code.');
      return;
    }
    if (selectedRecipient.uid === currentUid) {
      playErrorSound();
      setError('You cannot pay your own wallet.');
      return;
    }

    if (source === 'legal') {
      if (!legalWallet) {
        playErrorSound();
        setError('Activate your Legal Wallet first.');
        return;
      }
      if (desiredLegalMinor <= 0) {
        playErrorSound();
        setError(`Enter a valid ${legalWallet.currency} amount.`);
        return;
      }
      const pair = computeLegalTransferPair(
        desiredLegalMinor,
        legalWallet.balanceMinor,
        legalWallet.currency
      );
      if (!pair) {
        playErrorSound();
        setError(`Insufficient ${legalWallet.currency} balance.`);
        return;
      }
      playTap();
      setPendingLegalMinor(pair.exactLegalMinor);
      setPendingUnits(pair.hhxUnits);
      setConfirmOpen(true);
      return;
    }

    if (source === 'mono') {
      if (!ownCard) {
        playErrorSound();
        setError('No Mono card found for this account.');
        return;
      }
      if (ownCard.frozen) {
        playErrorSound();
        setError('Your Mono card is frozen. Unfreeze it in Mono tab first.');
        return;
      }
      const check = validateTransferInput({
        senderUid: currentUid,
        recipientUid: selectedRecipient.uid,
        balanceUnits: wallet.balanceUnits,
        amountRaw,
      });
      if (!check.ok) {
        playErrorSound();
        setError(check.error);
        return;
      }
      if (check.amountUnits > ownCard.dailyLimitUnits) {
        playErrorSound();
        setError(`Exceeds card limit of Ħ ${formatHHX(ownCard.dailyLimitUnits)} HHX.`);
        return;
      }
      playTap();
      setPendingUnits(check.amountUnits);
      setPendingLegalMinor(0);
      setConfirmOpen(true);
      return;
    }

    const check = validateTransferInput({
      senderUid: currentUid,
      recipientUid: selectedRecipient.uid,
      balanceUnits: wallet.balanceUnits,
      amountRaw,
    });
    if (!check.ok) {
      playErrorSound();
      setError(check.error);
      return;
    }
    playTap();
    setPendingUnits(check.amountUnits);
    setPendingLegalMinor(0);
    setConfirmOpen(true);
  };

  const handleConfirmSend = async () => {
    if (!selectedRecipient) return;

    if (pinHash) {
      if (pinEntry.length !== 4) {
        playErrorSound();
        setPinError('4-digit PIN required.');
        return;
      }
      const enteredHash = await hashSecurityPin(pinEntry, currentUid);
      if (enteredHash !== pinHash) {
        playErrorSound();
        setPinError('Incorrect PIN.');
        return;
      }
    }

    if (source === 'mono') {
      if (!ownCard) {
        setPinError('Mono card not active.');
        return;
      }
      if (!/^\d{2}\/\d{2}$/.test(monoExpiryConfirm.trim())) {
        playErrorSound();
        setPinError('Enter your Mono card expiry (MM/YY).');
        return;
      }
      if (!/^\d{3}$/.test(monoCvvConfirm.trim())) {
        playErrorSound();
        setPinError('Enter your 3-digit Mono card CVV.');
        return;
      }
    }

    setSending(true);
    setPinError(null);
    setError(null);
    const fullNote = note.trim()
      ? `[${category}] ${note.trim()}`
      : category === 'Transfer'
        ? ''
        : `[${category}]`;

    try {
      if (source === 'legal' && legalWallet) {
        const res = await sendLegalWalletTransfer({
          senderUid: currentUid,
          senderUsername: currentUsername,
          recipientUid: selectedRecipient.uid,
          recipientUsername: selectedRecipient.username,
          desiredLegalMinor: pendingLegalMinor,
          note: fullNote,
        });
        playSendSound();
        setConfirmOpen(false);
        setReceipt({
          txId: res.txId,
          amountUnits: res.hhxCreditedUnits,
          legalDebitedMinor: res.legalDebitedMinor,
          legalCurrency: res.currency,
          recipientUsername: selectedRecipient.username,
          source: 'legal',
        });
      } else if (source === 'mono' && ownCard) {
        const res = await payWithOwnMonoCard({
          senderUid: currentUid,
          senderUsername: currentUsername,
          recipientUid: selectedRecipient.uid,
          recipientUsername: selectedRecipient.username,
          cardNumber: ownCard.cardNumber,
          expiry: monoExpiryConfirm.trim(),
          cvv: monoCvvConfirm.trim(),
          amountUnits: pendingUnits,
          note: fullNote,
        });
        playSendSound();
        setConfirmOpen(false);
        setReceipt({
          txId: res.txId,
          amountUnits: pendingUnits,
          cardLast4: res.cardLast4,
          recipientUsername: selectedRecipient.username,
          source: 'mono',
        });
      } else {
        const res = await sendHHXTransfer({
          senderUid: currentUid,
          senderUsername: currentUsername,
          recipientUid: selectedRecipient.uid,
          recipientUsername: selectedRecipient.username,
          amountUnits: pendingUnits,
          note: fullNote,
        });
        playSendSound();
        setConfirmOpen(false);
        setReceipt({
          txId: res.txId,
          amountUnits: pendingUnits,
          recipientUsername: selectedRecipient.username,
          source: 'coin',
        });
      }
      setAmountRaw('');
      setNote('');
      setQrNotice(null);
      onSuccess();
    } catch (err) {
      playErrorSound();
      setPinError(parseReadableError(err, 'Payment failed.'));
    } finally {
      setSending(false);
    }
  };

  const handleCopyTx = async () => {
    if (!receipt) return;
    try {
      await navigator.clipboard.writeText(receipt.txId);
      playTap();
      setCopiedTx(true);
      setTimeout(() => setCopiedTx(false), 1800);
    } catch {
      // Ignore
    }
  };

  const legalMeta = legalWallet ? LEGAL_CURRENCIES[legalWallet.currency] : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start animate-fade-up">
      <div className="lg:col-span-7 bg-white text-black rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-extrabold tracking-tight">
            {source === 'legal' ? 'Pay Legal' : source === 'mono' ? 'Mono Pay' : 'Send HHX'}
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playTap();
                setScanOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-black hover:bg-neutral-800 active:scale-[0.98] text-white text-xs font-bold transition-all cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" />
              Scan QR
            </button>
            <HHXCoinBadge size={36} variant="dark" />
          </div>
        </div>

        {/* Payment Source Selector */}
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-neutral-100 rounded-2xl">
          {(
            [
              { id: 'coin', label: 'HHX Coin', Icon: Coins },
              { id: 'legal', label: legalWallet ? legalWallet.currency : 'Legal', Icon: Landmark },
              { id: 'mono', label: 'Mono Card', Icon: CreditCard },
            ] as { id: PaymentSource; label: string; Icon: typeof Coins }[]
          ).map(({ id, label, Icon }) => {
            const active = source === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSourceSwitch(id)}
                className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-black text-white shadow-xs'
                    : 'text-neutral-600 hover:text-black'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>

        {source === 'legal' && !legalWallet && (
          <div className="rounded-2xl bg-neutral-100 border border-neutral-200 p-4 flex items-center justify-between gap-3">
            <div className="text-xs text-neutral-700 font-medium">
              Activate your Legal Wallet to send fiat payments.
            </div>
            {onOpenSettingsModal && (
              <button
                type="button"
                onClick={() => {
                  playTap();
                  onOpenSettingsModal();
                }}
                className="px-3.5 py-2 rounded-xl bg-black text-white text-xs font-bold shrink-0 cursor-pointer"
              >
                Open
              </button>
            )}
          </div>
        )}

        {source === 'mono' && ownCard && (
          <div className="rounded-2xl bg-neutral-950 text-white p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                H7SKER Mono Virtual Card
              </div>
              <div className="font-mono text-sm font-bold tracking-wider mt-0.5 tabular-nums">
                {maskCardNumber(ownCard.cardNumber)}
              </div>
            </div>
            <span
              className={`font-mono text-[10px] font-bold uppercase px-2.5 py-1 rounded-lg shrink-0 ${
                ownCard.frozen
                  ? 'bg-rose-500/20 text-rose-300'
                  : 'bg-emerald-500/20 text-emerald-300'
              }`}
            >
              {ownCard.frozen ? 'Frozen' : `Limit Ħ ${formatHHX(ownCard.dailyLimitUnits)}`}
            </span>
          </div>
        )}

        {qrNotice && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 px-3.5 py-2 text-xs font-semibold flex items-center justify-between gap-2">
            <span>{qrNotice}</span>
            <button
              type="button"
              onClick={() => setQrNotice(null)}
              className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {recentContacts.length > 0 && !selectedRecipient && (
          <div className="flex items-center gap-3 scroll-x-touch pb-1">
            {recentContacts.map((c) => (
              <button
                key={c.uid}
                type="button"
                onClick={() => {
                  playTap();
                  setSelectedRecipient({
                    uid: c.uid,
                    username: c.username,
                    usernameLower: c.username.toLowerCase(),
                    displayName: c.username,
                    initials: c.initials,
                    createdAt: null as unknown as PublicProfileDoc['createdAt'],
                    updatedAt: null as unknown as PublicProfileDoc['updatedAt'],
                  });
                  setError(null);
                }}
                className="flex flex-col items-center gap-1.5 shrink-0 group cursor-pointer"
              >
                <div className="w-11 h-11 rounded-full bg-black group-hover:bg-neutral-700 text-white font-display font-bold text-xs flex items-center justify-center transition-colors">
                  {c.initials}
                </div>
                <span className="font-mono text-[10px] font-bold text-neutral-600 max-w-[64px] truncate">
                  @{c.username}
                </span>
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handleReview} className="space-y-5">
          <div className="space-y-2">
            <label htmlFor="send-recipient-search" className="block text-xs font-bold text-neutral-600">
              Recipient
            </label>

            {selectedRecipient ? (
              <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-neutral-100 border border-neutral-200">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-black text-white font-display font-bold text-xs flex items-center justify-center shrink-0">
                    {selectedRecipient.initials}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-mono font-bold text-sm text-black truncate">
                      <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      @{selectedRecipient.username}
                    </div>
                    <div className="text-xs text-neutral-500 truncate">{selectedRecipient.displayName}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setSelectedRecipient(null);
                  }}
                  className="text-xs font-bold text-black bg-white px-3 py-1.5 rounded-lg border border-neutral-300 hover:bg-neutral-100 shrink-0 cursor-pointer"
                >
                  Change
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="send-recipient-search"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="@username"
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-neutral-100 text-black placeholder:text-neutral-400 border-2 border-transparent focus:border-black focus:bg-white outline-none text-sm font-medium transition-colors"
                  />
                </div>

                <div className="border border-neutral-200 rounded-2xl overflow-hidden max-h-48 scroll-touch divide-y divide-neutral-100">
                  {searching ? (
                    <div className="p-4 text-xs text-neutral-400 text-center font-mono">Searching...</div>
                  ) : results.length === 0 ? (
                    <div className="p-4 text-xs text-neutral-400 text-center font-mono">No users</div>
                  ) : (
                    results.map((profile) => (
                      <button
                        key={profile.uid}
                        type="button"
                        onClick={() => {
                          playTap();
                          setSelectedRecipient(profile);
                          setError(null);
                        }}
                        className="w-full px-4 py-3 flex items-center justify-between hover:bg-neutral-100 transition-colors text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-full bg-black text-white font-display font-bold text-xs flex items-center justify-center shrink-0">
                            {profile.initials}
                          </div>
                          <div className="min-w-0">
                            <div className="font-mono font-bold text-sm text-black truncate">
                              @{profile.username}
                            </div>
                            <div className="text-xs text-neutral-500 truncate">{profile.displayName}</div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-neutral-400 shrink-0" />
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="send-amount" className="font-bold text-neutral-600">
                Amount ({source === 'legal' && legalWallet ? legalWallet.currency : 'HHX'})
              </label>
              <span className="font-mono font-bold text-black tabular-nums">
                {source === 'legal' && legalWallet
                  ? formatLegalAmount(legalWallet.balanceMinor, legalWallet.currency)
                  : `Ħ ${formatHHX(wallet.balanceUnits)}`}
              </span>
            </div>
            <div className="bg-neutral-100 focus-within:bg-white border-2 border-transparent focus-within:border-black rounded-2xl px-4 py-4 flex items-center justify-between gap-3 transition-colors">
              {source === 'legal' && legalMeta ? (
                <span className="font-display text-2xl font-bold text-black shrink-0">
                  {legalMeta.symbol}
                </span>
              ) : (
                <HHXSymbol size={24} className="text-black shrink-0" />
              )}
              <input
                id="send-amount"
                type="text"
                inputMode="decimal"
                value={amountRaw}
                onChange={(e) => {
                  setAmountRaw(e.target.value.replace(/[^0-9.]/g, ''));
                  setError(null);
                }}
                placeholder="0.00"
                className="w-full bg-transparent text-black placeholder:text-neutral-300 outline-none font-mono text-3xl font-bold tabular-nums"
              />
              <span className="font-mono text-sm font-bold text-neutral-400 shrink-0">
                {source === 'legal' && legalWallet ? legalWallet.currency : 'HHX'}
              </span>
            </div>

            {source === 'legal' && legalWallet && legalPairPreview && (
              <div className="text-xs font-mono text-neutral-600 bg-neutral-100 rounded-xl px-3.5 py-2 flex items-center justify-between">
                <span>Recipient gets</span>
                <span className="font-bold text-black tabular-nums">
                  Ħ {formatHHX(legalPairPreview.hhxUnits)} HHX
                </span>
              </div>
            )}

            <div className="grid grid-cols-4 gap-2">
              {[25, 50, 75, 100].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => {
                    playTap();
                    const baseUnits =
                      source === 'legal' ? (legalWallet?.balanceMinor ?? 0) : wallet.balanceUnits;
                    setAmountRaw(computePercentAmountString(baseUnits, pct));
                    setError(null);
                  }}
                  className="py-2 rounded-xl text-xs font-bold bg-neutral-100 hover:bg-black hover:text-white text-black transition-colors cursor-pointer"
                >
                  {pct === 100 ? 'MAX' : `${pct}%`}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  playTap();
                  setCategory(cat);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  category === cat
                    ? 'bg-black text-white'
                    : 'bg-neutral-100 text-neutral-600 hover:text-black'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <input
            id="send-note"
            type="text"
            maxLength={140}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Note (optional)"
            aria-label="Note"
            className="w-full px-4 py-3 rounded-xl bg-neutral-100 text-black placeholder:text-neutral-400 border-2 border-transparent focus:border-black focus:bg-white outline-none text-sm transition-colors"
          />

          {error && (
            <p role="alert" className="text-sm font-semibold text-rose-600">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={source === 'legal' && !legalWallet}
            className="w-full inline-flex items-center justify-center gap-2 py-4 px-5 rounded-2xl bg-black hover:bg-neutral-800 active:scale-[0.99] disabled:opacity-40 text-white font-bold text-sm transition-all cursor-pointer"
          >
            Review Payment
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>

      <div className="lg:col-span-5 bg-neutral-950 border border-white/10 rounded-3xl p-6 space-y-4">
        <div className="flex items-center justify-between text-sm">
          <span className="text-neutral-500">HHX Balance</span>
          <span className="font-mono font-bold text-white tabular-nums">
            Ħ {formatHHX(wallet.balanceUnits)}
          </span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-neutral-500">{currency} Value</span>
          <span className="font-mono font-semibold text-neutral-300 tabular-nums">
            {formatFiat(wallet.balanceUnits, currency)}
          </span>
        </div>
        {legalWallet && (
          <div className="flex items-center justify-between text-sm">
            <span className="text-neutral-500">Legal ({legalWallet.currency})</span>
            <span className="font-mono font-bold text-white tabular-nums">
              {formatLegalAmount(legalWallet.balanceMinor, legalWallet.currency)}
            </span>
          </div>
        )}
        <div className="flex items-center justify-between text-sm pt-3 border-t border-white/10">
          <span className="text-neutral-500">Send PIN</span>
          <span className={`font-mono text-xs font-bold ${pinHash ? 'text-emerald-400' : 'text-neutral-500'}`}>
            {pinHash ? 'ON' : 'OFF'}
          </span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-neutral-500">Fee</span>
          <span className="font-mono text-xs font-bold text-white">0.00 HHX</span>
        </div>
      </div>

      <QRScanModal
        open={scanOpen}
        onClose={() => setScanOpen(false)}
        onDecoded={handleQRDecoded}
      />

      {confirmOpen && selectedRecipient && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm payment"
          onClick={() => {
            playTap();
            setConfirmOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4 safe-top-pad"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white text-black rounded-t-[28px] sm:rounded-[28px] flex flex-col max-h-[88dvh] overflow-hidden animate-sheet-up shadow-2xl"
          >
            <div className="shrink-0 bg-white border-b border-neutral-100">
              <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
                <div className="w-10 h-1 rounded-full bg-neutral-200" />
              </div>
              <div className="flex items-center justify-between px-5 py-3.5 sm:py-4">
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setConfirmOpen(false);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-bold text-neutral-600 hover:text-black active:scale-95 transition-all cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back
                </button>
                <span className="font-display font-extrabold text-sm">
                  {source === 'legal' ? 'Authorize Legal' : source === 'mono' ? 'Authorize Mono' : 'Authorize'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setConfirmOpen(false);
                  }}
                  aria-label="Close"
                  className="w-9 h-9 rounded-full bg-neutral-100 hover:bg-neutral-200 active:scale-90 text-black flex items-center justify-center transition-all cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 scroll-touch px-5 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] space-y-5">
              <div className="bg-neutral-100 rounded-2xl p-5 text-center space-y-1">
                <div className="font-mono text-xs font-bold text-neutral-500">
                  @{selectedRecipient.username}
                </div>
                {source === 'legal' && legalWallet ? (
                  <>
                    <div className="font-mono text-3xl font-bold text-black tabular-nums">
                      {formatLegalAmount(pendingLegalMinor, legalWallet.currency)}
                    </div>
                    <div className="font-mono text-xs text-emerald-700 font-bold tabular-nums">
                      Recipient gets Ħ {formatHHX(pendingUnits)} HHX
                    </div>
                  </>
                ) : (
                  <>
                    <div className="inline-flex items-center gap-1.5 font-mono text-3xl font-bold text-black tabular-nums">
                      <HHXSymbol size={24} />
                      {formatHHX(pendingUnits)}
                    </div>
                    <div className="font-mono text-xs text-neutral-500 tabular-nums">
                      {formatFiat(pendingUnits, currency)}
                    </div>
                  </>
                )}
              </div>

              <dl className="divide-y divide-neutral-200 text-sm">
                <div className="py-2.5 flex justify-between">
                  <dt className="text-neutral-500">Method</dt>
                  <dd className="font-mono font-bold text-black">
                    {source === 'legal' && legalWallet
                      ? `Legal (${legalWallet.currency})`
                      : source === 'mono' && ownCard
                        ? `Mono ••${ownCard.cardNumber.slice(-4)}`
                        : 'HHX Coin'}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between">
                  <dt className="text-neutral-500">Fee</dt>
                  <dd className="font-mono font-bold text-emerald-600">0.00</dd>
                </div>
                <div className="py-2.5 flex justify-between">
                  <dt className="text-neutral-500">Remaining</dt>
                  <dd className="font-mono font-bold text-black tabular-nums">
                    {source === 'legal' && legalWallet
                      ? formatLegalAmount(legalWallet.balanceMinor - pendingLegalMinor, legalWallet.currency)
                      : `Ħ ${formatHHX(wallet.balanceUnits - pendingUnits)}`}
                  </dd>
                </div>
              </dl>

              {source === 'mono' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="mono-pay-expiry" className="block text-xs font-bold text-black mb-1.5">
                      Card Expiry
                    </label>
                    <input
                      id="mono-pay-expiry"
                      type="text"
                      inputMode="numeric"
                      maxLength={5}
                      value={monoExpiryConfirm}
                      onChange={(e) => {
                        setMonoExpiryConfirm(formatExpiryInput(e.target.value));
                        setPinError(null);
                      }}
                      placeholder="MM/YY"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-neutral-100 text-black font-mono text-sm font-bold outline-none border-2 border-transparent focus:border-black"
                    />
                  </div>
                  <div>
                    <label htmlFor="mono-pay-cvv" className="block text-xs font-bold text-black mb-1.5">
                      Card CVV
                    </label>
                    <input
                      id="mono-pay-cvv"
                      type="password"
                      inputMode="numeric"
                      maxLength={3}
                      value={monoCvvConfirm}
                      onChange={(e) => {
                        setMonoCvvConfirm(e.target.value.replace(/\D/g, '').slice(0, 3));
                        setPinError(null);
                      }}
                      placeholder="•••"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-neutral-100 text-black font-mono text-sm font-bold outline-none border-2 border-transparent focus:border-black"
                    />
                  </div>
                </div>
              )}

              {pinHash && (
                <div className="space-y-2">
                  <label htmlFor="send-pin-verify" className="inline-flex items-center gap-1.5 text-xs font-bold text-black">
                    <Lock className="w-3.5 h-3.5" />
                    PIN
                  </label>
                  <input
                    id="send-pin-verify"
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    autoFocus
                    value={pinEntry}
                    onChange={(e) => {
                      setPinEntry(e.target.value.replace(/\D/g, '').slice(0, 4));
                      setPinError(null);
                    }}
                    placeholder="••••"
                    className="w-full px-4 py-3 rounded-2xl bg-neutral-100 text-black font-mono text-xl font-bold text-center tracking-[0.4em] outline-none border-2 border-transparent focus:border-black"
                  />
                </div>
              )}

              {pinError && (
                <p role="alert" className="text-sm font-semibold text-rose-600">
                  {pinError}
                </p>
              )}

              <button
                type="button"
                onClick={handleConfirmSend}
                disabled={sending}
                className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-2xl bg-black hover:bg-neutral-800 active:scale-[0.98] disabled:opacity-50 text-white font-bold text-sm transition-all cursor-pointer"
              >
                <Send className="w-4 h-4" />
                {sending
                  ? 'Processing...'
                  : source === 'legal' && legalWallet
                    ? `Pay ${formatLegalAmount(pendingLegalMinor, legalWallet.currency)}`
                    : `Pay Ħ ${formatHHX(pendingUnits)}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {receipt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Receipt"
          onClick={() => {
            playTap();
            setReceipt(null);
            setSelectedRecipient(null);
          }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4 safe-top-pad"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white text-black rounded-t-[28px] sm:rounded-[28px] flex flex-col max-h-[88dvh] overflow-hidden animate-sheet-up shadow-2xl"
          >
            <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
              <div className="w-10 h-1 rounded-full bg-neutral-200" />
            </div>
            <div className="flex-1 scroll-touch px-6 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-center space-y-5">
              <div className="w-16 h-16 rounded-full bg-black text-white flex items-center justify-center mx-auto animate-pop-in">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <div>
                <h3 className="font-display text-2xl font-extrabold tracking-tight">Payment Sent</h3>
                <p className="font-mono text-xs text-neutral-500 mt-1">
                  @{receipt.recipientUsername}
                  {receipt.cardLast4 ? ` · Mono ••${receipt.cardLast4}` : receipt.source === 'legal' ? ' · Legal Wallet' : ''}
                </p>
              </div>
              <div className="bg-neutral-100 rounded-2xl p-4 space-y-1.5">
                {receipt.source === 'legal' && receipt.legalDebitedMinor && receipt.legalCurrency ? (
                  <>
                    <div className="font-mono text-2xl font-bold text-black tabular-nums">
                      -{formatLegalAmount(receipt.legalDebitedMinor, receipt.legalCurrency)}
                    </div>
                    <div className="font-mono text-xs text-emerald-700 font-bold tabular-nums">
                      Credited +Ħ {formatHHX(receipt.amountUnits)} HHX
                    </div>
                  </>
                ) : (
                  <>
                    <div className="font-mono text-2xl font-bold text-black tabular-nums">
                      -Ħ {formatHHX(receipt.amountUnits)}
                    </div>
                    <div className="font-mono text-xs text-neutral-500 tabular-nums">
                      {formatFiat(receipt.amountUnits, currency)}
                    </div>
                  </>
                )}
                <div className="flex items-center justify-center gap-1.5 text-xs text-neutral-500 pt-1">
                  <span className="font-mono truncate max-w-[210px]">{receipt.txId}</span>
                  <button
                    type="button"
                    onClick={handleCopyTx}
                    aria-label="Copy Tx ID"
                    className="w-7 h-7 rounded-full hover:bg-neutral-200 active:scale-90 text-black flex items-center justify-center transition-all cursor-pointer"
                  >
                    {copiedTx ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setReceipt(null);
                  }}
                  className="py-3.5 rounded-2xl bg-neutral-100 hover:bg-neutral-200 active:scale-[0.98] text-black font-bold text-sm transition-all cursor-pointer"
                >
                  Again
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setReceipt(null);
                    setSelectedRecipient(null);
                  }}
                  className="py-3.5 rounded-2xl bg-black hover:bg-neutral-800 active:scale-[0.98] text-white font-bold text-sm transition-all cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
