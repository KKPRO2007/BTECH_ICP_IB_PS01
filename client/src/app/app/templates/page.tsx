'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Eye, Loader2 } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { apiFetch, ApiClientError, getToken } from '@/lib/api';
import type { PortfolioData, TemplateKey } from '@/types/portfolio';
import { PortfolioRenderer } from '@/components/templates/PortfolioRenderer';

interface TemplateMeta {
  key: TemplateKey;
  name: string;
  description: string;
  tagline: string;
  defaultTheme: {
    accent: string;
    mode: 'light' | 'dark';
    fontPair: 'modern' | 'editorial' | 'mono';
  };
}

export default function TemplatesPage() {
  const router = useRouter();
  const [templates, setTemplates] = useState<TemplateMeta[]>([]);
  const [portfolio, setPortfolio] = useState<PortfolioData | null>(null);
  const [previewKey, setPreviewKey] = useState<TemplateKey | null>(null);
  const [applying, setApplying] = useState<string | null>(null);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!getToken()) {
      router.replace('/login');
      return;
    }
    Promise.all([
      apiFetch<{ items: TemplateMeta[] }>('/templates', { auth: false }),
      apiFetch<{ portfolio: PortfolioData | null }>('/portfolios/me'),
    ])
      .then(([tplRes, meRes]) => {
        setTemplates(tplRes.items);
        setPortfolio(meRes.portfolio);
      })
      .catch(() => {});
  }, [router]);

  async function applyTemplate(tpl: TemplateMeta) {
    setApplying(tpl.key);
    setMsg('');
    try {
      const res = await apiFetch<{ portfolio: PortfolioData }>('/portfolios/me', {
        method: 'PATCH',
        body: JSON.stringify({
          templateId: tpl.key,
          theme: tpl.defaultTheme,
        }),
      });
      setPortfolio(res.portfolio);
      setMsg(`Applied "${tpl.name}" template without losing any edits.`);
    } catch (err) {
      setMsg(err instanceof ApiClientError ? err.message : 'Failed to apply.');
    } finally {
      setApplying(null);
    }
  }

  return (
    <div className="min-h-screen bg-shell text-ink">
      <Navbar />
      <main className="w-full mx-auto max-w-[1760px] px-4 py-8 sm:px-6 lg:px-10 2xl:px-16">
        <h1 className="headline-display text-4xl text-white sm:text-5xl">Portfolio Templates</h1>
        <p className="mt-1 text-sm text-ink/65">
          Preview and switch layouts anytime. Your bio, projects, and manual edits
          stay intact.
        </p>

        {msg && (
          <div className="mt-4 rounded-xl border border-accent/40 bg-accent/10 p-3 text-sm text-accent">
            {msg}
          </div>
        )}

        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {templates.map((tpl) => {
            const isActive = portfolio?.templateId === tpl.key;
            return (
              <div
                key={tpl.key}
                className={`flex flex-col justify-between rounded-2xl border p-6 ${
                  isActive
                    ? 'border-accent bg-surface'
                    : 'border-line bg-surface'
                }`}
              >
                <div>
                  <div className="mb-4 flex h-32 items-center justify-center rounded-xl border border-line bg-shell p-4 text-center">
                    <div>
                      <p className="font-mono text-xs uppercase text-accent">
                        {tpl.key}
                      </p>
                      <p className="mt-1 text-sm font-semibold text-white">
                        {tpl.tagline}
                      </p>
                    </div>
                  </div>
                  <h2 className="text-lg font-bold text-white">{tpl.name}</h2>
                  <p className="mt-2 text-sm text-ink/70">{tpl.description}</p>
                </div>

                <div className="mt-6 flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewKey((k) => (k === tpl.key ? null : tpl.key))
                    }
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-line px-3 py-2 text-xs font-medium text-white hover:bg-white/5"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    {previewKey === tpl.key ? 'Hide Preview' : 'Preview'}
                  </button>
                  <button
                    type="button"
                    disabled={!portfolio || applying === tpl.key}
                    onClick={() => applyTemplate(tpl)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-white hover:bg-primary/90 disabled:opacity-50"
                  >
                    {applying === tpl.key ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : isActive ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : null}
                    {isActive ? 'Active' : 'Apply'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {previewKey && portfolio && (
          <div className="mt-10 overflow-hidden rounded-2xl border border-primary/50">
            <div className="flex items-center justify-between bg-surface px-4 py-2 text-xs">
              <span>
                Live Preview: <strong className="capitalize">{previewKey}</strong>
              </span>
              <button
                type="button"
                onClick={() => setPreviewKey(null)}
                className="text-ink/70 hover:text-white"
              >
                Close Preview
              </button>
            </div>
            <PortfolioRenderer
              portfolio={{
                ...portfolio,
                templateId: previewKey,
                isPreview: true,
              }}
            />
          </div>
        )}
      </main>
    </div>
  );
}
