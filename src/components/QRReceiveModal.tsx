import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, QrCode, X } from 'lucide-react';
import { maskCardNumber } from '../utils/walletLogic';
import { playTap } from '../utils/sound';

interface QRReceiveModalProps {
  open: boolean;
  username: string;
  displayName: string;
  cardNumber?: string;
  onClose: () => void;
}

export function QRReceiveModal({
  open,
  username,
  displayName,
  cardNumber,
  onClose,
}: QRReceiveModalProps) {
  const [copied, setCopied] = useState<'handle' | 'link' | null>(null);
  const [reqAmount, setReqAmount] = useState('');
  const [reqNote, setReqNote] = useState('');

  if (!open) return null;

  const cleanAmount = reqAmount.trim();
  const validAmount = /^\d+(\.\d{1,2})?$/.test(cleanAmount) && Number(cleanAmount) > 0 ? cleanAmount : '';
  const params = new URLSearchParams();
  if (validAmount) params.set('amount', validAmount);
  if (reqNote.trim()) params.set('note', reqNote.trim().slice(0, 80));
  const queryStr = params.toString();
  const qrPayload = `h7sker://pay/@${username}${queryStr ? `?${queryStr}` : ''}`;

  const handleCopy = async (text: string, which: 'handle' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      playTap();
      setCopied(which);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      // Ignore
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Receive QR"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-sm p-0 sm:p-4 safe-top-pad"
    >
      <div className="w-full max-w-sm bg-white text-black rounded-t-3xl sm:rounded-3xl p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] space-y-4 animate-sheet-up max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <QrCode className="w-5 h-5" />
            <h2 className="font-display text-lg font-bold">Receive QR</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              playTap();
              onClose();
            }}
            aria-label="Close"
            className="p-2 -mr-2 rounded-lg text-neutral-500 hover:text-black hover:bg-neutral-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="bg-neutral-100 rounded-2xl p-5 flex flex-col items-center gap-3">
          <div className="bg-white p-3.5 rounded-2xl border border-neutral-200 shadow-xs">
            <QRCodeSVG
              value={qrPayload}
              size={180}
              bgColor="#FFFFFF"
              fgColor="#000000"
              level="M"
            />
          </div>
          <div className="text-center">
            <div className="font-display font-bold text-base text-black">{displayName}</div>
            <div className="font-mono text-sm font-semibold text-neutral-600">@{username}</div>
            {validAmount && (
              <div className="font-mono text-xs font-bold text-emerald-700 mt-1">
                Requesting Ħ {Number(validAmount).toFixed(2)} HHX
              </div>
            )}
            {cardNumber && (
              <div className="font-mono text-[11px] text-neutral-500 mt-1">
                MONO {maskCardNumber(cardNumber)}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <input
            type="text"
            inputMode="decimal"
            value={reqAmount}
            onChange={(e) => setReqAmount(e.target.value.replace(/[^0-9.]/g, ''))}
            placeholder="Amount (opt)"
            aria-label="Requested HHX amount"
            className="px-3 py-2.5 rounded-xl bg-neutral-100 text-black placeholder:text-neutral-400 border-2 border-transparent focus:border-black focus:bg-white outline-none font-mono text-xs font-bold"
          />
          <input
            type="text"
            maxLength={80}
            value={reqNote}
            onChange={(e) => setReqNote(e.target.value)}
            placeholder="Note (opt)"
            aria-label="Payment note"
            className="px-3 py-2.5 rounded-xl bg-neutral-100 text-black placeholder:text-neutral-400 border-2 border-transparent focus:border-black focus:bg-white outline-none text-xs"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => handleCopy(`@${username}`, 'handle')}
            className="inline-flex items-center justify-center gap-1.5 py-3 rounded-xl bg-black hover:bg-neutral-800 active:scale-[0.98] text-white text-xs font-bold transition-all cursor-pointer"
          >
            {copied === 'handle' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            {copied === 'handle' ? 'Copied' : 'Copy @handle'}
          </button>
          <button
            type="button"
            onClick={() => handleCopy(qrPayload, 'link')}
            className="inline-flex items-center justify-center gap-1.5 py-3 rounded-xl bg-neutral-100 hover:bg-neutral-200 active:scale-[0.98] text-black text-xs font-bold transition-all cursor-pointer"
          >
            {copied === 'link' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            {copied === 'link' ? 'Copied' : 'Copy QR URI'}
          </button>
        </div>
      </div>
    </div>
  );
}
