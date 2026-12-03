'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ExternalLink, RotateCcw } from 'lucide-react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { Pager, Panel, SearchBox, Spinner, StatusPill, TableState, usePaginatedList } from './shared';

interface AdminPortfolio {
  id: string;
  slug?: string;
  githubUsername: string;
  displayName: string;
  status: string;
  templateId: string;
  takedownReason: string;
  updatedAt: string;
  owner?: { name: string; email: string };
}

const MIN_REASON = 3;

export function PortfoliosPanel() {
  const list = usePaginatedList<AdminPortfolio>('/admin/portfolios');
  const [target, setTarget] = useState<AdminPortfolio | null>(null);
  const [reason, setReason] = useState('');
  const [busyId, setBusyId] = useState('');
  const [actionError, setActionError] = useState('');

  async function moderate(id: string, action: 'TAKEDOWN' | 'RESTORE', reasonText = '') {
    setBusyId(id);
    setActionError('');
    try {
      await apiFetch(`/admin/portfolios/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action, reason: reasonText }),
      });
      setTarget(null);
      setReason('');
      await list.reload();
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : 'Moderation failed.');
    } finally {
      setBusyId('');
    }
  }

  const reasonTooShort = reason.trim().length < MIN_REASON;

  return (
    <Panel
      title="Portfolios"
      actions={<SearchBox value={list.search} onChange={list.setSearch} placeholder="Search slug, user or name" />}
    >
      {actionError && (
        <p role="alert" className="mb-3 rounded-lg border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
          {actionError}
        </p>
      )}
      <TableState loading={list.loading} error={list.error} empty={!list.data?.items.length}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-line text-xs uppercase tracking-wider text-ink/50">
              <tr>
                <th className="py-2 pr-4 font-medium">Portfolio</th>
                <th className="py-2 pr-4 font-medium">Owner</th>
                <th className="py-2 pr-4 font-medium">Template</th>
                <th className="py-2 pr-4 font-medium">Status</th>
                <th className="py-2 font-medium">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {list.data?.items.map((p) => (
                <tr key={p.id} className="align-top">
                  <td className="py-3 pr-4">
                    <p className="font-medium text-white">{p.displayName || p.githubUsername}</p>
                    {p.slug ? (
                      <Link
                        href={`/u/${p.slug}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 font-mono text-xs text-primary hover:underline"
                      >
                        /u/{p.slug} <ExternalLink className="h-3 w-3" />
                      </Link>
                    ) : (
                      <span className="font-mono text-xs text-ink/40">no slug yet</span>
                    )}
                  </td>
                  <td className="py-3 pr-4 text-ink/75">
                    <p>{p.owner?.name}</p>
                    <p className="text-xs text-ink/45">{p.owner?.email}</p>
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs text-ink/70">{p.templateId}</td>
                  <td className="py-3 pr-4">
                    <StatusPill status={p.status} />
                    {p.status === 'TAKEN_DOWN' && p.takedownReason && (
                      <p className="mt-1 max-w-[220px] text-xs text-ink/50">“{p.takedownReason}”</p>
                    )}
                  </td>
                  <td className="py-3 text-right">
                    {p.status === 'TAKEN_DOWN' ? (
                      <button
                        type="button"
                        disabled={busyId === p.id}
                        onClick={() => moderate(p.id, 'RESTORE')}
                        className="btn-ghost px-3 py-1.5 text-xs"
                      >
                        {busyId === p.id ? <Spinner /> : <RotateCcw className="h-3.5 w-3.5" />} Restore
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setTarget(p)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-danger/40 px-3 py-1.5 text-xs font-medium text-danger transition hover:bg-danger/10"
                      >
                        <AlertTriangle className="h-3.5 w-3.5" /> Take down
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {list.data && (
          <Pager page={list.page} totalPages={list.data.totalPages} total={list.data.total} onPage={list.setPage} />
        )}
      </TableState>

      {target && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="takedown-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
          onKeyDown={(e) => e.key === 'Escape' && setTarget(null)}
        >
          <div className="glow-card w-full max-w-md p-6">
            <h3 id="takedown-title" className="headline-display text-3xl text-white">
              Take down /u/{target.slug || target.githubUsername}
            </h3>
            <p className="mt-2 text-sm text-ink/65">
              The page goes offline immediately and the owner gets a notification with this reason.
            </p>
            <label htmlFor="takedown-reason" className="mt-5 block text-xs font-medium text-ink/80">
              Reason (required)
            </label>
            <textarea
              id="takedown-reason"
              rows={3}
              autoFocus
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={300}
              placeholder="e.g. Impersonates another developer"
              className="input-dark mt-1.5 resize-none"
            />
            <p className="mt-1 text-right text-[11px] text-ink/40">{reason.length}/300</p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setTarget(null)} className="btn-ghost px-4 py-2">
                Cancel
              </button>
              <button
                type="button"
                disabled={reasonTooShort || busyId === target.id}
                onClick={() => moderate(target.id, 'TAKEDOWN', reason.trim())}
                className="inline-flex items-center gap-2 rounded-xl bg-danger px-4 py-2 text-sm font-semibold text-white transition hover:bg-danger/90 disabled:opacity-40"
              >
                {busyId === target.id && <Spinner />} Confirm takedown
              </button>
            </div>
          </div>
        </div>
      )}
    </Panel>
  );
}
