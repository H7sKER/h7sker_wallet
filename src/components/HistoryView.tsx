import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  Copy,
  CreditCard,
  Landmark,
  Search,
  Ticket,
  X,
} from 'lucide-react';
import type { TransactionDoc } from '../types/wallet';
import { formatFiat, formatHHX, formatTimestamp, type DisplayCurrency } from '../utils/walletLogic';
import { playTap } from '../utils/sound';
import { HHXSymbol } from './HHXLogo';

interface HistoryViewProps {
  currentUid: string;
  transactions: TransactionDoc[];
  currency: DisplayCurrency;
  loading: boolean;
}

type HistoryFilter = 'all' | 'sent' | 'received' | 'redeem' | 'mono' | 'convert';

export function HistoryView({ currentUid, transactions, currency, loading }: HistoryViewProps) {
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [search, setSearch] = useState('');
  const [selectedTx, setSelectedTx] = useState<TransactionDoc | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      const isConvert = tx.type === 'convert';
      const isIncoming = !isConvert && tx.recipientUid === currentUid;
      if (filter === 'sent' && (isIncoming || isConvert)) return false;
      if (filter === 'received' && !isIncoming) return false;
      if (filter === 'redeem' && tx.type !== 'redeem') return false;
      if (filter === 'mono' && tx.type !== 'mono_charge' && tx.type !== 'mono_pay') return false;
      if (filter === 'convert' && !isConvert && tx.type !== 'legal_transfer') return false;
      if (!q) return true;
      return (
        tx.txId.toLowerCase().includes(q) ||
        tx.senderUsername.toLowerCase().includes(q) ||
        tx.recipientUsername.toLowerCase().includes(q) ||
        tx.note.toLowerCase().includes(q) ||
        tx.redeemCode.toLowerCase().includes(q)
      );
    });
  }, [transactions, currentUid, filter, search]);

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      playTap();
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Ignore
    }
  };

  const getTypeLabel = (tx: TransactionDoc, isIncoming: boolean): string => {
    if (tx.type === 'redeem') return 'Redeem';
    if (tx.type === 'convert') return 'Convert';
    if (tx.type === 'legal_transfer') return isIncoming ? 'Legal Received' : 'Legal Sent';
    if (tx.type === 'mono_pay') return isIncoming ? 'Mono Paid In' : 'Mono Pay';
    if (tx.type === 'mono_charge') return isIncoming ? 'Mono Load' : 'Mono Charge';
    if (tx.type === 'admin_credit') return 'Credit';
    if (tx.type === 'admin_debit') return 'Debit';
    return isIncoming ? 'Received' : 'Sent';
  };

  return (
    <div className="bg-white text-black rounded-3xl p-6 sm:p-8 space-y-6 animate-fade-up">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h2 className="font-display text-2xl font-extrabold tracking-tight">Ledger</h2>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search"
            aria-label="Search transactions"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-neutral-100 text-black placeholder:text-neutral-400 outline-none border-2 border-transparent focus:border-black focus:bg-white text-sm transition-colors"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1 p-1 bg-neutral-100 rounded-xl w-fit">
        {(
          [
            ['all', 'All'],
            ['received', 'In'],
            ['sent', 'Out'],
            ['redeem', 'Redeem'],
            ['convert', 'Convert'],
            ['mono', 'Mono'],
          ] as [HistoryFilter, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              playTap();
              setFilter(key);
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
              filter === key ? 'bg-black text-white' : 'text-neutral-500 hover:text-black'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3 py-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-14 rounded-xl bg-neutral-100 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-16 text-center border-t border-neutral-100 font-mono text-xs text-neutral-400">
          No records
        </div>
      ) : (
        <div className="divide-y divide-neutral-100 border-t border-neutral-100">
          {filtered.map((tx) => {
            const isConvert = tx.type === 'convert';
            const isIncoming = !isConvert && tx.recipientUid === currentUid;
            const label = getTypeLabel(tx, isIncoming);
            const counterparty = isConvert
              ? tx.recipientUsername
              : isIncoming
                ? tx.type === 'redeem'
                  ? tx.redeemCode
                  : `@${tx.senderUsername}`
                : `@${tx.recipientUsername}`;

            return (
              <button
                key={tx.txId}
                type="button"
                onClick={() => {
                  playTap();
                  setSelectedTx(tx);
                }}
                className="w-full py-4 flex items-center justify-between gap-4 hover:bg-neutral-50 -mx-2 px-2 rounded-xl transition-colors text-left cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-neutral-100 text-black flex items-center justify-center shrink-0">
                    {tx.type === 'redeem' ? (
                      <Ticket className="w-4 h-4" />
                    ) : isConvert ? (
                      <ArrowLeftRight className="w-4 h-4" />
                    ) : tx.type === 'legal_transfer' ? (
                      <Landmark className="w-4 h-4" />
                    ) : tx.type === 'mono_charge' || tx.type === 'mono_pay' ? (
                      <CreditCard className="w-4 h-4" />
                    ) : isIncoming ? (
                      <ArrowDownLeft className="w-4 h-4" />
                    ) : (
                      <ArrowUpRight className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-black truncate">
                      {label} · <span className="font-mono font-semibold text-neutral-600">{counterparty}</span>
                    </div>
                    <div className="text-[11px] font-mono text-neutral-400 truncate mt-0.5">
                      {tx.note || (tx.cardLast4 ? `••${tx.cardLast4}` : '')} {tx.note || tx.cardLast4 ? '· ' : ''}
                      {formatTimestamp(tx.createdAt)}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div
                    className={`inline-flex items-center gap-1 font-mono text-sm font-bold tabular-nums ${
                      isConvert ? 'text-black' : isIncoming ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {isConvert ? '⇄ ' : isIncoming ? '+' : '-'}
                    <HHXSymbol size={13} />
                    {formatHHX(tx.amountUnits)}
                  </div>
                  <div className="text-[11px] font-mono text-neutral-400 tabular-nums">
                    {formatFiat(tx.amountUnits, currency)}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {selectedTx && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Receipt"
          onClick={() => {
            playTap();
            setSelectedTx(null);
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
                <h3 className="font-display text-base font-extrabold">Receipt</h3>
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setSelectedTx(null);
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
                <div className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                  {getTypeLabel(selectedTx, selectedTx.type !== 'convert' && selectedTx.recipientUid === currentUid)}
                </div>
                <div
                  className={`inline-flex items-center gap-1.5 font-mono text-3xl font-bold tabular-nums ${
                    selectedTx.type === 'convert'
                      ? 'text-black'
                      : selectedTx.recipientUid === currentUid
                        ? 'text-emerald-600'
                        : 'text-rose-600'
                  }`}
                >
                  {selectedTx.type === 'convert' ? '⇄ ' : selectedTx.recipientUid === currentUid ? '+' : '-'}
                  <HHXSymbol size={22} />
                  {formatHHX(selectedTx.amountUnits)}
                </div>
                <div className="font-mono text-xs text-neutral-500 tabular-nums">
                  {formatFiat(selectedTx.amountUnits, currency)}
                </div>
              </div>

              <dl className="divide-y divide-neutral-200 text-sm">
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-neutral-500">From</dt>
                  <dd className="font-mono font-bold text-black">@{selectedTx.senderUsername}</dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-neutral-500">To</dt>
                  <dd className="font-mono font-bold text-black">@{selectedTx.recipientUsername}</dd>
                </div>
                {selectedTx.redeemCode && (
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-neutral-500">Code</dt>
                    <dd className="font-mono font-bold text-black">{selectedTx.redeemCode}</dd>
                  </div>
                )}
                {selectedTx.cardLast4 && (
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-neutral-500">Mono</dt>
                    <dd className="font-mono font-bold text-black">•••• {selectedTx.cardLast4}</dd>
                  </div>
                )}
                {selectedTx.note && (
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-neutral-500">Note</dt>
                    <dd className="text-right font-medium text-black max-w-[210px]">{selectedTx.note}</dd>
                  </div>
                )}
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-neutral-500">Time</dt>
                  <dd className="font-mono text-xs font-medium text-black">{formatTimestamp(selectedTx.createdAt)}</dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-neutral-500">Tx ID</dt>
                  <dd className="flex items-center gap-1.5 min-w-0">
                    <span className="font-mono text-xs text-black truncate max-w-[180px]">
                      {selectedTx.txId}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(selectedTx.txId)}
                      aria-label="Copy Tx ID"
                      className="w-7 h-7 rounded-full hover:bg-neutral-100 active:scale-90 text-black flex items-center justify-center shrink-0 transition-all cursor-pointer"
                    >
                      {copiedId ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
