'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { AlertCircle, ArrowRight, Loader2, Sparkles } from 'lucide-react';
import { apiFetch, ApiClientError } from '@/lib/api';
import type { PortfolioData } from '@/types/portfolio';
import { PortfolioRenderer } from '@/components/templates/PortfolioRenderer';

export default function PreviewPage() {
  const params = useParams<{ username: string }>();
  const username = decodeURIComponent(params.username || '');
  const [portfolio, setPortfolio] = useState<PortfolioData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!username) return;
    setLoading(true);
    setError('');
    apiFetch<PortfolioData>('/preview', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({ username }),
    })
      .then((data) => setPortfolio(data))
      .catch((err) => {
        if (err instanceof ApiClientError) {
          setError(err.message);
        } else {
          setError('Could not generate preview. Please try again.');
        }
      })
      .finally(() => setLoading(false));
  }, [username]);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-shell px-4 text-center">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <h1 className="mt-4 text-xl font-semibold text-white">
          Generating live preview for @{username}...
        </h1>
        <p className="mt-2 max-w-md text-sm text-ink/70">
          Fetching public profile, scoring top repositories, reading candidate
          READMEs, and summarizing with Groq AI.
        </p>
      </div>
    );
  }

  if (error || !portfolio) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-shell px-4 text-center">
        <div className="max-w-md rounded-2xl border border-danger/40 bg-surface p-8">
          <AlertCircle className="mx-auto h-10 w-10 text-danger" />
          <h1 className="mt-4 text-lg font-semibold text-white">
            Preview Unavailable
          </h1>
          <p className="mt-2 text-sm text-ink/75">{error}</p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/"
              className="rounded-lg border border-line px-4 py-2 text-sm text-white hover:bg-white/5"
            >
              Try Another Username
            </Link>
            <Link
              href={`/signup?username=${encodeURIComponent(username)}`}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-ink"
            >
              Sign Up
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Sticky Claim Banner */}
      <div className="sticky top-0 z-50 border-b border-primary/40 bg-shell/95 px-4 py-3 backdrop-blur-md">
        <div className="w-full mx-auto flex max-w-[1760px] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs sm:text-sm">
            <Sparkles className="h-4 w-4 text-accent" />
            <span className="text-white">
              Unsaved preview for <strong>@{portfolio.githubUsername}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="rounded-lg border border-line px-3 py-1.5 text-xs text-ink hover:bg-white/5"
            >
              Back
            </Link>
            <Link
              href={`/signup?username=${encodeURIComponent(portfolio.githubUsername)}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-1.5 text-xs font-semibold text-primary-ink hover:bg-primary/90 sm:text-sm"
            >
              Claim this portfolio
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>

      <PortfolioRenderer portfolio={portfolio} />
    </div>
  );
}
