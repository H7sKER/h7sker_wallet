import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Lock,
  Search,
  Send,
  UserCheck,
  X,
} from 'lucide-react';
import type { PublicProfileDoc, TransactionDoc, WalletDoc } from '../types/wallet';
import { parseReadableError } from '../lib/firebase';
import { searchUsersByUsername, sendHHXTransfer } from '../services/walletService';
import {
  computePercentAmountString,
  extractRecentContacts,
  formatFiat,
  formatHHX,
  hashSecurityPin,
  validateTransferInput,
  type DisplayCurrency,
} from '../utils/walletLogic';
import { playErrorSound, playSendSound, playTap } from '../utils/sound';
import { HHXCoinBadge, HHXSymbol } from './HHXLogo';

interface SendViewProps {
  currentUid: string;
  currentUsername: string;
  wallet: WalletDoc;
  transactions: TransactionDoc[];
  currency: DisplayCurrency;
  pinHash: string | null;
  preselectedRecipient?: PublicProfileDoc | null;
  onClearPreselected?: () => void;
  onSuccess: () => void;
}

const CATEGORIES = ['Transfer', 'Bill', 'Gift', 'Shop', 'Work'] as const;

export function SendView({
  currentUid,
  currentUsername,
  wallet,
  transactions,
  currency,
  pinHash,
  preselectedRecipient = null,
  onClearPreselected,
  onSuccess,
}: SendViewProps) {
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

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingUnits, setPendingUnits] = useState(0);
  const [pinEntry, setPinEntry] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const [receipt, setReceipt] = useState<{
    txId: string;
    amountUnits: number;
    recipientUsername: string;
    note: string;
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

  const handleReview = (e: FormEvent) => {
    e.preventDefault();
    const check = validateTransferInput({
      senderUid: currentUid,
      recipientUid: selectedRecipient?.uid ?? null,
      balanceUnits: wallet.balanceUnits,
      amountRaw,
    });
    if (!check.ok) {
      playErrorSound();
      setError(check.error);
      return;
    }
    playTap();
    setError(null);
    setPinEntry('');
    setPinError(null);
    setPendingUnits(check.amountUnits);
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

    setSending(true);
    setPinError(null);
    setError(null);
    const fullNote = note.trim() ? `[${category}] ${note.trim()}` : category === 'Transfer' ? '' : `[${category}]`;

    try {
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
        note: fullNote,
      });
      setAmountRaw('');
      setNote('');
      onSuccess();
    } catch (err) {
      playErrorSound();
      setPinError(parseReadableError(err, 'Transfer failed.'));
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

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 bg-white text-black rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-2xl font-extrabold tracking-tight">Send HHX</h2>
          <HHXCoinBadge size={38} variant="dark" />
        </div>

        {recentContacts.length > 0 && !selectedRecipient && (
          <div className="flex items-center gap-3 overflow-x-auto pb-1">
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

                <div className="border border-neutral-200 rounded-2xl overflow-hidden max-h-48 overflow-y-auto divide-y divide-neutral-100">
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
                Amount
              </label>
              <span className="font-mono font-bold text-black tabular-nums">
                Ħ {formatHHX(wallet.balanceUnits)}
              </span>
            </div>
            <div className="bg-neutral-100 focus-within:bg-white border-2 border-transparent focus-within:border-black rounded-2xl px-4 py-4 flex items-center justify-between gap-3 transition-colors">
              <HHXSymbol size={24} className="text-black shrink-0" />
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
              <span className="font-mono text-sm font-bold text-neutral-400 shrink-0">HHX</span>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {[25, 50, 75, 100].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => {
                    playTap();
                    setAmountRaw(computePercentAmountString(wallet.balanceUnits, pct));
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
            className="w-full inline-flex items-center justify-center gap-2 py-4 px-5 rounded-2xl bg-black hover:bg-neutral-800 text-white font-bold text-sm transition-colors cursor-pointer"
          >
            Review
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>

      <div className="lg:col-span-5 bg-neutral-950 border border-white/10 rounded-3xl p-6 space-y-4">
        <div className="flex items-center justify-between text-sm">
          <span className="text-neutral-500">Available</span>
          <span className="font-mono font-bold text-white tabular-nums">
            Ħ {formatHHX(wallet.balanceUnits)}
          </span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-neutral-500">{currency}</span>
          <span className="font-mono font-semibold text-neutral-300 tabular-nums">
            {formatFiat(wallet.balanceUnits, currency)}
          </span>
        </div>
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

      {confirmOpen && selectedRecipient && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm transfer"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-xs p-0 sm:p-4"
        >
          <div className="w-full max-w-md bg-white text-black rounded-t-3xl sm:rounded-3xl p-6 space-y-5 animate-sheet-up">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  playTap();
                  setConfirmOpen(false);
                }}
                className="inline-flex items-center gap-1 text-xs font-bold text-neutral-500 hover:text-black cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
              <span className="font-display font-bold text-sm">Authorize</span>
              <button
                type="button"
                onClick={() => {
                  playTap();
                  setConfirmOpen(false);
                }}
                aria-label="Close"
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-neutral-100 rounded-2xl p-5 text-center space-y-1">
              <div className="font-mono text-xs font-bold text-neutral-500">
                @{selectedRecipient.username}
              </div>
              <div className="inline-flex items-center gap-1.5 font-mono text-3xl font-bold text-black tabular-nums">
                <HHXSymbol size={24} />
                {formatHHX(pendingUnits)}
              </div>
              <div className="font-mono text-xs text-neutral-500 tabular-nums">
                {formatFiat(pendingUnits, currency)}
              </div>
            </div>

            <dl className="divide-y divide-neutral-200 text-sm">
              <div className="py-2.5 flex justify-between">
                <dt className="text-neutral-500">Fee</dt>
                <dd className="font-mono font-bold text-emerald-600">Ħ 0.00</dd>
              </div>
              <div className="py-2.5 flex justify-between">
                <dt className="text-neutral-500">Remaining</dt>
                <dd className="font-mono font-bold text-black tabular-nums">
                  Ħ {formatHHX(wallet.balanceUnits - pendingUnits)}
                </dd>
              </div>
            </dl>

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
                  className="w-full px-4 py-3 rounded-xl bg-neutral-100 text-black font-mono text-xl font-bold text-center tracking-[0.4em] outline-none border-2 border-transparent focus:border-black"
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
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl bg-black hover:bg-neutral-800 disabled:opacity-50 text-white font-bold text-sm cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {sending ? 'Sending...' : `Send Ħ ${formatHHX(pendingUnits)}`}
            </button>
          </div>
        </div>
      )}

      {receipt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Receipt"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-xs p-0 sm:p-4"
        >
          <div className="w-full max-w-md bg-white text-black rounded-t-3xl sm:rounded-3xl p-6 text-center space-y-5 animate-sheet-up">
            <div className="w-16 h-16 rounded-full bg-black text-white flex items-center justify-center mx-auto animate-pop-in">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <div>
              <h3 className="font-display text-2xl font-extrabold tracking-tight">Sent</h3>
              <p className="font-mono text-xs text-neutral-500 mt-1">@{receipt.recipientUsername}</p>
            </div>
            <div className="bg-neutral-100 rounded-2xl p-4 space-y-1.5">
              <div className="font-mono text-2xl font-bold text-black tabular-nums">
                -Ħ {formatHHX(receipt.amountUnits)}
              </div>
              <div className="font-mono text-xs text-neutral-500 tabular-nums">
                {formatFiat(receipt.amountUnits, currency)}
              </div>
              <div className="flex items-center justify-center gap-1.5 text-xs text-neutral-500 pt-1">
                <span className="font-mono truncate max-w-[210px]">{receipt.txId}</span>
                <button
                  type="button"
                  onClick={handleCopyTx}
                  aria-label="Copy Tx ID"
                  className="p-1 rounded hover:bg-neutral-200 text-black cursor-pointer"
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
                className="py-3 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-black font-bold text-sm cursor-pointer"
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
                className="py-3 rounded-xl bg-black hover:bg-neutral-800 text-white font-bold text-sm cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
