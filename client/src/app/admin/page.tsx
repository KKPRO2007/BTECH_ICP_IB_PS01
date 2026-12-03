'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { BookOpen, Shield } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { OverviewPanel } from '@/components/admin/OverviewPanel';
import { PortfoliosPanel } from '@/components/admin/PortfoliosPanel';
import { UsersPanel } from '@/components/admin/UsersPanel';
import { GenerationsPanel } from '@/components/admin/GenerationsPanel';
import { TemplatesPanel } from '@/components/admin/TemplatesPanel';
import { apiFetch, ApiClientError, getApiBaseUrl, getToken } from '@/lib/api';
import type { UserProfile } from '@/types/portfolio';

const TABS = ['Overview', 'Portfolios', 'Users', 'Generations', 'Templates'] as const;
type Tab = (typeof TABS)[number];

export default function AdminPage() {
  const router = useRouter();
  const [me, setMe] = useState<UserProfile | null>(null);
  const [denied, setDenied] = useState(false);
  const [tab, setTab] = useState<Tab>('Overview');

  // The server enforces ADMIN on every /admin route; this check only decides
  // what to render so a creator sees a clear message instead of failed calls.
  useEffect(() => {
    if (!getToken()) {
      router.replace('/login');
      return;
    }
    apiFetch<{ user: UserProfile }>('/auth/me')
      .then(({ user }) => {
        if (user.role !== 'ADMIN') setDenied(true);
        else setMe(user);
      })
      .catch((err) => {
        if (err instanceof ApiClientError && err.status === 401) router.replace('/login');
        else setDenied(true);
      });
  }, [router]);

  // Remember the last tab via the URL hash so a refresh stays put.
  useEffect(() => {
    const fromHash = decodeURIComponent(window.location.hash.slice(1)) as Tab;
    if (TABS.includes(fromHash)) setTab(fromHash);
  }, []);

  function selectTab(next: Tab) {
    setTab(next);
    window.history.replaceState(null, '', `#${next}`);
  }

  return (
    <div className="min-h-screen bg-shell text-ink">
      <Navbar />
      <main className="mx-auto w-full max-w-[1760px] px-4 py-8 sm:px-6 lg:px-10 2xl:px-16">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.2em] text-primary">
              <Shield className="h-4 w-4" /> Platform operator
            </p>
            <h1 className="headline-display mt-2 text-5xl text-white sm:text-6xl">Admin console</h1>
          </div>
          <a
            href={`${getApiBaseUrl()}/docs`}
            target="_blank"
            rel="noreferrer"
            className="btn-ghost self-start px-4 py-2 sm:self-auto"
          >
            <BookOpen className="h-4 w-4" /> API docs
          </a>
        </div>

        {denied ? (
          <div role="alert" className="glow-card mt-8 p-8 text-center">
            <p className="headline-display text-3xl text-white">Admins only</p>
            <p className="mt-2 text-sm text-ink/60">This console is for platform operators.</p>
            <Link href="/app" className="btn-lime mt-6">
              Back to my dashboard
            </Link>
          </div>
        ) : !me ? (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="glow-card h-32 animate-pulse" />
            ))}
          </div>
        ) : (
          <>
            <div
              role="tablist"
              aria-label="Admin sections"
              className="mt-8 flex gap-1 overflow-x-auto border-b border-line"
            >
              {TABS.map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  id={`tab-${t}`}
                  aria-selected={tab === t}
                  aria-controls={`panel-${t}`}
                  onClick={() => selectTab(t)}
                  className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition ${
                    tab === t
                      ? 'border-primary text-primary'
                      : 'border-transparent text-ink/60 hover:text-white'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="mt-6">
              {tab === 'Overview' && <OverviewPanel />}
              {tab === 'Portfolios' && <PortfoliosPanel />}
              {tab === 'Users' && <UsersPanel currentUserId={me.id} />}
              {tab === 'Generations' && <GenerationsPanel />}
              {tab === 'Templates' && <TemplatesPanel />}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
