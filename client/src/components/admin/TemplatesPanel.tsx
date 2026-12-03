'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { Panel, Spinner, StatusPill } from './shared';

interface AdminTemplate {
  id: string;
  key: string;
  name: string;
  description: string;
  tagline: string;
  isActive: boolean;
  portfolios: number;
}

export function TemplatesPanel() {
  const [items, setItems] = useState<AdminTemplate[] | null>(null);
  const [busyKey, setBusyKey] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await apiFetch<{ items: AdminTemplate[] }>('/admin/templates');
      setItems(data.items);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Could not load templates.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function toggle(t: AdminTemplate) {
    setBusyKey(t.key);
    setError('');
    try {
      await apiFetch(`/admin/templates/${t.key}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !t.isActive }),
      });
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Update failed.');
    } finally {
      setBusyKey('');
    }
  }

  return (
    <Panel title="Templates">
      <p className="-mt-2 mb-4 text-sm text-ink/60">
        Hidden templates disappear from the gallery. Portfolios already using them keep rendering.
      </p>
      {error && (
        <p role="alert" className="mb-3 rounded-lg border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
          {error}
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-3">
        {items === null
          ? Array.from({ length: 3 }).map((_, i) => <div key={i} className="glow-card h-40 animate-pulse" />)
          : items.map((t) => (
              <div key={t.key} className={`glow-card p-5 ${t.isActive ? '' : 'opacity-60'}`}>
                <div className="flex items-center justify-between">
                  <h3 className="headline-display text-2xl text-white">{t.name}</h3>
                  <StatusPill status={t.isActive ? 'ACTIVE' : 'INACTIVE'} />
                </div>
                <p className="mt-1 font-mono text-xs text-ink/45">{t.key}</p>
                <p className="mt-3 line-clamp-2 text-sm text-ink/65">{t.description}</p>
                <div className="mt-4 flex items-center justify-between">
                  <span className="text-xs text-ink/55">
                    <span className="font-mono text-primary">{t.portfolios}</span> portfolios
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={t.isActive}
                    aria-label={`${t.isActive ? 'Hide' : 'Show'} ${t.name} in the gallery`}
                    disabled={busyKey === t.key}
                    onClick={() => toggle(t)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition ${
                      t.isActive ? 'bg-primary' : 'bg-line'
                    }`}
                  >
                    {busyKey === t.key ? (
                      <span className="mx-auto text-primary-ink">
                        <Spinner />
                      </span>
                    ) : (
                      <span
                        className={`inline-block h-5 w-5 rounded-full bg-shell transition ${
                          t.isActive ? 'translate-x-5' : 'translate-x-0.5'
                        }`}
                      />
                    )}
                  </button>
                </div>
              </div>
            ))}
      </div>
    </Panel>
  );
}
