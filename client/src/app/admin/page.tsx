'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts';
import { Shield, AlertTriangle, RotateCcw, Loader2 } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { apiFetch, ApiClientError, getToken } from '@/lib/api';

interface AdminStats {
  totalUsers: number;
  totalPortfolios: number;
  publishedPortfolios: number;
  totalGenerations: number;
  totalGithubCalls: number;
  totalCacheHits: number;
  latestQuota: { remaining: number; limit: number; tokenType: string };
}

interface QuotaSample {
  id: string;
  tokenType: string;
  remaining: number;
  sampledAt: string;
}

interface AdminPortfolio {
  id: string;
  slug: string;
  githubUsername: string;
  status: string;
  takedownReason: string;
  owner: { name: string; email: string };
}

interface AdminGeneration {
  id: string;
  username: string;
  status: string;
  githubCalls: number;
  cacheHits: number;
  aiTokens: number;
  createdAt: string;
}

export default function AdminPage() {
  const router = useRouter();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [quota, setQuota] = useState<QuotaSample[]>([]);
  const [portfolios, setPortfolios] = useState<AdminPortfolio[]>([]);
  const [generations, setGenerations] = useState<AdminGeneration[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [takedownTarget, setTakedownTarget] = useState<AdminPortfolio | null>(
    null
  );
  const [reason, setReason] = useState('');

  async function loadAll() {
    setLoading(true);
    setError('');
    try {
      const [s, q, p, g] = await Promise.all([
        apiFetch<AdminStats>('/admin/stats'),
        apiFetch<{ items: QuotaSample[] }>('/admin/quota'),
        apiFetch<{ items: AdminPortfolio[] }>('/admin/portfolios?limit=20'),
        apiFetch<{ items: AdminGeneration[] }>('/admin/generations?limit=20'),
      ]);
      setStats(s);
      setQuota(q.items);
      setPortfolios(p.items);
      setGenerations(g.items);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        router.replace('/login');
        return;
      }
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Admin access required.'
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
    loadAll();
  }, [router]);

  async function submitModeration(
    id: string,
    action: 'TAKEDOWN' | 'RESTORE',
    reasonText = ''
  ) {
    try {
      await apiFetch(`/admin/portfolios/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action, reason: reasonText }),
      });
      setTakedownTarget(null);
      setReason('');
      loadAll();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Moderation failed.'
      );
    }
  }

  return (
    <div className="min-h-screen bg-shell text-ink">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex items-center gap-2">
          <Shield className="h-6 w-6 text-accent" />
          <h1 className="text-2xl font-bold text-white">Admin Console</h1>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-danger/40 bg-danger/10 p-4 text-sm text-danger">
            {error}
          </div>
        )}

        {loading ? (
          <div className="mt-10 flex justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : stats ? (
          <div className="mt-6 space-y-6">
            {/* KPIs */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: 'Total Users', value: stats.totalUsers },
                {
                  label: 'Published / Total Portfolios',
                  value: `${stats.publishedPortfolios} / ${stats.totalPortfolios}`,
                },
                {
                  label: 'GitHub Calls / Cache Hits',
                  value: `${stats.totalGithubCalls} / ${stats.totalCacheHits}`,
                },
                {
                  label: 'Remaining GitHub Quota',
                  value: `${stats.latestQuota.remaining.toLocaleString()} / ${stats.latestQuota.limit.toLocaleString()}`,
                },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-2xl border border-white/10 bg-surface p-5"
                >
                  <p className="text-xs text-ink/60">{kpi.label}</p>
                  <p className="mt-1 font-mono text-xl font-bold text-white">
                    {kpi.value}
                  </p>
                </div>
              ))}
            </div>

            {/* Quota Usage Chart */}
            <div className="rounded-2xl border border-white/10 bg-surface p-6">
              <h2 className="mb-4 text-base font-semibold text-white">
                GitHub API Remaining Quota History
              </h2>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={quota.map((q) => ({
                      time: new Date(q.sampledAt).toLocaleTimeString(),
                      remaining: q.remaining,
                    }))}
                  >
                    <XAxis dataKey="time" stroke="#64748b" fontSize={11} />
                    <YAxis stroke="#64748b" fontSize={11} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="remaining"
                      stroke="#A3E635"
                      fill="#A3E635"
                      fillOpacity={0.2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Portfolios Moderation Table */}
            <div className="rounded-2xl border border-white/10 bg-surface p-6">
              <h2 className="mb-4 text-base font-semibold text-white">
                Portfolios &amp; Takedown Control
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 text-ink/55">
                    <tr>
                      <th className="py-2 pr-4">Slug</th>
                      <th className="py-2 pr-4">Owner</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2 pr-4">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {portfolios.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 pr-4 font-mono text-white">
                          /u/{p.slug}
                        </td>
                        <td className="py-3 pr-4 text-ink/75">
                          {p.owner?.email}
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`rounded-full px-2 py-0.5 font-semibold ${
                              p.status === 'PUBLISHED'
                                ? 'bg-accent/15 text-accent'
                                : p.status === 'TAKEN_DOWN'
                                  ? 'bg-danger/15 text-danger'
                                  : 'bg-white/10 text-white'
                            }`}
                          >
                            {p.status}
                          </span>
                        </td>
                        <td className="py-3 pr-4">
                          {p.status === 'TAKEN_DOWN' ? (
                            <button
                              type="button"
                              onClick={() => submitModeration(p.id, 'RESTORE')}
                              className="inline-flex items-center gap-1 rounded bg-accent/20 px-2.5 py-1 text-accent"
                            >
                              <RotateCcw className="h-3 w-3" /> Restore
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setTakedownTarget(p)}
                              className="inline-flex items-center gap-1 rounded bg-danger/20 px-2.5 py-1 text-danger"
                            >
                              <AlertTriangle className="h-3 w-3" /> Take Down
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Generation Logs Table */}
            <div className="rounded-2xl border border-white/10 bg-surface p-6">
              <h2 className="mb-4 text-base font-semibold text-white">
                Recent Generation Logs
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 text-ink/55">
                    <tr>
                      <th className="py-2 pr-4">Username</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2 pr-4">GitHub Calls</th>
                      <th className="py-2 pr-4">Cache Hits</th>
                      <th className="py-2 pr-4">AI Tokens</th>
                      <th className="py-2 pr-4">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {generations.map((g) => (
                      <tr key={g.id}>
                        <td className="py-2.5 pr-4 font-mono text-white">
                          @{g.username}
                        </td>
                        <td className="py-2.5 pr-4">{g.status}</td>
                        <td className="py-2.5 pr-4 font-mono">
                          {g.githubCalls}
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-accent">
                          {g.cacheHits}
                        </td>
                        <td className="py-2.5 pr-4 font-mono">{g.aiTokens}</td>
                        <td className="py-2.5 pr-4 text-ink/60">
                          {new Date(g.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : null}

        {takedownTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
            <div className="w-full max-w-md rounded-2xl border border-white/15 bg-surface p-6">
              <h3 className="text-lg font-bold text-white">
                Take down /u/{takedownTarget.slug}
              </h3>
              <p className="mt-1 text-xs text-ink/65">
                Provide a reason. The owner will see this notice on their
                dashboard.
              </p>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for takedown..."
                className="mt-4 w-full rounded-xl border border-white/15 bg-shell p-3 text-sm text-white"
              />
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTakedownTarget(null)}
                  className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() =>
                    submitModeration(takedownTarget.id, 'TAKEDOWN', reason)
                  }
                  className="rounded-lg bg-danger px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Confirm Takedown
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
