'use client';

import { useEffect, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, Database, Gauge, Users } from 'lucide-react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { Panel } from './shared';

interface AdminStats {
  totalUsers: number;
  totalPortfolios: number;
  publishedPortfolios: number;
  totalGenerations: number;
  totalGithubCalls: number;
  totalCacheHits: number;
  totalAiTokens: number;
  latestQuota: { remaining: number; limit: number; tokenType: string };
}

interface QuotaPoint {
  hour: string;
  calls: number;
  APP?: number;
  USER?: number;
  ANON?: number;
}

interface QuotaSeries {
  window: string;
  points: QuotaPoint[];
  resetsInMinutes: number | null;
}

const WINDOWS = ['6h', '24h', '7d'] as const;
const TOKEN_COLORS = { APP: '#C6FF3D', USER: '#38BDF8', ANON: '#F59E0B' };

export function OverviewPanel() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [series, setSeries] = useState<QuotaSeries | null>(null);
  const [windowKey, setWindowKey] = useState<(typeof WINDOWS)[number]>('24h');
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<AdminStats>('/admin/stats')
      .then(setStats)
      .catch((err) => setError(err instanceof ApiClientError ? err.message : 'Could not load stats.'));
  }, []);

  useEffect(() => {
    apiFetch<QuotaSeries>(`/admin/quota/series?window=${windowKey}`)
      .then(setSeries)
      .catch(() => setSeries({ window: windowKey, points: [], resetsInMinutes: null }));
  }, [windowKey]);

  if (error) {
    return (
      <p role="alert" className="rounded-xl border border-danger/40 bg-danger/10 p-4 text-sm text-danger">
        {error}
      </p>
    );
  }

  const cacheRate =
    stats && stats.totalGithubCalls + stats.totalCacheHits > 0
      ? Math.round((stats.totalCacheHits / (stats.totalGithubCalls + stats.totalCacheHits)) * 100)
      : 0;
  const quotaPct = stats ? Math.round((stats.latestQuota.remaining / stats.latestQuota.limit) * 100) : 0;

  const kpis = stats
    ? [
        { icon: Users, label: 'Users', value: stats.totalUsers.toLocaleString(), hint: 'registered accounts' },
        {
          icon: Database,
          label: 'Portfolios',
          value: `${stats.publishedPortfolios} / ${stats.totalPortfolios}`,
          hint: 'published / total',
        },
        {
          icon: Activity,
          label: 'Generations',
          value: stats.totalGenerations.toLocaleString(),
          hint: `${stats.totalGithubCalls} GitHub calls · ${stats.totalCacheHits} cache hits (${cacheRate}%)`,
        },
        {
          icon: Gauge,
          label: 'GitHub quota',
          value: `${stats.latestQuota.remaining.toLocaleString()}`,
          hint: `of ${stats.latestQuota.limit.toLocaleString()} (${stats.latestQuota.tokenType} token)`,
          meter: quotaPct,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats
          ? kpis.map((kpi) => {
              const Icon = kpi.icon;
              return (
                <div key={kpi.label} className="glow-card p-5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs uppercase tracking-widest text-ink/55">{kpi.label}</p>
                    <Icon className="h-4 w-4 text-primary" />
                  </div>
                  <p className="headline-display mt-3 text-4xl text-white">{kpi.value}</p>
                  <p className="mt-1 text-xs text-ink/55">{kpi.hint}</p>
                  {kpi.meter !== undefined && (
                    <div
                      className="mt-3 h-1.5 overflow-hidden rounded-full bg-line"
                      role="meter"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={kpi.meter}
                      aria-label="GitHub quota remaining"
                    >
                      <div
                        className={`h-full ${kpi.meter < 20 ? 'bg-danger' : 'bg-primary'}`}
                        style={{ width: `${kpi.meter}%` }}
                      />
                    </div>
                  )}
                </div>
              );
            })
          : Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="glow-card h-32 animate-pulse" />
            ))}
      </div>

      <Panel
        title="GitHub quota"
        actions={
          <div className="flex items-center gap-3">
            {series?.resetsInMinutes !== null && series?.resetsInMinutes !== undefined && (
              <span className="text-xs text-ink/55">resets in {series.resetsInMinutes} min</span>
            )}
            <div role="tablist" aria-label="Quota time window" className="flex rounded-lg border border-line p-0.5">
              {WINDOWS.map((w) => (
                <button
                  key={w}
                  type="button"
                  role="tab"
                  aria-selected={windowKey === w}
                  onClick={() => setWindowKey(w)}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                    windowKey === w ? 'bg-primary text-primary-ink' : 'text-ink/70 hover:text-white'
                  }`}
                >
                  {w}
                </button>
              ))}
            </div>
          </div>
        }
      >
        {series && series.points.length === 0 ? (
          <p className="py-16 text-center text-sm text-ink/50">
            No GitHub calls in this window - everything was served from cache.
          </p>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={(series?.points || []).map((p) => ({
                  ...p,
                  label: new Date(p.hour).toLocaleString([], {
                    hour: '2-digit',
                    ...(windowKey === '7d' ? { day: '2-digit', month: 'short' } : {}),
                  }),
                }))}
              >
                <CartesianGrid stroke="#23271D" vertical={false} />
                <XAxis dataKey="label" stroke="#6b7262" fontSize={11} />
                <YAxis yAxisId="left" stroke="#6b7262" fontSize={11} />
                <YAxis yAxisId="right" orientation="right" stroke="#6b7262" fontSize={11} />
                <Tooltip
                  contentStyle={{ background: '#0E100C', border: '1px solid #23271D', borderRadius: 12 }}
                  labelStyle={{ color: '#ECEFE4' }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar yAxisId="right" dataKey="calls" name="calls / hour" fill="#C6FF3D" fillOpacity={0.15} />
                {(Object.keys(TOKEN_COLORS) as Array<keyof typeof TOKEN_COLORS>).map((token) => (
                  <Line
                    key={token}
                    yAxisId="left"
                    type="monotone"
                    dataKey={token}
                    name={`${token} remaining`}
                    stroke={TOKEN_COLORS[token]}
                    strokeWidth={2}
                    dot={{ r: 3, strokeWidth: 0, fill: TOKEN_COLORS[token] }}
                    connectNulls
                  />
                ))}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </Panel>
    </div>
  );
}
