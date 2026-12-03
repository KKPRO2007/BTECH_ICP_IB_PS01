'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Bell, CheckCheck, RotateCcw, UserCog } from 'lucide-react';
import { apiFetch } from '@/lib/api';

interface AppNotification {
  id: string;
  type: 'PORTFOLIO_TAKEN_DOWN' | 'PORTFOLIO_RESTORED' | 'ACCOUNT_STATUS';
  title: string;
  message: string;
  readAt: string | null;
  createdAt: string;
}

const ICONS = {
  PORTFOLIO_TAKEN_DOWN: AlertTriangle,
  PORTFOLIO_RESTORED: RotateCcw,
  ACCOUNT_STATUS: UserCog,
};

const POLL_MS = 60_000;

function timeAgo(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  return hours < 24 ? `${hours}h ago` : `${Math.round(hours / 24)}d ago`;
}

/** Bell with unread badge; owner-only list from GET /notifications/me. */
export function NotificationBell() {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const data = await apiFetch<{ items: AppNotification[]; unread: number }>('/notifications/me');
      setItems(data.items);
      setUnread(data.unread);
    } catch {
      // the bell is non-essential; stay quiet if it fails
    }
  }, []);

  useEffect(() => {
    load();
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') load();
    }, POLL_MS);
    return () => window.clearInterval(id);
  }, [load]);

  // close on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!wrapper.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  async function markRead(n: AppNotification) {
    if (n.readAt) return;
    setItems((list) => list.map((i) => (i.id === n.id ? { ...i, readAt: new Date().toISOString() } : i)));
    setUnread((u) => Math.max(0, u - 1));
    await apiFetch(`/notifications/${n.id}/read`, { method: 'PATCH' }).catch(load);
  }

  async function markAll() {
    setItems((list) => list.map((i) => ({ ...i, readAt: i.readAt || new Date().toISOString() })));
    setUnread(0);
    await apiFetch('/notifications/me/read-all', { method: 'POST' }).catch(load);
  }

  return (
    <div ref={wrapper} className="relative">
      <button
        type="button"
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((v) => !v)}
        className="relative rounded-lg border border-line p-2 text-ink transition hover:border-primary/60 hover:text-primary"
      >
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-ink">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-line bg-surface shadow-glow-sm">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="text-sm font-semibold text-white">Notifications</p>
            {unread > 0 && (
              <button type="button" onClick={markAll} className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
                <CheckCheck className="h-3.5 w-3.5" /> Mark all read
              </button>
            )}
          </div>
          {items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-ink/50">You are all caught up.</p>
          ) : (
            <ul className="max-h-96 divide-y divide-line overflow-y-auto">
              {items.map((n) => {
                const Icon = ICONS[n.type] || Bell;
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => markRead(n)}
                      className={`flex w-full gap-3 px-4 py-3 text-left transition hover:bg-surface-2 ${
                        n.readAt ? 'opacity-60' : ''
                      }`}
                    >
                      <Icon
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          n.type === 'PORTFOLIO_TAKEN_DOWN' ? 'text-danger' : 'text-primary'
                        }`}
                      />
                      <span>
                        <span className="block text-sm font-medium text-white">{n.title}</span>
                        <span className="mt-0.5 block text-xs leading-relaxed text-ink/65">{n.message}</span>
                        <span className="mt-1 block text-[11px] text-ink/40">{timeAgo(n.createdAt)}</span>
                      </span>
                      {!n.readAt && <span className="ml-auto mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" aria-label="unread" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
