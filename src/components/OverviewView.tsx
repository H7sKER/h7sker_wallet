import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  Coins,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  History,
  Landmark,
  Lock,
  QrCode,
  Send,
  Settings,
  Ticket,
} from 'lucide-react';
import type {
  ActiveWalletMode,
  AppView,
  LegalWalletDoc,
  PrivateMonoCardDoc,
  PublicProfileDoc,
  TransactionDoc,
  WalletDoc,
} from '../types/wallet';
import {
  extractRecentContacts,
  formatFiat,
  formatHHX,
  formatLegalAmount,
  formatTimestamp,
  getOneHHXRate,
  LEGAL_CURRENCIES,
  maskCardNumber,
  type DisplayCurrency,
} from '../utils/walletLogic';
import { getTranslations, type TranslationStrings } from '../utils/i18n';
import { playSwitchSound, playTap } from '../utils/sound';
import { BalanceChart } from './BalanceChart';
import { HHXCoinBadge, HHXSymbol } from './HHXLogo';

interface OverviewViewProps {
  uid: string;
  username: string;
  wallet: WalletDoc;
  legalWallet: LegalWalletDoc | null;
  activeMode: ActiveWalletMode;
  card: PrivateMonoCardDoc | null;
  transactions: TransactionDoc[];
  currency: DisplayCurrency;
  defaultHidden: boolean;
  t?: TranslationStrings;
  onSwitchMode: (mode: ActiveWalletMode) => void;
  onNavigate: (view: AppView) => void;
  onOpenRedeemModal: () => void;
  onOpenQRModal: () => void;
  onOpenSettingsModal: () => void;
  onOpenConvertModal: () => void;
  onQuickSend: (recipient: PublicProfileDoc) => void;
}

export function OverviewView({
  uid,
  username,
  wallet,
  legalWallet,
  activeMode,
  card,
  transactions,
  currency,
  defaultHidden,
  t = getTranslations('en'),
  onSwitchMode,
  onNavigate,
  onOpenRedeemModal,
  onOpenQRModal,
  onOpenSettingsModal,
  onOpenConvertModal,
  onQuickSend,
}: OverviewViewProps) {
  const [balanceHidden, setBalanceHidden] = useState(defaultHidden);
  const [copiedHandle, setCopiedHandle] = useState(false);

  const recent = transactions.slice(0, 6);
  const contacts = useMemo(
    () => extractRecentContacts(transactions, uid),
    [transactions, uid]
  );

  const handleCopyUsername = async () => {
    try {
      await navigator.clipboard.writeText(`@${username}`);
      playTap();
      setCopiedHandle(true);
      setTimeout(() => setCopiedHandle(false), 1800);
    } catch {
      // Ignore
    }
  };

  const handleModeClick = (mode: ActiveWalletMode) => {
    if (mode === 'legal' && !legalWallet) {
      playTap();
      onOpenSettingsModal();
      return;
    }
    if (mode !== activeMode) {
      playSwitchSound();
      onSwitchMode(mode);
    }
  };

  const isLegalMode = activeMode === 'legal' && Boolean(legalWallet);
  const legalMeta = legalWallet ? LEGAL_CURRENCIES[legalWallet.currency] : null;
  const legalRate = legalWallet ? getOneHHXRate(legalWallet.currency) : 0.78;

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Dual Wallet Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 rounded-2xl bg-neutral-900 border border-white/10">
          <button
            type="button"
            onClick={() => handleModeClick('coin')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              !isLegalMode ? 'bg-white text-black' : 'text-neutral-400 hover:text-white'
            }`}
          >
            <Coins className="w-3.5 h-3.5" />
            {t.coinWallet}
          </button>
          <button
            type="button"
            onClick={() => handleModeClick('legal')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              isLegalMode
                ? 'bg-white text-black'
                : legalWallet
                  ? 'text-neutral-400 hover:text-white'
                  : 'text-neutral-500 hover:text-neutral-300'
            }`}
          >
            {legalWallet ? (
              <Landmark className="w-3.5 h-3.5" />
            ) : (
              <Lock className="w-3.5 h-3.5" />
            )}
            {legalWallet ? `${t.pageLegalWallet} (${legalWallet.currency})` : t.legalWallet}
          </button>
        </div>

        <button
          type="button"
          onClick={handleCopyUsername}
          className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-white bg-neutral-900 hover:bg-neutral-800 border border-white/10 px-3.5 py-2 rounded-xl transition-colors cursor-pointer"
        >
          @{username}
          {copiedHandle ? (
            <Check className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <Copy className="w-3.5 h-3.5 text-neutral-400" />
          )}
        </button>
      </div>

      {/* Main Hero Balance Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-white text-black rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-7">
          {!isLegalMode ? (
            /* COIN WALLET VIEW */
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neutral-500">
                  <span>{t.hhxCoinBalance}</span>
                  <button
                    type="button"
                    onClick={() => {
                      playTap();
                      setBalanceHidden((v) => !v);
                    }}
                    aria-label={balanceHidden ? 'Show balance' : 'Hide balance'}
                    className="p-1 rounded-lg hover:bg-neutral-100 text-neutral-500 hover:text-black cursor-pointer"
                  >
                    {balanceHidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <HHXCoinBadge size={38} variant="dark" />
              </div>

              <div>
                <div className="flex items-baseline gap-2.5 flex-wrap">
                  <span className="inline-flex items-center gap-2 font-display text-4xl sm:text-5xl font-extrabold tracking-tight tabular-nums text-black">
                    <HHXSymbol size={34} />
                    {balanceHidden ? '••••••' : formatHHX(wallet.balanceUnits)}
                  </span>
                  <span className="font-mono text-base font-bold text-neutral-400">HHX</span>
                </div>
                <p className="text-sm font-mono font-semibold text-neutral-500 mt-1 tabular-nums">
                  {balanceHidden ? '••••' : formatFiat(wallet.balanceUnits, currency)} {currency}
                </p>
              </div>

              <div className="pt-3 border-t border-neutral-200">
                <BalanceChart
                  transactions={transactions}
                  currentUid={uid}
                  currentBalanceUnits={wallet.balanceUnits}
                />
              </div>
            </div>
          ) : (
            /* LEGAL WALLET VIEW */
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neutral-500">
                  <span>Legal · {legalMeta?.name}</span>
                  <button
                    type="button"
                    onClick={() => {
                      playTap();
                      setBalanceHidden((v) => !v);
                    }}
                    aria-label={balanceHidden ? 'Show balance' : 'Hide balance'}
                    className="p-1 rounded-lg hover:bg-neutral-100 text-neutral-500 hover:text-black cursor-pointer"
                  >
                    {balanceHidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <div className="w-10 h-10 rounded-full bg-black text-white font-mono text-xs font-bold flex items-center justify-center">
                  {legalWallet?.currency}
                </div>
              </div>

              <div>
                <div className="font-display text-5xl sm:text-6xl font-extrabold tracking-tight tabular-nums text-black">
                  {balanceHidden
                    ? '••••••'
                    : legalWallet
                      ? formatLegalAmount(legalWallet.balanceMinor, legalWallet.currency)
                      : '0.00'}
                </div>
                <div className="font-mono text-xs font-semibold text-neutral-500 mt-2">
                  1 HHX = $0.78 USD · 1 HHX = {legalMeta?.symbol}
                  {legalRate.toLocaleString('en-US', {
                    minimumFractionDigits: legalMeta?.decimals ?? 2,
                    maximumFractionDigits: legalMeta?.decimals ?? 2,
                  })}{' '}
                  {legalWallet?.currency}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-4 border-t border-neutral-200">
                <div className="bg-neutral-100 rounded-2xl p-4">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                    Converted In
                  </div>
                  <div className="font-mono text-lg font-bold text-black tabular-nums mt-1">
                    {balanceHidden
                      ? '••••'
                      : legalWallet
                        ? formatLegalAmount(legalWallet.totalConvertedInMinor, legalWallet.currency)
                        : '0.00'}
                  </div>
                </div>
                <div className="bg-neutral-100 rounded-2xl p-4">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                    HHX Swapped
                  </div>
                  <div className="font-mono text-lg font-bold text-black tabular-nums mt-1">
                    {balanceHidden ? '••••' : `Ħ ${formatHHX(legalWallet?.totalHHXConvertedUnits ?? 0)}`}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  playTap();
                  onOpenConvertModal();
                }}
                className="w-full inline-flex items-center justify-center gap-2 py-4 px-5 rounded-2xl bg-black hover:bg-neutral-800 text-white font-bold text-sm transition-colors cursor-pointer"
              >
                <ArrowLeftRight className="w-4 h-4" />
                Convert HHX → {legalWallet?.currency}
              </button>
            </div>
          )}

          {/* Quick Action Dock */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 pt-2">
            {[
              { label: t.actionSend, Icon: Send, action: () => onNavigate('send'), style: 'bg-black text-white hover:bg-neutral-800' },
              { label: t.actionReceive, Icon: ArrowDownLeft, action: () => onNavigate('receive'), style: 'bg-black text-white hover:bg-neutral-800' },
              { label: t.actionRedeem, Icon: Ticket, action: onOpenRedeemModal, style: 'bg-neutral-100 text-black hover:bg-neutral-200' },
              {
                label: t.actionConvert,
                Icon: ArrowLeftRight,
                action: () => (legalWallet ? onOpenConvertModal() : onOpenSettingsModal()),
                style: legalWallet ? 'bg-neutral-100 text-black hover:bg-neutral-200' : 'bg-neutral-100 text-neutral-400 hover:bg-neutral-200',
              },
              { label: t.actionQr, Icon: QrCode, action: onOpenQRModal, style: 'bg-neutral-100 text-black hover:bg-neutral-200' },
              { label: t.actionSettings, Icon: Settings, action: onOpenSettingsModal, style: 'bg-neutral-100 text-black hover:bg-neutral-200' },
            ].map(({ label, Icon, action, style }) => (
              <button
                key={label}
                type="button"
                onClick={() => {
                  playTap();
                  action();
                }}
                className="flex flex-col items-center gap-1.5 group cursor-pointer"
              >
                <span className={`w-12 h-12 rounded-2xl inline-flex items-center justify-center transition-all active:scale-90 group-hover:scale-[1.03] shadow-xs ${style}`}>
                  <Icon className="w-5 h-5" />
                </span>
                <span className="text-[11px] font-bold text-neutral-600 group-hover:text-black">
                  {label}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Right: Pure Black Obsidian Side Column */}
        <div className="lg:col-span-4 flex flex-col gap-4 justify-between">
          {/* Cashflow Summary */}
          <div className="bg-neutral-950 border border-white/10 rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                {t.received}
              </span>
              <ArrowDownLeft className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="font-mono text-2xl font-bold text-emerald-400 tabular-nums">
              {balanceHidden ? '••••' : `+Ħ ${formatHHX(wallet.totalReceivedUnits)}`}
            </div>
            <div className="pt-4 border-t border-white/10 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                {t.sent}
              </span>
              <span className="font-mono text-sm font-bold text-rose-400 tabular-nums">
                {balanceHidden ? '••••' : `-Ħ ${formatHHX(wallet.totalSentUnits)}`}
              </span>
            </div>
          </div>

          {/* Quick Send Contacts */}
          <div className="bg-neutral-950 border border-white/10 rounded-3xl p-6 space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="font-display font-bold text-sm text-white">{t.contacts}</span>
              <button
                type="button"
                onClick={() => {
                  playTap();
                  onNavigate('send');
                }}
                className="text-xs font-bold text-neutral-300 hover:text-white cursor-pointer"
              >
                {t.all}
              </button>
            </div>
            {contacts.length === 0 ? (
              <div className="py-2 font-mono text-xs text-neutral-600">—</div>
            ) : (
              <div className="flex items-center gap-3 scroll-x-touch pb-1">
                {contacts.slice(0, 5).map((c) => (
                  <button
                    key={c.uid}
                    type="button"
                    onClick={() => {
                      playTap();
                      onQuickSend({
                        uid: c.uid,
                        username: c.username,
                        usernameLower: c.username.toLowerCase(),
                        displayName: c.username,
                        initials: c.initials,
                        createdAt: null as unknown as PublicProfileDoc['createdAt'],
                        updatedAt: null as unknown as PublicProfileDoc['updatedAt'],
                      });
                    }}
                    className="flex flex-col items-center gap-1 shrink-0 cursor-pointer group"
                  >
                    <div className="w-10 h-10 rounded-full bg-white/10 group-hover:bg-white text-white group-hover:text-black font-display font-bold text-xs flex items-center justify-center transition-colors">
                      {c.initials}
                    </div>
                    <span className="font-mono text-[10px] text-neutral-400 group-hover:text-white max-w-[54px] truncate">
                      @{c.username}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Mini Mono Card Peek */}
          <button
            type="button"
            onClick={() => {
              playTap();
              onNavigate('card');
            }}
            className="text-left bg-neutral-950 border border-white/10 hover:border-white/30 rounded-3xl p-5 transition-colors cursor-pointer space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="font-display font-bold text-sm text-white inline-flex items-center gap-2">
                <CreditCard className="w-4 h-4" />
                MONO
              </span>
              <span className={`text-[11px] font-bold uppercase tracking-wider ${card?.frozen ? 'text-rose-400' : 'text-emerald-400'}`}>
                {card?.frozen ? 'Frozen' : 'Active'}
              </span>
            </div>
            <div className="font-mono text-sm font-semibold tracking-wider text-neutral-300 tabular-nums">
              {card ? maskCardNumber(card.cardNumber) : '•••• •••• •••• ••••'}
            </div>
          </button>
        </div>
      </div>

      {/* Wallets + Recent Activity Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white text-black rounded-3xl p-6 space-y-3">
          <div className="flex items-center justify-between pb-1">
            <h2 className="font-display text-lg font-bold">{t.wallets}</h2>
            <span className="font-mono text-xs font-bold text-neutral-400">{currency}</span>
          </div>

          <button
            type="button"
            onClick={() => handleModeClick('coin')}
            className={`w-full flex items-center justify-between p-3.5 rounded-2xl border transition-colors cursor-pointer ${
              !isLegalMode ? 'border-black bg-neutral-50' : 'border-neutral-200 hover:bg-neutral-50'
            }`}
          >
            <div className="flex items-center gap-3">
              <HHXCoinBadge size={40} variant="dark" />
              <div className="text-left">
                <div className="font-display font-bold text-sm text-black">HHX Coin</div>
                <div className="font-mono text-[11px] text-neutral-500">1 HHX = $0.78</div>
              </div>
            </div>
            <div className="text-right">
              <div className="font-mono text-sm font-bold text-black tabular-nums">
                {balanceHidden ? '••••' : formatHHX(wallet.balanceUnits)}
              </div>
              <div className="font-mono text-[11px] text-neutral-500 tabular-nums">
                {balanceHidden ? '••••' : formatFiat(wallet.balanceUnits, currency)}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleModeClick('legal')}
            className={`w-full flex items-center justify-between p-3.5 rounded-2xl border transition-colors cursor-pointer ${
              isLegalMode ? 'border-black bg-neutral-50' : 'border-neutral-200 hover:bg-neutral-50'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                legalWallet ? 'bg-black text-white' : 'bg-neutral-200 text-neutral-500'
              }`}>
                {legalWallet ? <Landmark className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              </div>
              <div className="text-left">
                <div className="font-display font-bold text-sm text-black">
                  Legal {legalWallet ? legalWallet.currency : ''}
                </div>
                <div className="font-mono text-[11px] text-neutral-500">
                  {legalWallet ? 'Multi-currency' : 'Tap to activate'}
                </div>
              </div>
            </div>
            <div className="text-right font-mono text-sm font-bold text-black tabular-nums">
              {legalWallet
                ? balanceHidden
                  ? '••••'
                  : formatLegalAmount(legalWallet.balanceMinor, legalWallet.currency)
                : 'Locked'}
            </div>
          </button>
        </div>

        <div className="lg:col-span-7 bg-white text-black rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">{t.activity}</h2>
            <button
              type="button"
              onClick={() => {
                playTap();
                onNavigate('history');
              }}
              className="inline-flex items-center gap-1 text-xs font-bold text-black hover:text-neutral-500 cursor-pointer"
            >
              <History className="w-3.5 h-3.5" />
              {t.all}
            </button>
          </div>

          {recent.length === 0 ? (
            <div className="py-12 text-center border-t border-neutral-100 font-mono text-xs text-neutral-400">
              {t.noTransactions}
            </div>
          ) : (
            <div className="divide-y divide-neutral-100 border-t border-neutral-100">
              {recent.map((tx) => {
                const isConvert = tx.type === 'convert';
                const isIncoming = !isConvert && tx.recipientUid === uid;
                return (
                  <button
                    key={tx.txId}
                    type="button"
                    onClick={() => {
                      playTap();
                      onNavigate('history');
                    }}
                    className="w-full py-3.5 flex items-center justify-between gap-3 hover:bg-neutral-50 -mx-2 px-2 rounded-xl transition-colors text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-neutral-100 text-black flex items-center justify-center shrink-0">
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
                        <div className="text-sm font-bold text-black truncate">
                          {tx.type === 'redeem'
                            ? 'Redeem'
                            : isConvert
                              ? 'Convert'
                              : tx.type === 'legal_transfer'
                                ? isIncoming
                                  ? `Legal · @${tx.senderUsername}`
                                  : `Legal · @${tx.recipientUsername}`
                                : tx.type === 'mono_pay'
                                  ? isIncoming
                                    ? `Mono · @${tx.senderUsername}`
                                    : `Mono Pay · @${tx.recipientUsername}`
                                  : tx.type === 'mono_charge'
                                    ? isIncoming
                                      ? 'Mono Load'
                                      : 'Mono Charge'
                                    : isIncoming
                                      ? `@${tx.senderUsername}`
                                      : `@${tx.recipientUsername}`}
                        </div>
                        <div className="text-[11px] font-mono text-neutral-400">
                          {formatTimestamp(tx.createdAt)}
                        </div>
                      </div>
                    </div>
                    <div
                      className={`inline-flex items-center gap-1 font-mono text-sm font-bold tabular-nums shrink-0 ${
                        isConvert
                          ? 'text-black'
                          : isIncoming
                            ? 'text-emerald-600'
                            : 'text-rose-600'
                      }`}
                    >
                      {isConvert ? '⇄ ' : isIncoming ? '+' : '-'}
                      <HHXSymbol size={12} />
                      {formatHHX(tx.amountUnits)}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
