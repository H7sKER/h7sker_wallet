import { useState, type FormEvent } from 'react';
import { Lock, RefreshCw, SlidersHorizontal, Unlock } from 'lucide-react';
import type { PrivateMonoCardDoc } from '../types/wallet';
import { parseReadableError } from '../lib/firebase';
import {
  regenerateMonoCardCVV,
  toggleMonoCardFreeze,
  updateMonoCardLimit,
} from '../services/walletService';
import { formatHHX, parseAmountToUnits } from '../utils/walletLogic';
import { playCardSound, playErrorSound, playSuccessSound, playTap } from '../utils/sound';
import { MonoVirtualCard } from './MonoVirtualCard';

interface CardViewProps {
  uid: string;
  username: string;
  card: PrivateMonoCardDoc | null;
  onCardUpdated: () => void;
}

export function CardView({ uid, username, card, onCardUpdated }: CardViewProps) {
  const [variant, setVariant] = useState<'obsidian' | 'pearl'>('obsidian');
  const [busy, setBusy] = useState<'freeze' | 'cvv' | 'limit' | null>(null);
  const [limitInput, setLimitInput] = useState(
    card ? String(Math.floor(card.dailyLimitUnits / 100)) : '50000'
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!card) {
    return (
      <div className="bg-white text-black rounded-3xl p-10 text-center font-mono text-sm text-neutral-500">
        No card
      </div>
    );
  }

  const handleToggleFreeze = async () => {
    setBusy('freeze');
    setError(null);
    setNotice(null);
    try {
      await toggleMonoCardFreeze(uid, card.cardNumber, !card.frozen);
      playCardSound();
      setNotice(!card.frozen ? 'Frozen' : 'Active');
      onCardUpdated();
    } catch (err) {
      playErrorSound();
      setError(parseReadableError(err, 'Update failed.'));
    } finally {
      setBusy(null);
    }
  };

  const handleRotateCVV = async () => {
    setBusy('cvv');
    setError(null);
    setNotice(null);
    try {
      const nextCvv = await regenerateMonoCardCVV(uid, card.cardNumber, card.expiry);
      playSuccessSound();
      setNotice(`CVV → ${nextCvv}`);
      onCardUpdated();
    } catch (err) {
      playErrorSound();
      setError(parseReadableError(err, 'Rotation failed.'));
    } finally {
      setBusy(null);
    }
  };

  const handleUpdateLimit = async (e: FormEvent) => {
    e.preventDefault();
    const units = parseAmountToUnits(limitInput);
    if (units === null || units < 100) {
      playErrorSound();
      setError('Minimum Ħ 1.00');
      return;
    }
    setBusy('limit');
    setError(null);
    setNotice(null);
    try {
      await updateMonoCardLimit(uid, card.cardNumber, units);
      playSuccessSound();
      setNotice(`Limit → Ħ ${formatHHX(units)}`);
      onCardUpdated();
    } catch (err) {
      playErrorSound();
      setError(parseReadableError(err, 'Update failed.'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 bg-white text-black rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-extrabold tracking-tight">Mono Card</h2>
          <div className="flex items-center gap-1 p-1 bg-neutral-100 rounded-xl">
            <button
              type="button"
              onClick={() => {
                playTap();
                setVariant('obsidian');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                variant === 'obsidian' ? 'bg-black text-white' : 'text-neutral-500'
              }`}
            >
              Black
            </button>
            <button
              type="button"
              onClick={() => {
                playTap();
                setVariant('pearl');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                variant === 'pearl' ? 'bg-white text-black shadow-xs' : 'text-neutral-500'
              }`}
            >
              White
            </button>
          </div>
        </div>

        <div className="flex justify-center py-2">
          <MonoVirtualCard
            cardNumber={card.cardNumber}
            holderName={card.holderName}
            holderUsername={username}
            expiry={card.expiry}
            cvv={card.cvv}
            frozen={card.frozen}
            variant={variant}
          />
        </div>

        {error && (
          <p role="alert" className="text-sm font-semibold text-rose-600">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="text-sm font-mono font-bold text-emerald-600">
            {notice}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-neutral-200">
          <button
            type="button"
            onClick={handleToggleFreeze}
            disabled={busy !== null}
            className={`inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl text-sm font-bold transition-all active:scale-[0.98] cursor-pointer disabled:opacity-50 ${
              card.frozen
                ? 'bg-neutral-100 hover:bg-neutral-200 text-emerald-700'
                : 'bg-neutral-100 hover:bg-neutral-200 text-rose-600'
            }`}
          >
            {card.frozen ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
            {busy === 'freeze' ? '...' : card.frozen ? 'Unfreeze' : 'Freeze'}
          </button>

          <button
            type="button"
            onClick={handleRotateCVV}
            disabled={busy !== null}
            className="inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl bg-black hover:bg-neutral-800 active:scale-[0.98] text-white text-sm font-bold transition-all cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${busy === 'cvv' ? 'animate-spin' : ''}`} />
            {busy === 'cvv' ? '...' : 'Rotate CVV'}
          </button>
        </div>
      </div>

      <div className="lg:col-span-5">
        <form
          onSubmit={handleUpdateLimit}
          className="bg-neutral-950 border border-white/10 rounded-3xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between text-white">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4" />
              <h3 className="font-display text-base font-bold">Limit</h3>
            </div>
            <span className="font-mono text-xs font-bold text-neutral-400">
              Ħ {formatHHX(card.dailyLimitUnits)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              inputMode="decimal"
              value={limitInput}
              onChange={(e) => setLimitInput(e.target.value.replace(/[^0-9.]/g, ''))}
              aria-label="Card limit"
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-black border border-white/15 text-white font-mono text-sm font-bold focus:border-white outline-none tabular-nums"
            />
            <button
              type="submit"
              disabled={busy !== null}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-neutral-200 text-black font-bold text-xs whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              {busy === 'limit' ? '...' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
