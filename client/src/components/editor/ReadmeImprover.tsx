'use client';

import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, Loader2, Sparkles, X } from 'lucide-react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { diffLines, diffStats } from '@/lib/diff';
import type { ProjectItem } from '@/types/portfolio';

interface ChecklistItem {
  key: string;
  label: string;
  passed: boolean;
}

interface Suggestion {
  repo: string;
  original: string;
  improved: string;
  summary: string;
  changes: string[];
  before: { score: number; checklist: ChecklistItem[] };
  after: { score: number; checklist: ChecklistItem[] };
  usedFallback: boolean;
}

const STEPS = ['Fetching README from GitHub', 'Scoring sections', 'Writing a better version', 'Building the diff'];

function ScoreRing({ score, label }: { score: number; label: string }) {
  const color = score >= 80 ? '#C6FF3D' : score >= 50 ? '#F59E0B' : '#FF5A5F';
  return (
    <div className="flex items-center gap-3">
      <div
        className="grid h-14 w-14 place-items-center rounded-full"
        style={{ background: `conic-gradient(${color} ${score * 3.6}deg, #23271D 0deg)` }}
        role="img"
        aria-label={`${label} score ${score} out of 100`}
      >
        <span className="grid h-11 w-11 place-items-center rounded-full bg-surface font-mono text-sm font-bold text-white">
          {score}
        </span>
      </div>
      <span className="text-xs uppercase tracking-widest text-ink/55">{label}</span>
    </div>
  );
}

/**
 * AI-2 "Improve my README": shows the suggested README as a line diff with
 * before/after quality scores. The creator copies or downloads it and
 * commits it themselves - we never write to GitHub.
 */
export function ReadmeImprover({ project, onClose }: { project: ProjectItem; onClose: () => void }) {
  const [data, setData] = useState<Suggestion | null>(null);
  const [error, setError] = useState('');
  const [step, setStep] = useState(0);
  const [view, setView] = useState<'diff' | 'preview'>('diff');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let alive = true;
    const ticker = window.setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 1400);
    apiFetch<Suggestion>(`/portfolios/me/projects/${encodeURIComponent(project.id)}/readme`, { method: 'POST' })
      .then((res) => alive && setData(res))
      .catch((err) => alive && setError(err instanceof ApiClientError ? err.message : 'Could not improve this README.'))
      .finally(() => window.clearInterval(ticker));
    return () => {
      alive = false;
      window.clearInterval(ticker);
    };
  }, [project.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const lines = useMemo(() => (data ? diffLines(data.original, data.improved) : []), [data]);
  const stats = diffStats(lines);

  async function copy() {
    if (!data) return;
    await navigator.clipboard.writeText(data.improved);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  function download() {
    if (!data) return;
    const url = URL.createObjectURL(new Blob([data.improved], { type: 'text/markdown' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'README.md';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="readme-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-full w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-line bg-surface"
      >
        <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
          <div>
            <p className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.2em] text-primary">
              <Sparkles className="h-3.5 w-3.5" /> Improve my README
            </p>
            <h2 id="readme-title" className="headline-display mt-1 text-3xl text-white">
              {project.title}
            </h2>
            {data && <p className="font-mono text-xs text-ink/50">github.com/{data.repo}</p>}
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-lg p-1.5 text-ink/60 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </header>

        {!data && !error && (
          <ol className="space-y-3 px-6 py-10" aria-live="polite">
            {STEPS.map((label, i) => (
              <li key={label} className={`flex items-center gap-3 text-sm ${i <= step ? 'text-white' : 'text-ink/35'}`}>
                {i < step ? (
                  <Check className="h-4 w-4 text-primary" />
                ) : i === step ? (
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                ) : (
                  <span className="h-4 w-4 rounded-full border border-line" />
                )}
                {label}
              </li>
            ))}
          </ol>
        )}

        {error && (
          <p role="alert" className="m-6 rounded-xl border border-danger/40 bg-danger/10 p-4 text-sm text-danger">
            {error}
          </p>
        )}

        {data && (
          <>
            <div className="grid gap-5 border-b border-line px-6 py-5 md:grid-cols-[auto_1fr]">
              <div className="flex items-center gap-4">
                <ScoreRing score={data.before.score} label="Before" />
                <span className="text-ink/40">→</span>
                <ScoreRing score={data.after.score} label="After" />
              </div>
              <div>
                <p className="text-sm text-white">{data.summary}</p>
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {data.changes.map((c) => (
                    <li key={c} className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-[11px] text-primary">
                      {c}
                    </li>
                  ))}
                </ul>
                {data.usedFallback && (
                  <p className="mt-2 text-xs text-ink/50">AI was unavailable, so missing sections were added from a template.</p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3">
              <div role="tablist" aria-label="View" className="flex rounded-xl border border-line p-0.5">
                {(['diff', 'preview'] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    role="tab"
                    aria-selected={view === v}
                    onClick={() => setView(v)}
                    className={`rounded-lg px-3 py-1 text-xs capitalize ${view === v ? 'bg-primary text-primary-ink' : 'text-ink/70'}`}
                  >
                    {v === 'diff' ? `Diff  +${stats.added} −${stats.removed}` : 'New README'}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={copy} className="btn-ghost px-3 py-1.5 text-xs">
                  {copied ? <Check className="h-3.5 w-3.5 text-primary" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button type="button" onClick={download} className="btn-lime px-3 py-1.5 text-xs">
                  <Download className="h-3.5 w-3.5" /> README.md
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-auto border-t border-line bg-shell font-mono text-[12px] leading-relaxed">
              {view === 'diff' ? (
                <table className="w-full border-collapse">
                  <tbody>
                    {lines.map((l, idx) => (
                      <tr
                        key={idx}
                        className={l.type === 'add' ? 'bg-primary/10' : l.type === 'del' ? 'bg-danger/10' : ''}
                      >
                        <td className="w-10 select-none px-2 text-right text-ink/30">{l.type !== 'add' ? l.a : ''}</td>
                        <td className="w-10 select-none px-2 text-right text-ink/30">{l.type !== 'del' ? l.b : ''}</td>
                        <td
                          className={`w-5 select-none text-center ${
                            l.type === 'add' ? 'text-primary' : l.type === 'del' ? 'text-danger' : 'text-ink/20'
                          }`}
                        >
                          {l.type === 'add' ? '+' : l.type === 'del' ? '−' : ' '}
                        </td>
                        <td className={`whitespace-pre-wrap break-all pr-4 ${l.type === 'del' ? 'text-ink/50 line-through' : 'text-ink/90'}`}>
                          {l.text || ' '}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <pre className="whitespace-pre-wrap p-5 text-ink/90">{data.improved}</pre>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
