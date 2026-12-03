'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, Clock, X } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import {
  formatDate,
  Pager,
  Panel,
  SearchBox,
  StatusPill,
  TableState,
  usePaginatedList,
} from './shared';

interface Step {
  step: string;
  status: string;
  ms: number;
}

interface AdminGeneration {
  id: string;
  username: string;
  isPreview: boolean;
  status: string;
  githubCalls: number;
  cacheHits: number;
  aiTokens: number;
  errorCode?: string;
  errorMessage?: string;
  createdAt: string;
  user?: { name: string; email: string } | null;
  steps?: Step[];
}

const STATUS_FILTERS = ['', 'COMPLETED', 'FAILED', 'RUNNING'];
const KIND_FILTERS = [
  { value: '', label: 'All' },
  { value: 'false', label: 'Creators' },
  { value: 'true', label: 'Previews' },
];

function StepTimeline({ steps }: { steps: Step[] }) {
  const total = steps.reduce((sum, s) => sum + (s.ms || 0), 0) || 1;
  return (
    <ol className="space-y-3">
      {steps.map((s) => (
        <li key={s.step}>
          <div className="flex items-center gap-2 text-sm">
            {s.status === 'done' ? (
              <Check className="h-4 w-4 text-primary" />
            ) : s.status === 'error' ? (
              <X className="h-4 w-4 text-danger" />
            ) : (
              <Clock className="h-4 w-4 text-ink/40" />
            )}
            <span className="font-mono text-xs text-ink/85">{s.step}</span>
            <span className="ml-auto font-mono text-xs text-ink/50">{s.ms} ms</span>
          </div>
          <div className="mt-1 h-1 overflow-hidden rounded-full bg-line">
            <div className="h-full bg-primary/70" style={{ width: `${Math.max(2, (s.ms / total) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ol>
  );
}

function GenerationDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const [data, setData] = useState<{ generation: AdminGeneration; durationMs: number | null } | null>(null);

  useEffect(() => {
    setData(null);
    apiFetch<{ generation: AdminGeneration; durationMs: number | null }>(`/admin/generations/${id}`)
      .then(setData)
      .catch(() => onClose());
  }, [id, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Generation details"
        onClick={(e) => e.stopPropagation()}
        className="h-full w-full max-w-md overflow-y-auto border-l border-line bg-surface p-6"
      >
        <div className="flex items-start justify-between">
          <h3 className="headline-display text-3xl text-white">Generation</h3>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-lg p-1 text-ink/60 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>
        {!data ? (
          <div className="mt-6 space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-8 animate-pulse rounded bg-surface-2" />
            ))}
          </div>
        ) : (
          <>
            <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs text-ink/50">Username</dt>
                <dd className="font-mono text-white">@{data.generation.username}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink/50">Status</dt>
                <dd>
                  <StatusPill status={data.generation.status} />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink/50">GitHub calls</dt>
                <dd className="font-mono text-white">{data.generation.githubCalls}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink/50">Cache hits</dt>
                <dd className="font-mono text-primary">{data.generation.cacheHits}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink/50">AI tokens</dt>
                <dd className="font-mono text-white">{data.generation.aiTokens}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink/50">Duration</dt>
                <dd className="font-mono text-white">
                  {data.durationMs !== null ? `${(data.durationMs / 1000).toFixed(1)} s` : '—'}
                </dd>
              </div>
            </dl>
            {data.generation.errorMessage && (
              <p role="alert" className="mt-4 rounded-lg border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
                {data.generation.errorCode}: {data.generation.errorMessage}
              </p>
            )}
            <h4 className="mt-6 text-xs uppercase tracking-widest text-ink/50">Steps</h4>
            <div className="mt-3">
              {data.generation.steps?.length ? (
                <StepTimeline steps={data.generation.steps} />
              ) : (
                <p className="text-sm text-ink/50">Visitor previews do not record steps.</p>
              )}
            </div>
          </>
        )}
      </aside>
    </div>
  );
}

export function GenerationsPanel() {
  const [status, setStatus] = useState('');
  const [kind, setKind] = useState('');
  const [openId, setOpenId] = useState('');
  const closeDrawer = useCallback(() => setOpenId(''), []);
  const list = usePaginatedList<AdminGeneration>('/admin/generations', { status, preview: kind });

  return (
    <Panel
      title="Generation log"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <SearchBox value={list.search} onChange={list.setSearch} placeholder="Search username" />
          <label className="sr-only" htmlFor="gen-status">
            Status
          </label>
          <select
            id="gen-status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-xl border border-line bg-surface-2 px-3 py-2 text-xs text-white"
          >
            {STATUS_FILTERS.map((s) => (
              <option key={s} value={s}>
                {s || 'Any status'}
              </option>
            ))}
          </select>
          <div role="tablist" aria-label="Generation kind" className="flex rounded-xl border border-line p-0.5">
            {KIND_FILTERS.map((k) => (
              <button
                key={k.value}
                type="button"
                role="tab"
                aria-selected={kind === k.value}
                onClick={() => setKind(k.value)}
                className={`rounded-lg px-3 py-1.5 text-xs transition ${
                  kind === k.value ? 'bg-primary text-primary-ink' : 'text-ink/70 hover:text-white'
                }`}
              >
                {k.label}
              </button>
            ))}
          </div>
        </div>
      }
    >
      <TableState loading={list.loading} error={list.error} empty={!list.data?.items.length}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-line text-xs uppercase tracking-wider text-ink/50">
              <tr>
                <th className="py-2 pr-4 font-medium">Username</th>
                <th className="py-2 pr-4 font-medium">By</th>
                <th className="py-2 pr-4 font-medium">Status</th>
                <th className="py-2 pr-4 font-medium">GitHub calls</th>
                <th className="py-2 pr-4 font-medium">Cache hits</th>
                <th className="py-2 font-medium">When</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {list.data?.items.map((g) => (
                <tr
                  key={g.id}
                  tabIndex={0}
                  onClick={() => setOpenId(g.id)}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setOpenId(g.id)}
                  className="cursor-pointer transition hover:bg-surface-2"
                >
                  <td className="py-3 pr-4 font-mono text-white">@{g.username}</td>
                  <td className="py-3 pr-4 text-xs text-ink/60">
                    {g.isPreview ? 'visitor preview' : g.user?.email || '—'}
                  </td>
                  <td className="py-3 pr-4">
                    <StatusPill status={g.status} />
                  </td>
                  <td className="py-3 pr-4 font-mono">{g.githubCalls}</td>
                  <td className="py-3 pr-4 font-mono text-primary">{g.cacheHits}</td>
                  <td className="py-3 text-xs text-ink/55">{formatDate(g.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {list.data && (
          <Pager page={list.page} totalPages={list.data.totalPages} total={list.data.total} onPage={list.setPage} />
        )}
      </TableState>
      {openId && <GenerationDrawer id={openId} onClose={closeDrawer} />}
    </Panel>
  );
}
