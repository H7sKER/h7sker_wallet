import { useState, type FormEvent } from 'react';
import { ArrowDown, ArrowLeftRight, CheckCircle2, X } from 'lucide-react';
import type { LegalWalletDoc } from '../types/wallet';
import { convertHHXToLegal } from '../services/walletService';
import { parseReadableError } from '../lib/firebase';
import {
  computePercentAmountString,
  convertHHXToLegalMinor,
  formatHHX,
  formatLegalAmount,
  getOneHHXRate,
  LEGAL_CURRENCIES,
  parseAmountToUnits,
  validateConversionInput,
} from '../utils/walletLogic';
import { playConvertSound, playErrorSound, playTap } from '../utils/sound';
import { HHXSymbol } from './HHXLogo';

interface ConvertModalProps {
  open: boolean;
  uid: string;
  username: string;
  coinBalanceUnits: number;
  legalWallet: LegalWalletDoc;
  onClose: () => void;
  onConverted: () => void;
}

export function ConvertModal({
  open,
  uid,
  username,
  coinBalanceUnits,
  legalWallet,
  onClose,
  onConverted,
}: ConvertModalProps) {
  const [amountRaw, setAmountRaw] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneData, setDoneData] = useState<{ hhxUnits: number; legalMinor: number } | null>(null);

  if (!open) return null;

  const meta = LEGAL_CURRENCIES[legalWallet.currency];
  const parsedUnits = parseAmountToUnits(amountRaw);
  const previewMinor = parsedUnits ? convertHHXToLegalMinor(parsedUnits, legalWallet.currency) : 0;
  const unitRate = getOneHHXRate(legalWallet.currency);

  const resetAndClose = () => {
    setAmountRaw('');
    setError(null);
    setDoneData(null);
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const check = validateConversionInput({
      balanceUnits: coinBalanceUnits,
      amountRaw,
      currency: legalWallet.currency,
    });
    if (!check.ok) {
      playErrorSound();
      setError(check.error);
      return;
    }

    setLoading(true);
    try {
      const res = await convertHHXToLegal({
        uid,
        username,
        amountUnits: check.amountUnits,
        currency: legalWallet.currency,
      });
      playConvertSound();
      setDoneData({ hhxUnits: check.amountUnits, legalMinor: res.legalDeltaMinor });
      onConverted();
    } catch (err) {
      playErrorSound();
      setError(parseReadableError(err, 'Conversion failed.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Convert HHX to Legal Wallet"
      onClick={resetAndClose}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4 safe-top-pad animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white text-black rounded-t-[28px] sm:rounded-[28px] shadow-2xl flex flex-col max-h-[88dvh] overflow-hidden animate-sheet-up"
      >
        <div className="sm:hidden pt-2.5 flex justify-center shrink-0">
          <div className="w-10 h-1 rounded-full bg-neutral-300" />
        </div>
        <div className="shrink-0 px-5 py-4 border-b border-neutral-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-black text-white flex items-center justify-center">
              <ArrowLeftRight className="w-4 h-4" />
            </div>
            <span className="font-display font-extrabold text-base">Convert</span>
          </div>
          <button
            type="button"
            onClick={() => {
              playTap();
              resetAndClose();
            }}
            aria-label="Close"
            className="w-9 h-9 rounded-full bg-neutral-100 hover:bg-neutral-200 active:scale-90 text-black flex items-center justify-center shrink-0 transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 scroll-touch pb-[env(safe-area-inset-bottom)]">
        {doneData ? (
          <div className="p-6 text-center space-y-5">
            <div className="w-16 h-16 rounded-full bg-black text-white flex items-center justify-center mx-auto animate-pop-in">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <div className="space-y-1">
              <div className="font-display text-2xl font-bold tabular-nums">
                +{formatLegalAmount(doneData.legalMinor, legalWallet.currency)}
              </div>
              <div className="font-mono text-xs text-neutral-500 tabular-nums">
                -Ħ {formatHHX(doneData.hhxUnits)} HHX → {legalWallet.currency}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                playTap();
                resetAndClose();
              }}
              className="w-full py-3.5 rounded-xl bg-black hover:bg-neutral-800 text-white font-bold text-sm cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {/* From Coin Wallet */}
            <div className="bg-neutral-100 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-neutral-500">From · HHX Coin</span>
                <span className="font-mono font-semibold text-black tabular-nums">
                  Ħ {formatHHX(coinBalanceUnits)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <HHXSymbol size={22} className="text-black shrink-0" />
                <input
                  type="text"
                  inputMode="decimal"
                  value={amountRaw}
                  onChange={(e) => {
                    setAmountRaw(e.target.value);
                    setError(null);
                  }}
                  placeholder="0.00"
                  autoFocus
                  className="w-full bg-transparent outline-none font-mono text-3xl font-bold text-black placeholder:text-neutral-300 tabular-nums"
                />
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[25, 50, 75, 100].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => {
                      playTap();
                      setAmountRaw(computePercentAmountString(coinBalanceUnits, pct));
                      setError(null);
                    }}
                    className="py-1.5 rounded-lg bg-white hover:bg-black hover:text-white border border-neutral-200 text-xs font-bold transition-colors cursor-pointer"
                  >
                    {pct === 100 ? 'MAX' : `${pct}%`}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-center -my-2 relative z-10">
              <div className="w-9 h-9 rounded-full bg-black text-white flex items-center justify-center border-4 border-white">
                <ArrowDown className="w-4 h-4" />
              </div>
            </div>

            {/* To Legal Wallet */}
            <div className="bg-black text-white rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-neutral-400">
                  To · Legal ({legalWallet.currency})
                </span>
                <span className="font-mono text-neutral-300 tabular-nums">
                  {formatLegalAmount(legalWallet.balanceMinor, legalWallet.currency)}
                </span>
              </div>
              <div className="font-mono text-3xl font-bold tabular-nums">
                {formatLegalAmount(previewMinor, legalWallet.currency)}
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono text-neutral-400 pt-1 border-t border-white/10">
                <span>1 HHX = $0.78 USD</span>
                <span>
                  1 HHX = {meta.symbol}
                  {unitRate.toLocaleString('en-US', {
                    minimumFractionDigits: meta.decimals,
                    maximumFractionDigits: meta.decimals,
                  })}
                </span>
              </div>
            </div>

            {error && (
              <p role="alert" className="text-sm font-medium text-rose-600">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || !parsedUnits || coinBalanceUnits <= 0}
              className="w-full py-3.5 rounded-xl bg-black hover:bg-neutral-800 disabled:opacity-35 text-white font-bold text-sm transition-colors cursor-pointer"
            >
              {loading ? 'Converting...' : `Convert to ${legalWallet.currency}`}
            </button>
          </form>
        )}
        </div>
      </div>
    </div>
  );
}
