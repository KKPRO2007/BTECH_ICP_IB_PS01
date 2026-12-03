'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Loader2, Search } from 'lucide-react';
import { apiFetch, ApiClientError } from '@/lib/api';

export interface Page<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/**
 * Loads one page of an admin list endpoint and re-fetches when the page,
 * search text (debounced) or extra filters change.
 */
export function usePaginatedList<T>(
  path: string,
  filters: Record<string, string> = {},
  limit = 10
) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [data, setData] = useState<Page<T> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const filterKey = JSON.stringify(filters);

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(search.trim()), 300);
    return () => window.clearTimeout(id);
  }, [search]);

  // a new search or filter always starts from page 1
  useEffect(() => setPage(1), [debounced, filterKey]);

  const reload = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (debounced) params.set('search', debounced);
    for (const [k, v] of Object.entries(JSON.parse(filterKey) as Record<string, string>)) {
      if (v) params.set(k, v);
    }
    try {
      setData(await apiFetch<Page<T>>(`${path}?${params}`));
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Could not load data.');
    } finally {
      setLoading(false);
    }
  }, [path, page, limit, debounced, filterKey]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, loading, error, page, setPage, search, setSearch, reload };
}

export function SearchBox({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <label className="relative block w-full sm:w-72">
      <span className="sr-only">{placeholder}</span>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="input-dark py-2 pl-9"
      />
    </label>
  );
}

export function Pager({
  page,
  totalPages,
  total,
  onPage,
}: {
  page: number;
  totalPages: number;
  total: number;
  onPage: (p: number) => void;
}) {
  return (
    <div className="mt-4 flex items-center justify-between text-xs text-ink/60">
      <span>{total.toLocaleString()} total</span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          className="rounded-lg border border-line p-1.5 transition hover:border-primary/60 disabled:opacity-30"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="font-mono">
          {page} / {totalPages}
        </span>
        <button
          type="button"
          aria-label="Next page"
          disabled={page >= totalPages}
          onClick={() => onPage(page + 1)}
          className="rounded-lg border border-line p-1.5 transition hover:border-primary/60 disabled:opacity-30"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

const STATUS_STYLES: Record<string, string> = {
  PUBLISHED: 'bg-primary/15 text-primary',
  COMPLETED: 'bg-primary/15 text-primary',
  READY: 'bg-sky-400/15 text-sky-300',
  RUNNING: 'bg-amber-400/15 text-amber-300',
  GENERATING: 'bg-amber-400/15 text-amber-300',
  FAILED: 'bg-danger/15 text-danger',
  TAKEN_DOWN: 'bg-danger/15 text-danger',
  ACTIVE: 'bg-primary/15 text-primary',
  INACTIVE: 'bg-danger/15 text-danger',
};

export function StatusPill({ status }: { status: string }) {
  return (
    <span
      className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${
        STATUS_STYLES[status] || 'bg-line text-ink/80'
      }`}
    >
      {status.replace('_', ' ')}
    </span>
  );
}

/** Loading / error / empty states shared by every admin table. */
export function TableState({
  loading,
  error,
  empty,
  children,
}: {
  loading: boolean;
  error: string;
  empty: boolean;
  children: ReactNode;
}) {
  if (loading) {
    return (
      <div className="space-y-2" aria-busy="true">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-10 animate-pulse rounded-lg bg-surface-2" />
        ))}
      </div>
    );
  }
  if (error) {
    return (
      <p role="alert" className="rounded-xl border border-danger/40 bg-danger/10 p-4 text-sm text-danger">
        {error}
      </p>
    );
  }
  if (empty) {
    return <p className="py-10 text-center text-sm text-ink/50">Nothing matches yet.</p>;
  }
  return <>{children}</>;
}

export function Panel({
  title,
  actions,
  children,
}: {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="glow-card p-5 sm:p-6">
      <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <h2 className="headline-display text-2xl text-white">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function Spinner() {
  return <Loader2 className="h-4 w-4 animate-spin" />;
}

export function formatDate(value?: string | null) {
  return value ? new Date(value).toLocaleString() : '—';
}
