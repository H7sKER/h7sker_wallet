import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Ban,
  Check,
  Copy,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Ticket,
  Unlock,
  Users,
} from 'lucide-react';
import type {
  MonoCardDoc,
  RedeemCodeDoc,
  TransactionDoc,
  UserDoc,
  WalletDoc,
} from '../types/wallet';
import { parseReadableError } from '../lib/firebase';
import {
  adminAdjustUserWallet,
  adminGenerateRedeemCodes,
  adminLoadDashboardData,
  adminRevokeRedeemCode,
  adminToggleUserCardFreeze,
} from '../services/walletService';
import {
  formatHHX,
  formatTimestamp,
  maskCardNumber,
  parseAmountToUnits,
} from '../utils/walletLogic';
import { playErrorSound, playSuccessSound, playTap } from '../utils/sound';
import { HHXSymbol } from './HHXLogo';

interface AdminViewProps {
  adminUid: string;
  adminUsername: string;
  onWalletUpdated: () => void;
}

type AdminTab = 'codes' | 'users' | 'ledger';

export function AdminView({ adminUid, adminUsername, onWalletUpdated }: AdminViewProps) {
  const [tab, setTab] = useState<AdminTab>('codes');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [users, setUsers] = useState<UserDoc[]>([]);
  const [wallets, setWallets] = useState<WalletDoc[]>([]);
  const [cards, setCards] = useState<MonoCardDoc[]>([]);
  const [codes, setCodes] = useState<RedeemCodeDoc[]>([]);
  const [transactions, setTransactions] = useState<TransactionDoc[]>([]);

  const [codeAmountRaw, setCodeAmountRaw] = useState('100');
  const [codeCount, setCodeCount] = useState(1);
  const [codeNote, setCodeNote] = useState('');
  const [generating, setGenerating] = useState(false);
  const [newlyGenerated, setNewlyGenerated] = useState<string[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [userSearch, setUserSearch] = useState('');
  const [adjustTarget, setAdjustTarget] = useState<{ user: UserDoc; wallet?: WalletDoc } | null>(null);
  const [adjustDirection, setAdjustDirection] = useState<'credit' | 'debit'>('credit');
  const [adjustAmountRaw, setAdjustAmountRaw] = useState('');
  const [adjustReason, setAdjustReason] = useState('');
  const [adjusting, setAdjusting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminLoadDashboardData();
      setUsers(data.users);
      setWallets(data.wallets);
      setCards(data.cards);
      setCodes(data.codes);
      setTransactions(data.transactions);
    } catch (err) {
      setError(parseReadableError(err, 'Load failed.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const walletByUid = useMemo(() => {
    const map = new Map<string, WalletDoc>();
    for (const w of wallets) map.set(w.uid, w);
    return map;
  }, [wallets]);

  const cardByUid = useMemo(() => {
    const map = new Map<string, MonoCardDoc>();
    for (const c of cards) map.set(c.uid, c);
    return map;
  }, [cards]);

  const totalSupplyUnits = useMemo(
    () => wallets.reduce((acc, w) => acc + (w.balanceUnits || 0), 0),
    [wallets]
  );

  const activeCodesCount = useMemo(
    () => codes.filter((c) => c.status === 'active').length,
    [codes]
  );

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const handleGenerateCodes = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const amountUnits = parseAmountToUnits(codeAmountRaw);
    if (amountUnits === null) {
      playErrorSound();
      setError('Invalid amount.');
      return;
    }
    setGenerating(true);
    try {
      const created = await adminGenerateRedeemCodes({
        adminUid,
        amountUnits,
        count: codeCount,
        note: codeNote,
      });
      playSuccessSound();
      setNewlyGenerated(created);
      setCodeNote('');
      setNotice(`Generated ${created.length} × Ħ ${formatHHX(amountUnits)}`);
      await loadData();
    } catch (err) {
      playErrorSound();
      setError(parseReadableError(err, 'Generation failed.'));
    } finally {
      setGenerating(false);
    }
  };

  const handleRevokeCode = async (code: string) => {
    setError(null);
    try {
      await adminRevokeRedeemCode(code);
      playTap();
      setNotice(`Revoked ${code}`);
      await loadData();
    } catch (err) {
      playErrorSound();
      setError(parseReadableError(err, 'Revoke failed.'));
    }
  };

  const handleAdjustSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    const amountUnits = parseAmountToUnits(adjustAmountRaw);
    if (amountUnits === null) {
      playErrorSound();
      setError('Invalid amount.');
      return;
    }
    setAdjusting(true);
    setError(null);
    try {
      await adminAdjustUserWallet({
        adminUid,
        adminUsername,
        targetUid: adjustTarget.user.uid,
        direction: adjustDirection,
        amountUnits,
        reason: adjustReason,
      });
      playSuccessSound();
      setNotice(
        `${adjustDirection === 'credit' ? '+' : '-'}Ħ ${formatHHX(amountUnits)} · @${adjustTarget.user.username}`
      );
      setAdjustTarget(null);
      setAdjustAmountRaw('');
      setAdjustReason('');
      await loadData();
      onWalletUpdated();
    } catch (err) {
      playErrorSound();
      setError(parseReadableError(err, 'Adjustment failed.'));
    } finally {
      setAdjusting(false);
    }
  };

  const handleToggleCard = async (targetUid: string, card: MonoCardDoc) => {
    setError(null);
    try {
      await adminToggleUserCardFreeze(targetUid, card.cardNumber, !card.frozen);
      playTap();
      setNotice(`••${card.cardNumber.slice(-4)} ${!card.frozen ? 'Frozen' : 'Active'}`);
      await loadData();
    } catch (err) {
      playErrorSound();
      setError(parseReadableError(err, 'Update failed.'));
    }
  };

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      playTap();
      setCopiedCode(id);
      setTimeout(() => setCopiedCode(null), 1800);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white text-black flex items-center justify-center shrink-0">
            <Shield className="w-5 h-5" />
          </div>
          <h2 className="font-display text-2xl font-extrabold text-white tracking-tight">Admin</h2>
        </div>
        <button
          type="button"
          onClick={() => {
            playTap();
            loadData();
          }}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-neutral-900 border border-white/15 hover:bg-neutral-800 text-white text-xs font-bold transition-colors w-fit cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white text-black rounded-2xl p-5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">Wallets</div>
          <div className="font-mono text-2xl font-bold tabular-nums mt-1">{users.length}</div>
        </div>
        <div className="bg-white text-black rounded-2xl p-5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">Supply</div>
          <div className="inline-flex items-center gap-1 font-mono text-2xl font-bold tabular-nums mt-1">
            <HHXSymbol size={18} />
            {formatHHX(totalSupplyUnits)}
          </div>
        </div>
        <div className="bg-white text-black rounded-2xl p-5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">Active Codes</div>
          <div className="font-mono text-2xl font-bold tabular-nums mt-1">{activeCodesCount}</div>
        </div>
        <div className="bg-white text-black rounded-2xl p-5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">Ledger</div>
          <div className="font-mono text-2xl font-bold tabular-nums mt-1">{transactions.length}</div>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-sm font-semibold text-rose-400 bg-neutral-950 border border-rose-500/40 px-4 py-3 rounded-xl">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-sm font-mono font-bold text-emerald-400 bg-neutral-950 border border-emerald-500/40 px-4 py-3 rounded-xl">
          {notice}
        </p>
      )}

      <div className="bg-white text-black rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-neutral-100 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => {
              playTap();
              setTab('codes');
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              tab === 'codes' ? 'bg-black text-white' : 'text-neutral-500 hover:text-black'
            }`}
          >
            <Ticket className="w-3.5 h-3.5" />
            Codes
          </button>
          <button
            type="button"
            onClick={() => {
              playTap();
              setTab('users');
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              tab === 'users' ? 'bg-black text-white' : 'text-neutral-500 hover:text-black'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Users
          </button>
          <button
            type="button"
            onClick={() => {
              playTap();
              setTab('ledger');
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              tab === 'ledger' ? 'bg-black text-white' : 'text-neutral-500 hover:text-black'
            }`}
          >
            Ledger
          </button>
        </div>

        {tab === 'codes' && (
          <div className="space-y-6">
            <form onSubmit={handleGenerateCodes} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end bg-neutral-100 p-5 rounded-2xl">
              <div className="md:col-span-3">
                <label htmlFor="admin-code-amount" className="block text-xs font-bold text-neutral-600 mb-1.5">
                  HHX
                </label>
                <input
                  id="admin-code-amount"
                  type="text"
                  inputMode="decimal"
                  value={codeAmountRaw}
                  onChange={(e) => setCodeAmountRaw(e.target.value.replace(/[^0-9.]/g, ''))}
                  required
                  placeholder="100.00"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white text-black font-mono font-bold text-sm border border-neutral-300 focus:border-black outline-none tabular-nums"
                />
              </div>

              <div className="md:col-span-2">
                <label htmlFor="admin-code-count" className="block text-xs font-bold text-neutral-600 mb-1.5">
                  Qty
                </label>
                <input
                  id="admin-code-count"
                  type="number"
                  min={1}
                  max={10}
                  value={codeCount}
                  onChange={(e) => setCodeCount(Number(e.target.value))}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white text-black font-mono font-bold text-sm border border-neutral-300 focus:border-black outline-none tabular-nums"
                />
              </div>

              <div className="md:col-span-4">
                <label htmlFor="admin-code-note" className="block text-xs font-bold text-neutral-600 mb-1.5">
                  Label
                </label>
                <input
                  id="admin-code-note"
                  type="text"
                  maxLength={120}
                  value={codeNote}
                  onChange={(e) => setCodeNote(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white text-black text-sm border border-neutral-300 focus:border-black outline-none"
                />
              </div>

              <div className="md:col-span-3">
                <button
                  type="submit"
                  disabled={generating}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-black hover:bg-neutral-800 disabled:opacity-50 text-white font-bold text-sm transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {generating ? '...' : 'Generate'}
                </button>
              </div>
            </form>

            {newlyGenerated.length > 0 && (
              <div className="bg-black text-white rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-white">
                    NEW ({newlyGenerated.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(newlyGenerated.join('\n'), 'batch')}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-black bg-white hover:bg-neutral-200 px-3 py-1.5 rounded-lg cursor-pointer"
                  >
                    {copiedCode === 'batch' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedCode === 'batch' ? 'Copied' : 'Copy all'}
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {newlyGenerated.map((code) => (
                    <div
                      key={code}
                      className="flex items-center justify-between bg-white/10 border border-white/10 rounded-xl px-3.5 py-2 font-mono text-sm font-bold tracking-wider"
                    >
                      <span>{code}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(code, code)}
                        aria-label={`Copy ${code}`}
                        className="text-neutral-400 hover:text-white cursor-pointer"
                      >
                        {copiedCode === code ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                    <th className="py-3 pr-4">Code</th>
                    <th className="py-3 px-4 text-right">Value</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">By</th>
                    <th className="py-3 pl-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 text-sm">
                  {codes.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center font-mono text-xs text-neutral-400">
                        Empty
                      </td>
                    </tr>
                  ) : (
                    codes.map((item) => (
                      <tr key={item.code} className="hover:bg-neutral-50">
                        <td className="py-3 pr-4 font-mono font-bold text-black whitespace-nowrap">
                          {item.code}
                          {item.note && (
                            <div className="font-sans text-[11px] font-normal text-neutral-500">{item.note}</div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                          Ħ {formatHHX(item.amountUnits)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-xs font-bold">
                          {item.status === 'active' ? (
                            <span className="text-emerald-600">Active</span>
                          ) : item.status === 'redeemed' ? (
                            <span className="text-neutral-400">Used</span>
                          ) : (
                            <span className="text-rose-600">Revoked</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-neutral-500 font-mono whitespace-nowrap">
                          {item.redeemedByUsername ? `@${item.redeemedByUsername}` : '—'}
                        </td>
                        <td className="py-3 pl-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleCopy(item.code, item.code)}
                              aria-label={`Copy ${item.code}`}
                              className="p-1.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-black cursor-pointer"
                            >
                              {copiedCode === item.code ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                            {item.status === 'active' && (
                              <button
                                type="button"
                                onClick={() => handleRevokeCode(item.code)}
                                aria-label={`Revoke ${item.code}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-neutral-100 hover:bg-rose-50 text-rose-600 text-xs font-bold cursor-pointer"
                              >
                                <Ban className="w-3 h-3" />
                                Revoke
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'users' && (
          <div className="space-y-5">
            <div className="relative max-w-sm">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search users"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-neutral-100 text-black text-sm outline-none border-2 border-transparent focus:border-black focus:bg-white"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                    <th className="py-3 pr-4">User</th>
                    <th className="py-3 px-4">Mono</th>
                    <th className="py-3 px-4 text-right">Balance</th>
                    <th className="py-3 pl-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 text-sm">
                  {filteredUsers.map((u) => {
                    const w = walletByUid.get(u.uid);
                    const c = cardByUid.get(u.uid);
                    return (
                      <tr key={u.uid} className="hover:bg-neutral-50">
                        <td className="py-3.5 pr-4">
                          <div className="font-mono font-bold text-black">@{u.username}</div>
                          <div className="text-xs text-neutral-500">{u.email}</div>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-neutral-500 whitespace-nowrap">
                          {c ? (
                            <>
                              {maskCardNumber(c.cardNumber)}
                              <span className={`ml-2 font-sans font-bold ${c.frozen ? 'text-rose-600' : 'text-emerald-600'}`}>
                                {c.frozen ? 'Frozen' : 'Active'}
                              </span>
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                          Ħ {formatHHX(w?.balanceUnits ?? 0)}
                        </td>
                        <td className="py-3.5 pl-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                playTap();
                                setAdjustTarget({ user: u, wallet: w });
                                setAdjustDirection('credit');
                                setAdjustAmountRaw('');
                                setAdjustReason('');
                              }}
                              className="px-3 py-1.5 rounded-lg bg-black hover:bg-neutral-800 text-white text-xs font-bold cursor-pointer"
                            >
                              Adjust
                            </button>
                            {c && (
                              <button
                                type="button"
                                onClick={() => handleToggleCard(u.uid, c)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-neutral-100 text-xs font-bold cursor-pointer ${
                                  c.frozen ? 'text-emerald-700' : 'text-rose-600'
                                }`}
                              >
                                {c.frozen ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                                {c.frozen ? 'Unfreeze' : 'Freeze'}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'ledger' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  <th className="py-3 pr-4">Type</th>
                  <th className="py-3 px-4">Route</th>
                  <th className="py-3 px-4">Ref</th>
                  <th className="py-3 px-4 text-right">HHX</th>
                  <th className="py-3 pl-4 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-sm">
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center font-mono text-xs text-neutral-400">
                      Empty
                    </td>
                  </tr>
                ) : (
                  transactions.map((tx) => (
                    <tr key={tx.txId} className="hover:bg-neutral-50">
                      <td className="py-3 pr-4 font-bold text-xs text-black uppercase whitespace-nowrap">
                        {tx.type.replace('_', ' ')}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-neutral-600 whitespace-nowrap">
                        @{tx.senderUsername} → @{tx.recipientUsername}
                      </td>
                      <td className="py-3 px-4 text-xs text-neutral-500 truncate max-w-[180px]">
                        {tx.note || tx.redeemCode || (tx.cardLast4 ? `••${tx.cardLast4}` : '—')}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                        Ħ {formatHHX(tx.amountUnits)}
                      </td>
                      <td className="py-3 pl-4 text-right font-mono text-xs text-neutral-400 whitespace-nowrap">
                        {formatTimestamp(tx.createdAt)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {adjustTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4">
          <form
            onSubmit={handleAdjustSubmit}
            className="w-full max-w-md bg-white text-black rounded-3xl p-6 space-y-5 animate-sheet-up"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">@{adjustTarget.user.username}</h3>
              <span className="font-mono text-xs font-bold text-neutral-500">
                Ħ {formatHHX(adjustTarget.wallet?.balanceUnits ?? 0)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 bg-neutral-100 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  playTap();
                  setAdjustDirection('credit');
                }}
                className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${
                  adjustDirection === 'credit' ? 'bg-black text-white' : 'text-neutral-500'
                }`}
              >
                Credit (+)
              </button>
              <button
                type="button"
                onClick={() => {
                  playTap();
                  setAdjustDirection('debit');
                }}
                className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${
                  adjustDirection === 'debit' ? 'bg-black text-white' : 'text-neutral-500'
                }`}
              >
                Debit (-)
              </button>
            </div>

            <input
              type="text"
              inputMode="decimal"
              value={adjustAmountRaw}
              onChange={(e) => setAdjustAmountRaw(e.target.value.replace(/[^0-9.]/g, ''))}
              required
              placeholder="0.00 HHX"
              aria-label="Amount"
              className="w-full px-4 py-3 rounded-xl bg-neutral-100 text-black font-mono text-lg font-bold tabular-nums outline-none border-2 border-transparent focus:border-black"
            />

            <input
              type="text"
              maxLength={160}
              value={adjustReason}
              onChange={(e) => setAdjustReason(e.target.value)}
              required
              placeholder="Reason"
              aria-label="Reason"
              className="w-full px-4 py-3 rounded-xl bg-neutral-100 text-black text-sm outline-none border-2 border-transparent focus:border-black"
            />

            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  playTap();
                  setAdjustTarget(null);
                }}
                className="flex-1 py-3 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-black font-bold text-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={adjusting}
                className="flex-1 py-3 rounded-xl bg-black hover:bg-neutral-800 disabled:opacity-50 text-white font-bold text-sm cursor-pointer"
              >
                {adjusting ? '...' : 'Confirm'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
