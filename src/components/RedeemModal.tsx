import { useState, type ClipboardEvent, type FormEvent } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Gift,
  ShieldCheck,
  Ticket,
  X,
} from 'lucide-react';
import type { RedeemCodeDoc } from '../types/wallet';
import { parseReadableError } from '../lib/firebase';
import { previewRedeemCode, redeemHHXCode } from '../services/walletService';
import {
  formatFiat,
  formatHHX,
  formatRedeemCodeInput,
  isValidRedeemCode,
  type DisplayCurrency,
} from '../utils/walletLogic';
import { playErrorSound, playRedeemSound, playSuccessSound, playTap } from '../utils/sound';
import { HHXCoinBadge, HHXSymbol } from './HHXLogo';

interface RedeemModalProps {
  open: boolean;
  uid: string;
  username: string;
  email: string;
  currentBalanceUnits: number;
  currency: DisplayCurrency;
  onClose: () => void;
  onRedeemed: () => void;
}

type RedeemStep = 'enter' | 'confirm' | 'success';

const CONFETTI_PIECES = [
  { left: '12%', color: '#000000', delay: '0ms' },
  { left: '24%', color: '#737373', delay: '70ms' },
  { left: '36%', color: '#000000', delay: '40ms' },
  { left: '48%', color: '#A3A3A3', delay: '120ms' },
  { left: '62%', color: '#10B981', delay: '30ms' },
  { left: '74%', color: '#000000', delay: '90ms' },
  { left: '86%', color: '#525252', delay: '60ms' },
  { left: '18%', color: '#10B981', delay: '140ms' },
  { left: '54%', color: '#000000', delay: '100ms' },
  { left: '80%', color: '#737373', delay: '150ms' },
];

/** Play Store-style Redeem Code Sheet in pure Black & White with smart paste & always-visible Redeem button. */
export function RedeemModal({
  open,
  uid,
  username,
  email,
  currentBalanceUnits,
  currency,
  onClose,
  onRedeemed,
}: RedeemModalProps) {
  const [step, setStep] = useState<RedeemStep>('enter');
  const [codeInput, setCodeInput] = useState('');
  const [preview, setPreview] = useState<RedeemCodeDoc | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultTxId, setResultTxId] = useState('');
  const [newBalanceUnits, setNewBalanceUnits] = useState(currentBalanceUnits);
  const [copiedTx, setCopiedTx] = useState(false);

  if (!open) return null;

  const formattedCode = formatRedeemCodeInput(codeInput);
  const codeReady = isValidRedeemCode(formattedCode);

  const resetAndClose = () => {
    setStep('enter');
    setCodeInput('');
    setPreview(null);
    setError(null);
    setResultTxId('');
    setCopiedTx(false);
    onClose();
  };

  const applyRawCode = (raw: string) => {
    const formatted = formatRedeemCodeInput(raw);
    setCodeInput(formatted);
    setError(null);
    return formatted;
  };

  const handlePasteButton = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        playTap();
        const formatted = applyRawCode(text);
        if (!isValidRedeemCode(formatted)) {
          setError('Pasted text does not match H7SK-XXXX-XXXX-XXXX.');
        }
      } else {
        setError('Clipboard is empty.');
      }
    } catch {
      playErrorSound();
      setError('Long-press inside the box to paste your code.');
    }
  };

  const handleInputPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData?.getData('text') ?? '';
    if (!pasted) return;
    e.preventDefault();
    playTap();
    applyRawCode(pasted);
  };

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = formatRedeemCodeInput(codeInput);
    setCodeInput(cleaned);
    if (!isValidRedeemCode(cleaned)) {
      playErrorSound();
      setError('Enter a full code formatted as H7SK-XXXX-XXXX-XXXX.');
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const found = await previewRedeemCode(cleaned);
      playSuccessSound();
      setPreview(found);
      setStep('confirm');
    } catch (err) {
      playErrorSound();
      setError(parseReadableError(err, 'Invalid code.'));
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmClaim = async () => {
    if (!preview) return;
    setError(null);
    setLoading(true);
    try {
      const res = await redeemHHXCode({
        uid,
        username,
        rawCode: preview.code,
      });
      playRedeemSound();
      setResultTxId(res.txId);
      setNewBalanceUnits(currentBalanceUnits + res.amountUnits);
      setStep('success');
      onRedeemed();
    } catch (err) {
      playErrorSound();
      setError(parseReadableError(err, 'Redeem failed.'));
      setStep('enter');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyTx = async () => {
    try {
      await navigator.clipboard.writeText(resultTxId);
      playTap();
      setCopiedTx(true);
      setTimeout(() => setCopiedTx(false), 1800);
    } catch {
      // Ignore
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Redeem Code"
      onClick={resetAndClose}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4 safe-top-pad animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md bg-white text-black rounded-t-[28px] sm:rounded-[28px] shadow-2xl flex flex-col max-h-[88dvh] overflow-hidden animate-sheet-up"
      >
        <div className="sm:hidden pt-2.5 flex justify-center shrink-0">
          <div className="w-10 h-1 rounded-full bg-neutral-300" />
        </div>
        <div className="shrink-0 px-5 py-4 border-b border-neutral-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-black text-white flex items-center justify-center">
              <Ticket className="w-4 h-4" />
            </div>
            <span className="font-display font-extrabold text-base">Redeem</span>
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
        {step === 'enter' && (
          <form onSubmit={handleVerify} className="p-6 space-y-4">
            <div className="bg-black text-white rounded-2xl p-5 flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <div className="text-[11px] font-medium text-neutral-400 uppercase tracking-wider">
                  H7SKER Voucher
                </div>
                <div className="font-display font-bold text-lg tracking-tight">Claim HHX</div>
              </div>
              <div className="w-12 h-12 rounded-xl bg-white text-black flex items-center justify-center shrink-0">
                <Gift className="w-6 h-6" />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="modal-redeem-input" className="text-xs font-semibold text-neutral-600">
                  Voucher code
                </label>
                <div className="flex items-center gap-2.5">
                  {codeInput && (
                    <button
                      type="button"
                      onClick={() => {
                        playTap();
                        setCodeInput('');
                        setError(null);
                      }}
                      className="text-xs font-bold text-neutral-400 hover:text-black cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handlePasteButton}
                    className="inline-flex items-center gap-1 text-xs font-bold text-black hover:text-neutral-600 cursor-pointer"
                  >
                    <ClipboardPaste className="w-3.5 h-3.5" />
                    Paste
                  </button>
                </div>
              </div>
              <input
                id="modal-redeem-input"
                type="text"
                value={codeInput}
                onChange={(e) => applyRawCode(e.target.value)}
                onPaste={handleInputPaste}
                placeholder="H7SK-XXXX-XXXX-XXXX"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="characters"
                spellCheck={false}
                autoFocus
                className={`w-full px-4 py-4 rounded-xl bg-neutral-100 text-black placeholder:text-neutral-400 border-2 outline-none font-mono text-base sm:text-lg font-bold tracking-[0.1em] text-center uppercase transition-colors ${
                  codeReady
                    ? 'border-emerald-500 bg-white'
                    : 'border-transparent focus:border-black focus:bg-white'
                }`}
              />
              {codeReady && (
                <div className="flex items-center justify-center gap-1 text-[11px] font-mono font-bold text-emerald-600">
                  <Check className="w-3.5 h-3.5" />
                  Valid code
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 text-xs text-neutral-600 bg-neutral-100 rounded-xl px-3.5 py-2.5">
              <ShieldCheck className="w-4 h-4 text-black shrink-0" />
              <span className="truncate">
                <strong className="text-black font-mono">@{username}</strong> · {email}
              </span>
            </div>

            {error && (
              <p role="alert" className="text-sm font-medium text-rose-600">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className={`w-full py-3.5 px-5 rounded-xl font-bold text-sm transition-all cursor-pointer active:scale-[0.98] ${
                codeReady
                  ? 'bg-black hover:bg-neutral-800 text-white shadow-lg shadow-black/20'
                  : 'bg-neutral-900 hover:bg-black text-white/90'
              } disabled:opacity-50`}
            >
              {loading ? 'Verifying...' : 'Redeem Code'}
            </button>
          </form>
        )}

        {step === 'confirm' && preview && (
          <div className="p-6 space-y-6">
            <div className="text-center space-y-2">
              <div className="flex justify-center">
                <HHXCoinBadge size={54} variant="dark" />
              </div>
              <h3 className="font-display text-xl font-bold tracking-tight">Confirm account</h3>
            </div>

            <div className="bg-neutral-100 rounded-2xl p-5 text-center space-y-1">
              <div className="text-xs font-medium text-neutral-500">
                {preview.note || 'HHX Voucher'}
              </div>
              <div className="inline-flex items-center gap-1.5 font-mono text-3xl font-bold text-black tabular-nums">
                <HHXSymbol size={24} />
                {formatHHX(preview.amountUnits)}
              </div>
              <div className="text-xs font-semibold text-neutral-500 tabular-nums">
                HHX · {formatFiat(preview.amountUnits, currency)}
              </div>
            </div>

            <dl className="divide-y divide-neutral-200 text-sm">
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-neutral-500">Code</dt>
                <dd className="font-mono font-semibold text-black">{preview.code}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-neutral-500">Account</dt>
                <dd className="font-mono font-semibold text-black">@{username}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-neutral-500">New balance</dt>
                <dd className="font-mono font-bold text-emerald-600 tabular-nums">
                  Ħ {formatHHX(currentBalanceUnits + preview.amountUnits)}
                </dd>
              </div>
            </dl>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  playTap();
                  setStep('enter');
                }}
                disabled={loading}
                className="py-3 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-black font-semibold text-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmClaim}
                disabled={loading}
                className="py-3 rounded-xl bg-black hover:bg-neutral-800 disabled:opacity-50 text-white font-bold text-sm cursor-pointer active:scale-[0.98]"
              >
                {loading ? 'Adding...' : 'Confirm'}
              </button>
            </div>
          </div>
        )}

        {step === 'success' && preview && (
          <div className="relative p-6 pb-7 text-center space-y-5 overflow-hidden">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-40 overflow-hidden" aria-hidden="true">
              {CONFETTI_PIECES.map((c, idx) => (
                <span
                  key={idx}
                  className="absolute top-0 w-2 h-3 rounded-xs animate-confetti"
                  style={{
                    left: c.left,
                    backgroundColor: c.color,
                    animationDelay: c.delay,
                  }}
                />
              ))}
            </div>

            <div className="relative z-10 w-16 h-16 rounded-full bg-black text-white flex items-center justify-center mx-auto animate-pop-in">
              <CheckCircle2 className="w-9 h-9" />
            </div>

            <div className="relative z-10 space-y-1">
              <h3 className="font-display text-2xl font-bold tracking-tight text-black">
                +Ħ {formatHHX(preview.amountUnits)}
              </h3>
              <p className="text-sm font-mono text-neutral-500">@{username}</p>
            </div>

            <div className="relative z-10 bg-neutral-100 rounded-2xl p-4 space-y-1">
              <div className="text-xs font-medium text-neutral-500">Balance</div>
              <div className="font-mono text-2xl font-bold text-black tabular-nums">
                Ħ {formatHHX(newBalanceUnits)} HHX
              </div>
              <div className="text-xs text-neutral-500 tabular-nums">
                {formatFiat(newBalanceUnits, currency)}
              </div>
            </div>

            <div className="relative z-10 flex items-center justify-center gap-2 text-xs text-neutral-500">
              <span className="font-mono truncate max-w-[230px]">{resultTxId}</span>
              <button
                type="button"
                onClick={handleCopyTx}
                aria-label="Copy transaction ID"
                className="p-1 rounded hover:bg-neutral-100 text-black cursor-pointer"
              >
                {copiedTx ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                playTap();
                resetAndClose();
              }}
              className="relative z-10 w-full py-3.5 rounded-xl bg-black hover:bg-neutral-800 text-white font-bold text-sm cursor-pointer"
            >
              Done
            </button>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
