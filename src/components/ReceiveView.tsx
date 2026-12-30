import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  CreditCard,
  QrCode,
  Ticket,
  X,
} from 'lucide-react';
import type { PrivateMonoCardDoc } from '../types/wallet';
import { parseReadableError } from '../lib/firebase';
import { chargeMonoCard } from '../services/walletService';
import {
  formatCardNumber,
  formatExpiryInput,
  formatHHX,
  validateMonoChargeInput,
} from '../utils/walletLogic';
import { playErrorSound, playReceiveChime, playTap } from '../utils/sound';
import { HHXSymbol } from './HHXLogo';

interface ReceiveViewProps {
  currentUid: string;
  currentUsername: string;
  ownCard: PrivateMonoCardDoc | null;
  onOpenRedeemModal: () => void;
  onOpenQRModal: () => void;
  onSuccess: () => void;
}

export function ReceiveView({
  currentUid,
  currentUsername,
  ownCard,
  onOpenRedeemModal,
  onOpenQRModal,
  onSuccess,
}: ReceiveViewProps) {
  const [monoSheetOpen, setMonoSheetOpen] = useState(false);

  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [monoAmount, setMonoAmount] = useState('');
  const [monoNote, setMonoNote] = useState('');
  const [monoLoading, setMonoLoading] = useState(false);
  const [monoError, setMonoError] = useState<string | null>(null);
  const [monoSuccess, setMonoSuccess] = useState<{
    cardOwnerUsername: string;
    cardLast4: string;
    amountUnits: number;
    txId: string;
  } | null>(null);

  const handleMonoSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setMonoError(null);
    setMonoSuccess(null);
    const check = validateMonoChargeInput({
      cardNumberRaw: cardNumber,
      expiryRaw: expiry,
      cvvRaw: cvv,
      amountRaw: monoAmount,
      ownCardNumber: ownCard?.cardNumber ?? null,
    });
    if (!check.ok) {
      playErrorSound();
      setMonoError(check.error);
      return;
    }

    setMonoLoading(true);
    try {
      const res = await chargeMonoCard({
        chargerUid: currentUid,
        chargerUsername: currentUsername,
        cardNumber: check.cardNumber,
        expiry: check.expiry,
        cvv: check.cvv,
        amountUnits: check.amountUnits,
        note: monoNote,
      });
      playReceiveChime();
      setMonoSuccess({ ...res, amountUnits: check.amountUnits });
      setCardNumber('');
      setExpiry('');
      setCvv('');
      setMonoAmount('');
      setMonoNote('');
      onSuccess();
    } catch (err) {
      playErrorSound();
      setMonoError(parseReadableError(err, 'Card charge failed.'));
    } finally {
      setMonoLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl font-extrabold text-white tracking-tight">
        Receive
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <button
          type="button"
          onClick={() => {
            playTap();
            onOpenRedeemModal();
          }}
          className="text-left bg-white text-black hover:bg-neutral-100 rounded-3xl p-7 flex flex-col justify-between gap-10 transition-colors cursor-pointer group"
        >
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-black text-white flex items-center justify-center">
              <Ticket className="w-6 h-6" />
            </div>
            <h3 className="font-display text-xl font-extrabold tracking-tight">Redeem Code</h3>
          </div>
          <div className="inline-flex items-center gap-1.5 text-sm font-bold text-black group-hover:translate-x-1 transition-transform">
            H7SK Voucher
            <ArrowRight className="w-4 h-4" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            playTap();
            setMonoError(null);
            setMonoSuccess(null);
            setMonoSheetOpen(true);
          }}
          className="text-left bg-white text-black hover:bg-neutral-100 rounded-3xl p-7 flex flex-col justify-between gap-10 transition-colors cursor-pointer group"
        >
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-black text-white flex items-center justify-center">
              <CreditCard className="w-6 h-6" />
            </div>
            <h3 className="font-display text-xl font-extrabold tracking-tight">Mono Card</h3>
          </div>
          <div className="inline-flex items-center gap-1.5 text-sm font-bold text-black group-hover:translate-x-1 transition-transform">
            Pull HHX
            <ArrowRight className="w-4 h-4" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            playTap();
            onOpenQRModal();
          }}
          className="text-left bg-neutral-950 border border-white/15 hover:border-white/40 text-white rounded-3xl p-7 flex flex-col justify-between gap-10 transition-colors cursor-pointer group"
        >
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-white text-black flex items-center justify-center">
              <QrCode className="w-6 h-6" />
            </div>
            <h3 className="font-display text-xl font-extrabold tracking-tight">QR Code</h3>
          </div>
          <div className="inline-flex items-center gap-1.5 text-sm font-mono font-bold text-neutral-300 group-hover:text-white group-hover:translate-x-1 transition-all">
            @{currentUsername}
            <ArrowRight className="w-4 h-4" />
          </div>
        </button>
      </div>

      {monoSheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mono Card"
          onClick={() => {
            playTap();
            setMonoSheetOpen(false);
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
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-black text-white flex items-center justify-center">
                    <CreditCard className="w-4 h-4" />
                  </div>
                  <h3 className="font-display font-extrabold text-base">Mono Card Load</h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setMonoSheetOpen(false);
                  }}
                  aria-label="Close"
                  className="w-9 h-9 rounded-full bg-neutral-100 hover:bg-neutral-200 active:scale-90 text-black flex items-center justify-center transition-all cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 scroll-touch px-5 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
              {monoSuccess ? (
                <div className="text-center py-4 space-y-4">
                  <div className="w-16 h-16 rounded-full bg-black text-white flex items-center justify-center mx-auto animate-pop-in">
                    <CheckCircle2 className="w-9 h-9" />
                  </div>
                  <div>
                    <div className="font-display text-2xl font-bold tabular-nums">
                      +Ħ {formatHHX(monoSuccess.amountUnits)}
                    </div>
                    <p className="font-mono text-xs text-neutral-500 mt-1">
                      ••{monoSuccess.cardLast4} · @{monoSuccess.cardOwnerUsername}
                    </p>
                  </div>
                  <div className="font-mono text-xs text-neutral-500 bg-neutral-100 rounded-2xl py-2.5 px-3 truncate">
                    {monoSuccess.txId}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playTap();
                      setMonoSuccess(null);
                      setMonoSheetOpen(false);
                    }}
                    className="w-full py-3.5 rounded-2xl bg-black hover:bg-neutral-800 active:scale-[0.98] text-white font-bold text-sm transition-all cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              ) : (
                <form onSubmit={handleMonoSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="mono-pan" className="block text-xs font-bold text-neutral-600 mb-1.5">
                      Card number
                    </label>
                    <input
                      id="mono-pan"
                      type="text"
                      inputMode="numeric"
                      value={cardNumber}
                      onChange={(e) => {
                        setCardNumber(formatCardNumber(e.target.value));
                        setMonoError(null);
                      }}
                      placeholder="4756 •••• •••• ••••"
                      maxLength={19}
                      required
                      className="w-full px-4 py-3 rounded-2xl bg-neutral-100 text-black placeholder:text-neutral-400 border-2 border-transparent focus:border-black focus:bg-white outline-none font-mono text-base font-bold tracking-wider tabular-nums"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="mono-expiry" className="block text-xs font-bold text-neutral-600 mb-1.5">
                        Expiry
                      </label>
                      <input
                        id="mono-expiry"
                        type="text"
                        inputMode="numeric"
                        value={expiry}
                        onChange={(e) => {
                          setExpiry(formatExpiryInput(e.target.value));
                          setMonoError(null);
                        }}
                        placeholder="MM/YY"
                        maxLength={5}
                        required
                        className="w-full px-4 py-3 rounded-2xl bg-neutral-100 text-black placeholder:text-neutral-400 border-2 border-transparent focus:border-black focus:bg-white outline-none font-mono text-base font-bold tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="mono-cvv" className="block text-xs font-bold text-neutral-600 mb-1.5">
                        CVV
                      </label>
                      <input
                        id="mono-cvv"
                        type="password"
                        inputMode="numeric"
                        value={cvv}
                        onChange={(e) => {
                          setCvv(e.target.value.replace(/\D/g, '').slice(0, 3));
                          setMonoError(null);
                        }}
                        placeholder="•••"
                        maxLength={3}
                        required
                        className="w-full px-4 py-3 rounded-2xl bg-neutral-100 text-black placeholder:text-neutral-400 border-2 border-transparent focus:border-black focus:bg-white outline-none font-mono text-base font-bold tabular-nums"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="mono-amount" className="block text-xs font-bold text-neutral-600 mb-1.5">
                      Amount
                    </label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-black">
                        <HHXSymbol size={17} />
                      </span>
                      <input
                        id="mono-amount"
                        type="text"
                        inputMode="decimal"
                        value={monoAmount}
                        onChange={(e) => {
                          setMonoAmount(e.target.value.replace(/[^0-9.]/g, ''));
                          setMonoError(null);
                        }}
                        placeholder="0.00"
                        required
                        className="w-full pl-11 pr-14 py-3 rounded-2xl bg-neutral-100 text-black font-mono text-lg font-bold tabular-nums outline-none border-2 border-transparent focus:border-black focus:bg-white"
                      />
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 font-mono text-xs font-bold text-neutral-400">
                        HHX
                      </span>
                    </div>
                  </div>

                  <input
                    id="mono-note"
                    type="text"
                    maxLength={160}
                    value={monoNote}
                    onChange={(e) => setMonoNote(e.target.value)}
                    placeholder="Note (optional)"
                    aria-label="Note"
                    className="w-full px-4 py-3 rounded-2xl bg-neutral-100 text-black text-sm outline-none border-2 border-transparent focus:border-black focus:bg-white"
                  />

                  {monoError && (
                    <p role="alert" className="text-sm font-semibold text-rose-600">
                      {monoError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={monoLoading}
                    className="w-full py-3.5 rounded-2xl bg-black hover:bg-neutral-800 active:scale-[0.98] disabled:opacity-50 text-white font-bold text-sm transition-all cursor-pointer"
                  >
                    {monoLoading ? 'Authorizing...' : 'Load HHX'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
