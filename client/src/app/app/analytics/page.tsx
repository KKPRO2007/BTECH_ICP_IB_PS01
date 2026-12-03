'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { BarChart3, Download, Eye, MousePointerClick } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { apiFetch, ApiClientError, getToken } from '@/lib/api';

interface AnalyticsData {
  totals: { views: number; resumeDownloads: number; projectClicks: number };
  viewsSeries: Array<{
    date: string;
    views: number;
    downloads: number;
    clicks: number;
  }>;
  topProjects: Array<{ projectId: string; title: string; clicks: number }>;
  referrers: Array<{ referrer: string; count: number }>;
}

export default function AnalyticsPage() {
  const router = useRouter();
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!getToken()) {
      router.replace('/login');
      return;
    }
    apiFetch<AnalyticsData>('/portfolios/me/analytics')
      .then(setData)
      .catch((err) => {
        if (err instanceof ApiClientError && err.status === 401) {
          router.replace('/login');
        }
      })
      .finally(() => setLoading(false));
  }, [router]);

  return (
    <div className="min-h-screen bg-shell text-ink">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold text-white">Portfolio Analytics</h1>
        </div>
        <p className="mt-1 text-sm text-ink/65">
          Views are deduplicated daily using a privacy-safe SHA-256 visitor hash
          (no raw IPs stored).
        </p>

        {loading ? (
          <div className="mt-8 h-64 animate-pulse rounded-2xl border border-white/10 bg-surface" />
        ) : !data ? (
          <p className="mt-8 text-sm text-ink/60">No analytics data yet.</p>
        ) : (
          <div className="mt-8 space-y-6">
            <div className="grid gap-4 sm:grid-cols-3">
              {[
                { label: 'Unique Daily Views', value: data.totals.views, icon: Eye },
                {
                  label: 'Resume PDF Downloads',
                  value: data.totals.resumeDownloads,
                  icon: Download,
                },
                {
                  label: 'Project Link Clicks',
                  value: data.totals.projectClicks,
                  icon: MousePointerClick,
                },
              ].map((kpi) => {
                const Icon = kpi.icon;
                return (
                  <div
                    key={kpi.label}
                    className="flex items-center justify-between rounded-2xl border border-white/10 bg-surface p-5"
                  >
                    <div>
                      <p className="text-xs text-ink/60">{kpi.label}</p>
                      <p className="mt-1 text-3xl font-bold text-white">
                        {kpi.value}
                      </p>
                    </div>
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 text-primary">
                      <Icon className="h-5 w-5" />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="rounded-2xl border border-white/10 bg-surface p-6">
              <h2 className="mb-4 text-base font-semibold text-white">
                Views &amp; Downloads Over Time
              </h2>
              {data.viewsSeries.length === 0 ? (
                <p className="text-sm text-ink/55">No events recorded yet.</p>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.viewsSeries}>
                      <CartesianGrid stroke="rgba(255,255,255,0.06)" />
                      <XAxis dataKey="date" stroke="#64748b" fontSize={11} />
                      <YAxis stroke="#64748b" fontSize={11} />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey="views"
                        stroke="#4F46E5"
                        strokeWidth={2}
                      />
                      <Line
                        type="monotone"
                        dataKey="downloads"
                        stroke="#A3E635"
                        strokeWidth={2}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-surface p-6">
                <h2 className="mb-4 text-base font-semibold text-white">
                  Top Clicked Projects
                </h2>
                {data.topProjects.length === 0 ? (
                  <p className="text-sm text-ink/55">No project clicks yet.</p>
                ) : (
                  <ul className="space-y-2.5 text-sm">
                    {data.topProjects.map((p) => (
                      <li
                        key={p.projectId}
                        className="flex items-center justify-between rounded-lg bg-shell px-3 py-2"
                      >
                        <span className="font-medium text-white">{p.title}</span>
                        <span className="font-mono text-xs text-accent">
                          {p.clicks} clicks
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-2xl border border-white/10 bg-surface p-6">
                <h2 className="mb-4 text-base font-semibold text-white">
                  Referrers
                </h2>
                {data.referrers.length === 0 ? (
                  <p className="text-sm text-ink/55">No referrer data yet.</p>
                ) : (
                  <ul className="space-y-2.5 text-sm">
                    {data.referrers.map((r) => (
                      <li
                        key={r.referrer}
                        className="flex items-center justify-between rounded-lg bg-shell px-3 py-2"
                      >
                        <span className="text-white">{r.referrer}</span>
                        <span className="font-mono text-xs text-ink/70">
                          {r.count}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
