'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownRight,
  ArrowUpRight,
  Download,
  Eye,
  FileDown,
  Loader2,
  MousePointerClick,
  Percent,
  Users,
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { apiDownload, apiFetch, ApiClientError, getToken } from '@/lib/api';

interface AnalyticsData {
  rangeDays: number;
  totals: {
    views: number;
    uniqueVisitors: number;
    resumeDownloads: number;
    projectClicks: number;
    downloadRate: number;
  };
  change: { views: number | null; resumeDownloads: number | null; projectClicks: number | null };
  viewsSeries: Array<{ date: string; views: number; downloads: number; clicks: number }>;
  topProjects: Array<{ projectId: string; title: string; clicks: number }>;
  referrers: Array<{ referrer: string; count: number }>;
}

const RANGES = [7, 30, 90] as const;
const TOOLTIP_STYLE = {
  contentStyle: { background: '#0E100C', border: '1px solid #23271D', borderRadius: 12 },
  labelStyle: { color: '#ECEFE4' },
};

function ChangeBadge({ value }: { value: number | null }) {
  if (value === null) {
    return <span className="text-[11px] text-ink/40">new</span>;
  }
  const up = value >= 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${
        up ? 'bg-primary/15 text-primary' : 'bg-danger/15 text-danger'
      }`}
      title="vs. the previous period"
    >
      <Icon className="h-3 w-3" />
      {Math.abs(value)}%
    </span>
  );
}

function shortDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString([], { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

export default function AnalyticsPage() {
  const router = useRouter();
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!getToken()) {
      router.replace('/login');
      return;
    }
    setLoading(true);
    setError('');
    apiFetch<AnalyticsData>(`/portfolios/me/analytics?days=${days}`)
      .then(setData)
      .catch((err) => {
        if (err instanceof ApiClientError && err.status === 401) router.replace('/login');
        else setError(err instanceof ApiClientError ? err.message : 'Could not load analytics.');
      })
      .finally(() => setLoading(false));
  }, [router, days]);

  async function exportCsv() {
    setDownloading(true);
    try {
      await apiDownload(`/portfolios/me/analytics.csv?days=${days}`, `analytics-${days}d.csv`);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Export failed.');
    } finally {
      setDownloading(false);
    }
  }

  const kpis = data
    ? [
        { label: 'Views', value: data.totals.views, icon: Eye, change: data.change.views },
        { label: 'Unique visitors', value: data.totals.uniqueVisitors, icon: Users },
        {
          label: 'Resume downloads',
          value: data.totals.resumeDownloads,
          icon: Download,
          change: data.change.resumeDownloads,
        },
        {
          label: 'Project clicks',
          value: data.totals.projectClicks,
          icon: MousePointerClick,
          change: data.change.projectClicks,
        },
        { label: 'Download rate', value: `${data.totals.downloadRate}%`, icon: Percent },
      ]
    : [];

  const maxReferrer = Math.max(1, ...(data?.referrers.map((r) => r.count) || [1]));
  const series = (data?.viewsSeries || []).map((d) => ({ ...d, label: shortDate(d.date) }));

  return (
    <div className="min-h-screen bg-shell text-ink">
      <Navbar />
      <main className="mx-auto w-full max-w-[1760px] px-4 py-8 sm:px-6 lg:px-10 2xl:px-16">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">Analytics</p>
            <h1 className="headline-display mt-2 text-5xl text-white sm:text-6xl">Who is looking</h1>
            <p className="mt-2 max-w-xl text-sm text-ink/60">
              A view counts once per visitor per day, using a SHA-256 hash of IP + browser + date.
              Raw IPs are never stored.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div role="tablist" aria-label="Date range" className="flex rounded-xl border border-line p-0.5">
              {RANGES.map((r) => (
                <button
                  key={r}
                  type="button"
                  role="tab"
                  aria-selected={days === r}
                  onClick={() => setDays(r)}
                  className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${
                    days === r ? 'bg-primary text-primary-ink' : 'text-ink/70 hover:text-white'
                  }`}
                >
                  {r}d
                </button>
              ))}
            </div>
            <button type="button" onClick={exportCsv} disabled={downloading || !data} className="btn-ghost px-4 py-2">
              {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
              Export CSV
            </button>
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-6 rounded-xl border border-danger/40 bg-danger/10 p-4 text-sm text-danger">
            {error}
          </p>
        )}

        {loading && !data ? (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-5" aria-busy="true">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="glow-card h-28 animate-pulse" />
            ))}
          </div>
        ) : data ? (
          <div className={`mt-8 space-y-6 transition-opacity ${loading ? 'opacity-50' : ''}`}>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              {kpis.map((kpi) => {
                const Icon = kpi.icon;
                return (
                  <div key={kpi.label} className="glow-card p-5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs uppercase tracking-widest text-ink/55">{kpi.label}</p>
                      <Icon className="h-4 w-4 text-primary" />
                    </div>
                    <div className="mt-3 flex items-end gap-2">
                      <p className="headline-display text-5xl text-white">{kpi.value}</p>
                      {'change' in kpi && <ChangeBadge value={kpi.change ?? null} />}
                    </div>
                  </div>
                );
              })}
            </div>

            <section className="glow-card p-6">
              <h2 className="headline-display text-2xl text-white">Last {days} days</h2>
              {data.totals.views + data.totals.resumeDownloads + data.totals.projectClicks === 0 ? (
                <p className="py-16 text-center text-sm text-ink/55">
                  No visits yet. Share your /u/ link to start collecting views.
                </p>
              ) : (
                <div className="mt-4 h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={series}>
                      <defs>
                        <linearGradient id="viewsFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#C6FF3D" stopOpacity={0.35} />
                          <stop offset="100%" stopColor="#C6FF3D" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="#23271D" vertical={false} />
                      <XAxis dataKey="label" stroke="#6b7262" fontSize={11} minTickGap={24} />
                      <YAxis stroke="#6b7262" fontSize={11} allowDecimals={false} />
                      <Tooltip {...TOOLTIP_STYLE} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Area type="monotone" dataKey="views" name="Views" stroke="#C6FF3D" strokeWidth={2} fill="url(#viewsFill)" />
                      <Area type="monotone" dataKey="downloads" name="Downloads" stroke="#38BDF8" strokeWidth={2} fill="transparent" />
                      <Area type="monotone" dataKey="clicks" name="Clicks" stroke="#F59E0B" strokeWidth={2} fill="transparent" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <div className="grid gap-6 lg:grid-cols-2">
              <section className="glow-card p-6">
                <h2 className="headline-display text-2xl text-white">Top projects</h2>
                {data.topProjects.length === 0 ? (
                  <p className="py-10 text-center text-sm text-ink/55">No project clicks yet.</p>
                ) : (
                  <div className="mt-4 h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data.topProjects} layout="vertical" margin={{ left: 8 }}>
                        <XAxis type="number" hide allowDecimals={false} />
                        <YAxis type="category" dataKey="title" width={130} stroke="#ECEFE4" fontSize={12} />
                        <Tooltip {...TOOLTIP_STYLE} cursor={{ fill: 'rgba(198,255,61,0.06)' }} />
                        <Bar dataKey="clicks" name="Clicks" fill="#C6FF3D" radius={[0, 6, 6, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </section>

              <section className="glow-card p-6">
                <h2 className="headline-display text-2xl text-white">Where visitors come from</h2>
                {data.referrers.length === 0 ? (
                  <p className="py-10 text-center text-sm text-ink/55">No referrer data yet.</p>
                ) : (
                  <ul className="mt-4 space-y-3">
                    {data.referrers.map((r) => (
                      <li key={r.referrer}>
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-white">{r.referrer}</span>
                          <span className="font-mono text-xs text-ink/60">{r.count}</span>
                        </div>
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line">
                          <div className="h-full rounded-full bg-primary" style={{ width: `${(r.count / maxReferrer) * 100}%` }} />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}
