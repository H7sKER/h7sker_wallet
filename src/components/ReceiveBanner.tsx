import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Bell, CheckCheck, Ticket, X } from 'lucide-react';
import type { NotificationDoc } from '../types/wallet';
import { formatHHX, formatTimestamp } from '../utils/walletLogic';
import { playTap } from '../utils/sound';
import { HHXSymbol } from './HHXLogo';

interface ReceiveBannerProps {
  notification: NotificationDoc;
  onDismiss: () => void;
  onOpenHistory: () => void;
}

/** Real-time floating Money Received notification banner in pure black & white. */
export function ReceiveBanner({
  notification,
  onDismiss,
  onOpenHistory,
}: ReceiveBannerProps) {
  const isOutgoing =
    notification.type === 'mono_charged' || notification.type === 'admin_debit';
  const isConvert = notification.type === 'converted';

  return (
    <div
      role="status"
      aria-live="assertive"
      className="fixed top-[calc(0.75rem+env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-50 w-[calc(100%-24px)] max-w-lg animate-banner-in"
    >
      <div className="bg-black text-white rounded-2xl border border-white/20 shadow-2xl shadow-black/70 p-4 flex items-start gap-3.5">
        <div className="w-11 h-11 rounded-xl bg-white text-black flex items-center justify-center shrink-0">
          {notification.type === 'redeem' ? (
            <Ticket className="w-5 h-5" />
          ) : isConvert ? (
            <ArrowLeftRight className="w-5 h-5" />
          ) : isOutgoing ? (
            <ArrowUpRight className="w-5 h-5" />
          ) : (
            <ArrowDownLeft className="w-5 h-5" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <p className="font-display font-bold text-sm text-white truncate">
              {notification.title}
            </p>
            <span className="text-[11px] font-medium text-neutral-400 whitespace-nowrap shrink-0">
              {formatTimestamp(notification.createdAt)}
            </span>
          </div>
          <p className="text-xs text-neutral-300 mt-0.5 truncate">
            {notification.message}
          </p>
          <div className="mt-2.5 flex items-center gap-3">
            <span
              className={`inline-flex items-center gap-1 font-mono text-xs font-bold tabular-nums ${
                isOutgoing ? 'text-rose-400' : isConvert ? 'text-white' : 'text-emerald-400'
              }`}
            >
              {isOutgoing ? '-' : isConvert ? '⇄ ' : '+'}
              <HHXSymbol size={12} />
              {formatHHX(notification.amountUnits)} HHX
            </span>
            <button
              type="button"
              onClick={() => {
                playTap();
                onOpenHistory();
              }}
              className="text-xs font-semibold text-white underline underline-offset-2 hover:text-neutral-300 cursor-pointer"
            >
              Ledger
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            playTap();
            onDismiss();
          }}
          aria-label="Dismiss notification"
          className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

interface NotificationDrawerProps {
  open: boolean;
  notifications: NotificationDoc[];
  onClose: () => void;
  onMarkAllRead: () => void;
  onMarkOneRead: (id: string) => void;
}

export function NotificationDrawer({
  open,
  notifications,
  onClose,
  onMarkAllRead,
  onMarkOneRead,
}: NotificationDrawerProps) {
  if (!open) return null;
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-black/80 backdrop-blur-md animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-neutral-950 text-white border-l border-white/10 h-full flex flex-col safe-top-pad safe-bottom-pad"
      >
        <div className="shrink-0 px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Bell className="w-5 h-5" />
            <h2 className="font-display text-lg font-extrabold">Alerts</h2>
            {unreadCount > 0 && (
              <span className="text-xs font-mono font-bold text-emerald-400">
                ({unreadCount})
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  playTap();
                  onMarkAllRead();
                }}
                className="inline-flex items-center gap-1 text-xs font-bold text-white hover:bg-white/20 px-3 py-1.5 rounded-full bg-white/10 cursor-pointer whitespace-nowrap transition-colors"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Read all
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                playTap();
                onClose();
              }}
              aria-label="Close notifications"
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 active:scale-90 text-white flex items-center justify-center shrink-0 transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 scroll-touch divide-y divide-white/8">
          {notifications.length === 0 ? (
            <div className="px-6 py-20 text-center space-y-2">
              <Bell className="w-8 h-8 text-neutral-300 mx-auto" />
              <p className="font-display font-semibold text-base text-neutral-400">
                No alerts
              </p>
            </div>
          ) : (
            notifications.map((item) => {
              const isOutgoing = item.type === 'mono_charged' || item.type === 'admin_debit';
              const isConvert = item.type === 'converted';
              return (
                <button
                  key={item.notifId}
                  type="button"
                  onClick={() => {
                    playTap();
                    if (!item.read) onMarkOneRead(item.notifId);
                  }}
                  className={`w-full text-left px-5 py-4 flex items-start gap-3 transition-colors cursor-pointer ${
                    item.read ? 'bg-transparent hover:bg-white/5' : 'bg-white/[0.06] hover:bg-white/[0.09]'
                  }`}
                >
                  <div className="w-9 h-9 rounded-xl bg-white text-black flex items-center justify-center shrink-0 mt-0.5">
                    {item.type === 'redeem' ? (
                      <Ticket className="w-4 h-4" />
                    ) : isConvert ? (
                      <ArrowLeftRight className="w-4 h-4" />
                    ) : isOutgoing ? (
                      <ArrowUpRight className="w-4 h-4" />
                    ) : (
                      <ArrowDownLeft className="w-4 h-4" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-white truncate">
                        {item.title}
                      </span>
                      <span className="text-[11px] text-neutral-500 whitespace-nowrap shrink-0">
                        {formatTimestamp(item.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-400 mt-1 truncate">{item.message}</p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
