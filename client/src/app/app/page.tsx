'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  RefreshCw,
  Sliders,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts';
import { Navbar } from '@/components/Navbar';
import { apiFetch, ApiClientError, getToken } from '@/lib/api';
import type { PortfolioData } from '@/types/portfolio';

interface AnalyticsSummary {
  totals: { views: number; resumeDownloads: number; projectClicks: number };
  viewsSeries: Array<{ date: string; views: number; downloads: number; clicks: number }>;
}

export default function CreatorDashboardPage() {
  const router = useRouter();
  const [portfolio, setPortfolio] = useState<PortfolioData | null>(null);
  const [latestGen, setLatestGen] = useState<{
    githubCalls: number;
    cacheHits: number;
    aiTokens: number;
  } | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  async function loadData() {
    setLoading(true);
    try {
      const [meRes, anRes] = await Promise.all([
        apiFetch<{
          portfolio: PortfolioData | null;
          latestGeneration: {
            githubCalls: number;
            cacheHits: number;
            aiTokens: number;
          } | null;
        }>('/portfolios/me'),
        apiFetch<AnalyticsSummary>('/portfolios/me/analytics'),
      ]);
      setPortfolio(meRes.portfolio);
      setLatestGen(meRes.latestGeneration);
      setAnalytics(anRes);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        router.replace('/login');
        return;
      }
      setError(
        err instanceof ApiClientError ? err.message : 'Failed to load dashboard.'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!getToken()) {
      router.replace('/login');
      return;
    }
    loadData();
  }, [router]);

  async function handleSync() {
    setSyncing(true);
    setError('');
    setFeedback('');
    try {
      const res = await apiFetch<{
        portfolio: PortfolioData;
        stats: { githubCalls: number; cacheHits: number };
      }>('/portfolios/me/sync', { method: 'POST' });
      setPortfolio(res.portfolio);
      setFeedback(
        `Synced! GitHub API calls: ${res.stats.githubCalls}, ETag cache hits: ${res.stats.cacheHits}.`
      );
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Sync failed.');
    } finally {
      setSyncing(false);
    }
  }

  function handleCopyLink() {
    if (!portfolio?.slug) return;
    const url = `${window.location.origin}/u/${portfolio.slug}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="min-h-screen bg-shell text-ink">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">Creator Dashboard</h1>
            <p className="mt-1 text-sm text-ink/65">
              Manage your live portfolio, sync GitHub updates, and track engagement.
            </p>
          </div>
          <Link
            href="/app/generate"
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-ink hover:bg-primary/90"
          >
            <Sparkles className="h-4 w-4" />
            {portfolio ? 'Regenerate from GitHub' : 'Generate Portfolio'}
          </Link>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-danger/40 bg-danger/10 p-3.5 text-sm text-danger">
            {error}
          </div>
        )}
        {feedback && (
          <div className="mt-4 rounded-xl border border-accent/40 bg-accent/10 p-3.5 text-sm text-accent">
            {feedback}
          </div>
        )}

        {loading ? (
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-32 animate-pulse rounded-2xl border border-white/10 bg-surface"
              />
            ))}
          </div>
        ) : !portfolio ? (
          <div className="mt-10 rounded-2xl border border-dashed border-white/20 bg-surface p-10 text-center">
            <Sparkles className="mx-auto h-10 w-10 text-accent" />
            <h2 className="mt-4 text-xl font-semibold text-white">
              No portfolio generated yet
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-ink/70">
              Enter your GitHub username to fetch your repositories, rank your
              best work, and generate AI-powered descriptions.
            </p>
            <Link
              href="/app/generate"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-ink"
            >
              Start Generation
            </Link>
          </div>
        ) : (
          <div className="mt-8 space-y-6">
            {portfolio.status === 'TAKEN_DOWN' && (
              <div className="flex items-start gap-3 rounded-xl border border-danger/40 bg-danger/10 p-4 text-sm text-danger">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="font-semibold">Portfolio Taken Down by Admin</p>
                  <p className="mt-1 text-xs opacity-90">
                    Reason: {portfolio.takedownReason}
                  </p>
                </div>
              </div>
            )}

            {portfolio.aiPendingRetry && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-300">
                AI descriptions pending — fallback repository descriptions were
                used. Configure GROQ_API_KEY and regenerate or edit manually.
              </div>
            )}

            {/* Status & Quick Actions */}
            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-2xl border border-white/10 bg-surface p-6 md:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="text-xs uppercase tracking-wider text-ink/50">
                      Portfolio Status
                    </span>
                    <div className="mt-1 flex items-center gap-2.5">
                      <h2 className="text-xl font-bold text-white">
                        {portfolio.displayName || portfolio.githubUsername}
                      </h2>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          portfolio.status === 'PUBLISHED'
                            ? 'bg-accent/15 text-accent'
                            : portfolio.status === 'TAKEN_DOWN'
                              ? 'bg-danger/15 text-danger'
                              : 'bg-primary/20 text-primary'
                        }`}
                      >
                        {portfolio.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-ink/60">
                      Template:{' '}
                      <strong className="capitalize text-white">
                        {portfolio.templateId}
                      </strong>{' '}
                      · Last synced:{' '}
                      {portfolio.lastSyncedAt
                        ? new Date(portfolio.lastSyncedAt).toLocaleString()
                        : 'Never'}
                    </p>
                  </div>

                  {portfolio.status === 'PUBLISHED' && (
                    <Link
                      href={`/u/${portfolio.slug}`}
                      target="_blank"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-accent/40 bg-accent/10 px-3 py-1.5 text-xs font-semibold text-accent"
                    >
                      View Live (/u/{portfolio.slug})
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>

                <div className="mt-6 flex flex-wrap gap-2.5">
                  <Link
                    href="/app/editor"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-ink hover:bg-primary/90"
                  >
                    <Sliders className="h-4 w-4" />
                    Edit Portfolio
                  </Link>
                  <button
                    type="button"
                    onClick={handleSync}
                    disabled={syncing}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-shell px-4 py-2 text-sm font-medium text-white hover:border-primary disabled:opacity-50"
                  >
                    {syncing ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <RefreshCw className="h-4 w-4" />
                    )}
                    Sync GitHub
                  </button>
                  {portfolio.status === 'PUBLISHED' && (
                    <>
                      <a
                        href={`/u/${portfolio.slug}/resume.pdf`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-shell px-4 py-2 text-sm font-medium text-white hover:border-accent"
                      >
                        <Download className="h-4 w-4" />
                        Download PDF
                      </a>
                      <button
                        type="button"
                        onClick={handleCopyLink}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-shell px-4 py-2 text-sm font-medium text-white hover:border-white/30"
                      >
                        {copied ? (
                          <Check className="h-4 w-4 text-accent" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                        {copied ? 'Copied!' : 'Copy Link'}
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* System Quota / Cache Card */}
              <div className="rounded-2xl border border-white/10 bg-surface p-6">
                <h3 className="text-sm font-semibold text-white">
                  Last Generation Telemetry
                </h3>
                <dl className="mt-4 space-y-3 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-ink/60">GitHub API Calls</dt>
                    <dd className="font-mono font-semibold text-white">
                      {latestGen?.githubCalls ?? 0}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-ink/60">Cache Hits</dt>
                    <dd className="font-mono font-semibold text-accent">
                      {latestGen?.cacheHits ?? 0}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-ink/60">Total Views (30d)</dt>
                    <dd className="font-mono font-semibold text-white">
                      {analytics?.totals.views ?? 0}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-ink/60">Resume Downloads</dt>
                    <dd className="font-mono font-semibold text-white">
                      {analytics?.totals.resumeDownloads ?? 0}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>

            {/* Views Chart */}
            <div className="rounded-2xl border border-white/10 bg-surface p-6">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-base font-semibold text-white">
                  Portfolio Views (Last 30 Days)
                </h3>
                <Link
                  href="/app/analytics"
                  className="text-xs font-medium text-accent hover:underline"
                >
                  Full Analytics →
                </Link>
              </div>
              {analytics && analytics.viewsSeries.length > 0 ? (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={analytics.viewsSeries}>
                      <XAxis dataKey="date" stroke="#64748b" fontSize={11} />
                      <YAxis stroke="#64748b" fontSize={11} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="views"
                        stroke="#4F46E5"
                        fill="#4F46E5"
                        fillOpacity={0.25}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-sm text-ink/55">
                  Publish your portfolio and share `/u/{portfolio.slug}` to start
                  recording daily views.
                </p>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
