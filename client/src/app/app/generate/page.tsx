'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  Circle,
  Loader2,
  XCircle,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { apiFetch, ApiClientError, getApiBaseUrl, getToken } from '@/lib/api';

interface StepState {
  step: string;
  label: string;
  status: 'pending' | 'running' | 'done' | 'error';
  ms?: number;
  detail?: string;
}

const DEFAULT_STEPS: StepState[] = [
  { step: 'FETCH_PROFILE', label: 'Fetching GitHub profile', status: 'pending' },
  { step: 'FETCH_REPOS', label: 'Scanning public repositories', status: 'pending' },
  { step: 'SCORE_REPOS', label: 'Ranking top projects', status: 'pending' },
  { step: 'FETCH_READMES', label: 'Reading candidate READMEs', status: 'pending' },
  { step: 'AI_DESCRIBE', label: 'Writing AI descriptions & bio', status: 'pending' },
  { step: 'BUILD_PORTFOLIO', label: 'Saving snapshot & portfolio', status: 'pending' },
];

function GenerateContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [username, setUsername] = useState(searchParams.get('username') || '');
  const [steps, setSteps] = useState<StepState[]>(DEFAULT_STEPS);
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [summary, setSummary] = useState<{
    githubCalls?: number;
    cacheHits?: number;
  } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!getToken()) {
      router.replace('/login');
    }
  }, [router]);

  async function startJob(e?: React.FormEvent) {
    e?.preventDefault();
    const clean = username.trim().replace(/^@/, '');
    if (!clean) {
      setError('Enter a GitHub username.');
      return;
    }

    setError('');
    setCompleted(false);
    setSummary(null);
    setRunning(true);
    setSteps(DEFAULT_STEPS.map((s) => ({ ...s, status: 'pending', ms: 0 })));

    try {
      const started = await apiFetch<{ jobId: string }>('/generations', {
        method: 'POST',
        body: JSON.stringify({ username: clean }),
      });

      const token = getToken();
      const es = new EventSource(
        `${getApiBaseUrl()}/generations/${started.jobId}/stream?token=${encodeURIComponent(token)}`
      );

      es.addEventListener('step', (ev) => {
        const data = JSON.parse((ev as MessageEvent).data);
        setSteps((prev) =>
          prev.map((item) => {
            if (item.step !== data.step) return item;
            let detail = item.detail;
            if (data.cacheHit) detail = 'Served from cache (0 GitHub calls)';
            else if (data.count !== undefined) detail = `${data.count} items`;
            else if (data.done !== undefined && data.total !== undefined)
              detail = `${data.done}/${data.total}`;
            return {
              ...item,
              status: data.status,
              ms: data.ms ?? item.ms,
              detail,
            };
          })
        );
      });

      es.addEventListener('complete', (ev) => {
        const data = JSON.parse((ev as MessageEvent).data);
        setSummary({
          githubCalls: data.githubCalls,
          cacheHits: data.cacheHits,
        });
        setRunning(false);
        setCompleted(true);
        es.close();
      });

      es.addEventListener('error', (ev) => {
        const msgEvent = ev as MessageEvent;
        if (msgEvent.data) {
          const data = JSON.parse(msgEvent.data);
          setError(data.message || 'Generation failed.');
        } else {
          setError('Connection to progress stream interrupted.');
        }
        setRunning(false);
        es.close();
      });
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Could not start generation.'
      );
      setRunning(false);
    }
  }

  return (
    <div className="min-h-screen bg-shell text-ink">
      <Navbar />
      <main className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-white/10 bg-surface p-7 shadow-xl">
          <div className="flex items-center gap-2 text-accent">
            <Sparkles className="h-5 w-5" />
            <span className="text-xs font-semibold uppercase tracking-wider">
              Live Pipeline
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-bold text-white">
            Generate from GitHub Username
          </h1>
          <p className="mt-1 text-sm text-ink/70">
            Repeat runs within 24h reuse the cached snapshot with 0 GitHub API
            calls.
          </p>

          <form onSubmit={startJob} className="mt-6 flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="GitHub username (e.g. kkpro2007)"
              disabled={running}
              className="flex-1 rounded-xl border border-white/15 bg-shell px-4 py-3 text-sm text-white focus:border-primary focus:outline-none"
            />
            <button
              type="submit"
              disabled={running}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-ink hover:bg-primary/90 disabled:opacity-60"
            >
              {running && <Loader2 className="h-4 w-4 animate-spin" />}
              {running ? 'Generating...' : 'Run Pipeline'}
            </button>
          </form>

          {/* Vertical Checklist */}
          <ul className="mt-8 space-y-3">
            {steps.map((s) => (
              <li
                key={s.step}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-shell px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  {s.status === 'done' && (
                    <CheckCircle2 className="h-5 w-5 text-accent" />
                  )}
                  {s.status === 'running' && (
                    <Loader2 className="h-5 w-5 animate-spin text-primary" />
                  )}
                  {s.status === 'error' && (
                    <XCircle className="h-5 w-5 text-danger" />
                  )}
                  {s.status === 'pending' && (
                    <Circle className="h-5 w-5 text-white/25" />
                  )}
                  <div>
                    <p className="text-sm font-medium text-white">{s.label}</p>
                    {s.detail && (
                      <p className="text-xs text-ink/55">{s.detail}</p>
                    )}
                  </div>
                </div>
                {s.ms ? (
                  <span className="font-mono text-xs text-ink/50">{s.ms}ms</span>
                ) : null}
              </li>
            ))}
          </ul>

          {error && (
            <div className="mt-6 flex items-center justify-between rounded-xl border border-danger/40 bg-danger/10 p-4 text-sm text-danger">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => startJob()}
                className="rounded-lg bg-danger px-3 py-1 text-xs font-semibold text-white"
              >
                Retry
              </button>
            </div>
          )}

          {completed && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-accent/40 bg-accent/10 p-4">
              <div className="text-sm">
                <p className="font-semibold text-accent">Portfolio Ready!</p>
                <p className="text-xs text-ink/80">
                  GitHub calls: {summary?.githubCalls ?? 0} · Cache hits:{' '}
                  {summary?.cacheHits ?? 0}
                </p>
              </div>
              <button
                type="button"
                onClick={() => router.push('/app/editor')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-black"
              >
                Open Editor
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default function GeneratePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-shell" />}>
      <GenerateContent />
    </Suspense>
  );
}
