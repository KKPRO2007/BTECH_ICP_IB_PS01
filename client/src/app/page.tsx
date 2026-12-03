'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowRight,
  Sparkles,
  Zap,
  ShieldCheck,
  FileText,
  RefreshCw,
  Code2,
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';

const SAMPLES = [
  {
    slug: 'kkpro2007',
    name: 'Krishna Koushik',
    template: 'Minimal Editorial',
    role: 'Full-Stack & UI Systems',
  },
  {
    slug: 'adigogetit',
    name: 'Aditya Singh',
    template: 'Bento Grid',
    role: 'Backend & Distributed APIs',
  },
  {
    slug: 'agrimguptaa',
    name: 'Agrim Gupta',
    template: 'Terminal Dev',
    role: 'Security & PDF Pipelines',
  },
];

const FAQS = [
  {
    q: 'How do you avoid burning GitHub API rate limits?',
    a: 'Every snapshot is cached in MongoDB with a 24-hour TTL index, READMEs are fetched only for the top 12 pre-scored repositories, and Sync uses conditional If-None-Match ETag requests.',
  },
  {
    q: 'Will clicking Sync overwrite my manual edits?',
    a: 'Never. Every headline, bio, and project description carries an isEdited flag so Sync merges new repositories and fresh star counts while preserving everything you edited.',
  },
  {
    q: 'Is the resume PDF ATS-friendly?',
    a: 'Yes. Generated via @react-pdf/renderer as a clean single-column, one-page PDF with selectable text, zero layout tables, and clickable repo/live links.',
  },
];

export default function LandingPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [error, setError] = useState('');

  function handlePreviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clean = username.trim().replace(/^@/, '');
    if (!/^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/.test(clean)) {
      setError('Enter a valid GitHub username (e.g. torvalds or kkpro2007).');
      return;
    }
    setError('');
    router.push(`/preview/${encodeURIComponent(clean)}`);
  }

  return (
    <div className="min-h-screen bg-shell text-ink">
      <Navbar />

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-white/10 px-4 py-16 sm:px-6 sm:py-24">
        <div className="pointer-events-none absolute left-1/2 top-0 h-80 w-80 -translate-x-1/2 rounded-full bg-primary/20 blur-3xl" />
        <div className="relative mx-auto max-w-4xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/10 px-3 py-1 text-xs font-medium text-accent">
            <Sparkles className="h-3.5 w-3.5" />
            GitHub → Live Portfolio + ATS Resume PDF in &lt; 20s
          </span>

          <h1 className="mt-6 text-4xl font-bold tracking-tight text-white sm:text-6xl">
            Your GitHub already holds your best portfolio.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base text-ink/75 sm:text-lg">
            Type any GitHub username. We rank your top repositories, turn raw
            READMEs into crisp AI summaries, render 3 distinct templates, and
            compile a one-page ATS resume PDF.
          </p>

          <form
            onSubmit={handlePreviewSubmit}
            className="mx-auto mt-8 flex max-w-xl flex-col gap-3 sm:flex-row"
          >
            <div className="flex-1">
              <label htmlFor="hero-username" className="sr-only">
                GitHub Username
              </label>
              <input
                id="hero-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter GitHub username (e.g. torvalds)"
                className="w-full rounded-xl border border-white/15 bg-surface px-4 py-3.5 text-sm text-white placeholder:text-ink/40 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-sm font-semibold text-primary-ink transition hover:bg-primary/90"
            >
              Generate Preview
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
          {error && <p className="mt-2 text-xs text-danger">{error}</p>}
          <p className="mt-3 text-xs text-ink/50">
            Free instant preview (3/hour) ·{' '}
            <Link href="/signup" className="text-accent hover:underline">
              Sign up
            </Link>{' '}
            to edit, customize templates, publish to /u/your-slug &amp; sync anytime
          </p>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="text-center text-2xl font-bold text-white sm:text-3xl">
          Engineered for speed, accuracy &amp; quota safety
        </h2>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Zap,
              title: '1. Ranked Selection',
              desc: 'Scores non-fork repos by stars, recency, README quality, live demo & topics to pick your top 6.',
            },
            {
              icon: Code2,
              title: '2. Groq AI Copy',
              desc: 'Cleans READMEs and generates Zod-validated 2-line descriptions & tech tags with automatic fallback.',
            },
            {
              icon: RefreshCw,
              title: '3. Safe ETag Sync',
              desc: 'Cached snapshots serve repeat views in 0 API calls; Sync merges updates without wiping edits.',
            },
            {
              icon: FileText,
              title: '4. One-Page ATS PDF',
              desc: 'Exports your edited profile & featured projects into a clean, clickable single-column resume PDF.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-white/10 bg-surface p-6"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-primary">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm text-ink/70">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Template Gallery & Sample Portfolios */}
      <section className="border-y border-white/10 bg-surface/40 px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-2xl font-bold text-white sm:text-3xl">
                3 Distinct Templates. Live Sample Portfolios.
              </h2>
              <p className="mt-2 text-sm text-ink/70">
                Switch anytime between Minimal, Bento, and Terminal without losing
                a single word.
              </p>
            </div>
            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
            >
              Build yours now <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {SAMPLES.map((sample) => (
              <Link
                key={sample.slug}
                href={`/u/${sample.slug}`}
                className="group rounded-2xl border border-white/10 bg-surface p-6 transition hover:border-primary/60"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-primary/15 px-2.5 py-1 text-xs font-medium text-primary">
                    {sample.template}
                  </span>
                  <ArrowRight className="h-4 w-4 text-ink/40 transition group-hover:translate-x-1 group-hover:text-white" />
                </div>
                <h3 className="mt-4 text-lg font-semibold text-white">
                  {sample.name}
                </h3>
                <p className="mt-1 text-sm text-ink/70">{sample.role}</p>
                <p className="mt-4 font-mono text-xs text-accent">
                  /u/{sample.slug}
                </p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <h2 className="text-center text-2xl font-bold text-white">
          Frequently Asked Questions
        </h2>
        <div className="mt-8 space-y-4">
          {FAQS.map((item) => (
            <div
              key={item.q}
              className="rounded-xl border border-white/10 bg-surface p-5"
            >
              <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                <ShieldCheck className="h-4 w-4 text-accent" />
                {item.q}
              </h3>
              <p className="mt-2 text-sm text-ink/70">{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-white/10 px-4 py-8 text-center text-xs text-ink/50">
        GitFolio · PS01 GitHub → Portfolio Generator · Generated from public GitHub data.
      </footer>
    </div>
  );
}
