import { useState } from 'react';
import { Check, Copy, Eye, EyeOff, Lock, RotateCw, Wifi } from 'lucide-react';
import { formatCardNumber, maskCardNumber } from '../utils/walletLogic';
import { playCardSound, playTap } from '../utils/sound';
import { HHXSymbol } from './HHXLogo';

interface MonoVirtualCardProps {
  cardNumber: string;
  holderName: string;
  holderUsername: string;
  expiry: string;
  cvv: string;
  frozen?: boolean;
  preview?: boolean;
  revealDefault?: boolean;
  variant?: 'obsidian' | 'pearl';
}

export function MonoVirtualCard({
  cardNumber,
  holderName,
  holderUsername,
  expiry,
  cvv,
  frozen = false,
  preview = false,
  revealDefault = false,
  variant = 'obsidian',
}: MonoVirtualCardProps) {
  const [revealed, setRevealed] = useState(revealDefault);
  const [flipped, setFlipped] = useState(false);
  const [copiedField, setCopiedField] = useState<'pan' | 'all' | null>(null);

  const handleCopy = async (text: string, field: 'pan' | 'all') => {
    try {
      await navigator.clipboard.writeText(text);
      playTap();
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const displayPan = revealed ? formatCardNumber(cardNumber) : maskCardNumber(cardNumber);
  const isObsidian = variant === 'obsidian';

  return (
    <div className="w-full max-w-[420px] select-none">
      <div
        className="relative w-full aspect-[1.586/1] rounded-2xl transition-transform duration-300"
        style={{ perspective: '1200px' }}
      >
        <div
          className="relative w-full h-full transition-transform duration-500"
          style={{
            transformStyle: 'preserve-3d',
            transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
          }}
        >
          {/* Front Face */}
          <div
            className={`absolute inset-0 rounded-2xl p-4 sm:p-6 flex flex-col justify-between overflow-hidden ${
              isObsidian
                ? 'bg-gradient-to-br from-neutral-900 via-black to-neutral-950 text-white border border-white/15 shadow-2xl shadow-black/50'
                : 'bg-gradient-to-br from-white via-neutral-50 to-neutral-200 text-black border border-neutral-300 shadow-xl shadow-black/15'
            }`}
            style={{ backfaceVisibility: 'hidden' }}
          >
            {/* Monochrome brushed metallic highlights */}
            <div
              className={`pointer-events-none absolute -top-24 -right-20 w-72 h-72 rounded-full blur-3xl ${
                isObsidian ? 'bg-white/[0.08]' : 'bg-black/[0.05]'
              }`}
            />
            <div
              className={`pointer-events-none absolute -bottom-24 -left-12 w-56 h-56 rounded-full blur-3xl ${
                isObsidian ? 'bg-white/[0.04]' : 'bg-white'
              }`}
            />

            {/* Header Row */}
            <div className="relative z-10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 ${
                    isObsidian ? 'bg-white text-black' : 'bg-black text-white'
                  }`}
                >
                  <HHXSymbol size={14} />
                </div>
                <span className="font-display font-bold text-sm sm:text-base tracking-tight truncate">
                  H7SKER MONO
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {frozen && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-400 whitespace-nowrap">
                    <Lock className="w-3.5 h-3.5" />
                    Frozen
                  </span>
                )}
                <Wifi
                  className={`w-4 h-4 rotate-90 ${isObsidian ? 'text-white/55' : 'text-neutral-500'}`}
                />
              </div>
            </div>

            {/* Brushed Silver EMV Chip + Card Number */}
            <div className="relative z-10 flex flex-col gap-2 sm:gap-3.5">
              <div className="flex items-center justify-between gap-2">
                <svg
                  className="w-8 h-6 sm:w-[42px] sm:h-[30px] shrink-0"
                  viewBox="0 0 42 30"
                  fill="none"
                  aria-hidden="true"
                >
                  <rect
                    x="0.75"
                    y="0.75"
                    width="40.5"
                    height="28.5"
                    rx="5"
                    fill={isObsidian ? '#E5E5E5' : '#D4D4D4'}
                    stroke={isObsidian ? '#A3A3A3' : '#737373'}
                    strokeWidth="1.2"
                  />
                  <path
                    d="M14 1V29M28 1V29M1 10.5H14M28 10.5H41M1 19.5H14M28 19.5H41M14 15H28"
                    stroke={isObsidian ? '#525252' : '#404040'}
                    strokeWidth="1.1"
                  />
                </svg>
                <span
                  className={`text-[10px] sm:text-[11px] font-semibold tracking-[0.14em] uppercase whitespace-nowrap ${
                    isObsidian ? 'text-white/45' : 'text-neutral-500'
                  }`}
                >
                  Virtual Debit
                </span>
              </div>

              <div className="font-mono text-[15px] sm:text-[21px] font-semibold tracking-[0.08em] sm:tracking-[0.14em] tabular-nums whitespace-nowrap">
                {displayPan}
              </div>
            </div>

            {/* Footer Row */}
            <div className="relative z-10 flex items-end justify-between gap-3">
              <div className="min-w-0">
                <div
                  className={`text-[9px] sm:text-[10px] tracking-[0.12em] uppercase mb-0.5 ${
                    isObsidian ? 'text-white/40' : 'text-neutral-500'
                  }`}
                >
                  Holder
                </div>
                <div className="font-display font-semibold text-xs sm:text-sm truncate">
                  {holderName}{' '}
                  <span className={isObsidian ? 'text-white/50 font-normal' : 'text-neutral-500 font-normal'}>
                    @{holderUsername}
                  </span>
                </div>
              </div>
              <div className="flex items-end gap-3.5 sm:gap-5 shrink-0">
                <div>
                  <div
                    className={`text-[9px] sm:text-[10px] tracking-[0.12em] uppercase mb-0.5 ${
                      isObsidian ? 'text-white/40' : 'text-neutral-500'
                    }`}
                  >
                    Valid
                  </div>
                  <div className="font-mono text-xs sm:text-sm font-semibold tabular-nums whitespace-nowrap">
                    {revealed ? expiry : '••/••'}
                  </div>
                </div>
                <div>
                  <div
                    className={`text-[9px] sm:text-[10px] tracking-[0.12em] uppercase mb-0.5 ${
                      isObsidian ? 'text-white/40' : 'text-neutral-500'
                    }`}
                  >
                    CVV
                  </div>
                  <div className="font-mono text-xs sm:text-sm font-semibold tabular-nums whitespace-nowrap">
                    {revealed ? cvv : '•••'}
                  </div>
                </div>
              </div>
            </div>

            {frozen && (
              <div className="pointer-events-none absolute inset-0 bg-black/60 backdrop-blur-[1px]" />
            )}
          </div>

          {/* Back Face */}
          <div
            className="absolute inset-0 rounded-2xl bg-neutral-950 text-white border border-white/15 flex flex-col justify-between overflow-hidden"
            style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
          >
            <div className="w-full h-11 bg-black mt-6 border-y border-white/10" />
            <div className="px-6 flex items-center gap-3">
              <div className="flex-1 h-10 rounded-lg bg-neutral-100 text-black flex items-center justify-end px-3 font-mono text-sm italic tracking-wider">
                {holderName}
              </div>
              <div className="w-16 h-10 rounded-lg bg-white text-black flex items-center justify-center font-mono text-sm font-bold tabular-nums">
                {revealed ? cvv : '•••'}
              </div>
            </div>
            <div className="px-6 pb-5 flex items-end justify-between text-[11px] text-white/45">
              <span className="font-mono tracking-wider">BIN 4756 · HHX</span>
              <span className="font-mono font-bold text-white/85 tracking-widest">MONO</span>
            </div>
          </div>
        </div>
      </div>

      {!preview && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              playCardSound();
              setRevealed((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-neutral-100 hover:bg-neutral-200 text-black transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {revealed ? 'Hide' : 'Reveal'}
          </button>

          <button
            type="button"
            onClick={() => {
              playCardSound();
              setFlipped((f) => !f);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-neutral-100 hover:bg-neutral-200 text-black transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
            {flipped ? 'Front' : 'Flip'}
          </button>

          <button
            type="button"
            onClick={() => handleCopy(cardNumber, 'pan')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-neutral-100 hover:bg-neutral-200 text-black transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedField === 'pan' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedField === 'pan' ? 'Copied' : 'PAN'}
          </button>

          <button
            type="button"
            onClick={() =>
              handleCopy(
                `Mono Card: ${formatCardNumber(cardNumber)}\nExpiry: ${expiry}\nCVV: ${cvv}`,
                'all'
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-black hover:bg-neutral-800 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedField === 'all' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedField === 'all' ? 'Copied' : 'Copy all'}
          </button>
        </div>
      )}
    </div>
  );
}
