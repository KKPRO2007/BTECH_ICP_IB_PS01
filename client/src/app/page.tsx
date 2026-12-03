'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Code2,
  FileText,
  Plus,
  RefreshCw,
  Sparkles,
  Zap,
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { ContributionSkyline } from '@/components/three';
import { HeroShowcase } from '@/components/landing/HeroShowcase';
import { RevealObserver, SpotlightEffect } from '@/components/landing/effects';

const GITHUB_USERNAME = /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/;

const MARQUEE = [
  'Paginated REST + GraphQL',
  'ETag conditional requests',
  'MongoDB TTL snapshot cache',
  'Zod-validated AI copy',
  'Live SSE progress',
  '4 distinct templates',
  'One-page ATS resume',
  'Open Graph cards',
];

const STEPS = [
  {
    icon: Zap,
    title: 'Rank',
    desc: 'Scores every non-fork repo on stars, recency, README quality, live demo and topics, then picks your top 6.',
  },
  {
    icon: Code2,
    title: 'Write',
    desc: 'Cleans messy READMEs and writes crisp 2-line descriptions and tech tags. Falls back gracefully if AI is down.',
  },
  {
    icon: RefreshCw,
    title: 'Sync',
    desc: 'Repeat views cost 0 GitHub calls. Sync merges new repos with ETags and never overwrites what you edited.',
  },
  {
    icon: FileText,
    title: 'Ship',
    desc: 'Publish to /u/your-name with a rich link preview, plus a clean single-column resume PDF with live links.',
  },
];

const TEMPLATES = [
  {
    key: 'minimal',
    name: 'Minimal',
    blurb: 'Serif headlines, white space, recruiter-friendly.',
    preview: (
      <div className="h-full rounded-lg bg-[#F7F7F2] p-3">
        <div className="h-2.5 w-1/2 rounded bg-neutral-800" />
        <div className="mt-2 h-1.5 w-3/4 rounded bg-neutral-300" />
        <div className="mt-4 space-y-1.5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-5 rounded border border-neutral-200 bg-white" />
          ))}
        </div>
      </div>
    ),
  },
  {
    key: 'bento',
    name: 'Bento',
    blurb: 'Grid cards, gradients and metrics at a glance.',
    preview: (
      <div className="grid h-full grid-cols-3 grid-rows-3 gap-1.5 rounded-lg bg-[#0E0F1A] p-2">
        <div className="col-span-2 row-span-2 rounded-md bg-gradient-to-br from-indigo-500/70 to-fuchsia-500/50" />
        <div className="rounded-md bg-white/10" />
        <div className="rounded-md bg-white/10" />
        <div className="rounded-md bg-white/10" />
        <div className="col-span-2 rounded-md bg-white/10" />
      </div>
    ),
  },
  {
    key: 'terminal',
    name: 'Terminal',
    blurb: 'Monospace, typed hero, keyboard-first.',
    preview: (
      <div className="h-full rounded-lg bg-black p-3 font-mono text-[9px] leading-relaxed text-primary">
        <p>$ whoami</p>
        <p className="text-ink/70">full-stack dev</p>
        <p>$ ls projects/</p>
        <p className="text-ink/70">gitfolio schedul-ai edge-proxy</p>
        <p>
          $ <span className="animate-pulse">▋</span>
        </p>
      </div>
    ),
  },
  {
    key: 'aurora',
    name: 'Aurora',
    blurb: 'Glowing colour field, glass cards, 3D tilt.',
    preview: (
      <div className="relative h-full overflow-hidden rounded-lg bg-[#07060E] p-3">
        <div className="absolute -left-6 -top-6 h-24 w-24 rounded-full bg-violet-500/60 blur-2xl" />
        <div className="absolute -bottom-8 right-0 h-24 w-28 rounded-full bg-fuchsia-500/40 blur-2xl" />
        <div className="relative mx-auto mt-2 h-6 w-6 rounded-full bg-white/80" />
        <div className="relative mx-auto mt-2 h-2.5 w-2/3 rounded bg-gradient-to-r from-white to-violet-400" />
        <div className="relative mt-3 grid grid-cols-2 gap-1.5">
          <div className="h-8 rounded-md border border-white/20 bg-white/10" />
          <div className="h-8 rounded-md border border-white/20 bg-white/10" />
        </div>
      </div>
    ),
  },
];

const SAMPLES = [
  {
    slug: 'kkpro2007',
    name: 'Krishna Koushik',
    template: 'Minimal',
    role: 'Full-Stack & UI Systems',
  },
  { slug: 'adigogetit', name: 'Aditya Singh', template: 'Bento', role: 'Backend & APIs' },
  { slug: 'agrimguptaa', name: 'Agrim Gupta', template: 'Terminal', role: 'Security & Admin' },
  {
    slug: 'yashi022006',
    name: 'Yashi Upadhyay',
    template: 'Aurora',
    role: 'Database Engineering',
  },
];

const STATS = [
  { value: '0', label: 'GitHub calls on a cached repeat' },
  { value: '<15s', label: 'from username to preview' },
  { value: '4', label: 'visually distinct templates' },
  { value: '1', label: 'page ATS-friendly resume' },
];

const FAQS = [
  {
    q: 'How do you avoid burning GitHub API rate limits?',
    a: 'Every snapshot is cached in MongoDB with a 24-hour TTL index, READMEs are fetched only for the top 12 pre-scored repositories, and Sync uses conditional If-None-Match ETag requests that do not count against the quota.',
  },
  {
    q: 'Will clicking Sync overwrite my manual edits?',
    a: 'Never. Every headline, bio and project description carries an isEdited flag, so Sync merges new repositories and fresh star counts while keeping everything you typed.',
  },
  {
    q: 'Is the resume PDF ATS-friendly?',
    a: 'Yes. It is a single-column, one-page PDF with selectable text, no layout tables and clickable repository and live-demo links.',
  },
  {
    q: 'Do I need to sign up to try it?',
    a: 'No. Type any username for an instant preview (3 per hour). Sign up to edit, switch templates, publish to your own URL and sync any time.',
  },
];

export default function LandingPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [error, setError] = useState('');

  function handlePreviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clean = username.trim().replace(/^@/, '');
    if (!GITHUB_USERNAME.test(clean)) {
      setError('Enter a valid GitHub username (e.g. torvalds or kkpro2007).');
      return;
    }
    setError('');
    router.push(`/preview/${encodeURIComponent(clean)}`);
  }

  return (
    <div className="grain min-h-screen bg-shell text-ink">
      <SpotlightEffect />
      <RevealObserver />
      <Navbar />

      {/* Hero */}
      <section className="relative isolate overflow-hidden border-b border-line">
        <ContributionSkyline className="absolute inset-x-0 bottom-0 -z-10 h-[52%] opacity-90 [mask-image:linear-gradient(to_bottom,transparent,black_40%)] sm:h-[62%]" />
        <div className="grid-backdrop pointer-events-none absolute inset-0 -z-20" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-t from-shell to-transparent" />

        <div className="w-full mx-auto max-w-[1760px] px-4 pb-40 pt-12 sm:px-6 sm:pb-52 sm:pt-16 lg:flex lg:min-h-[calc(100svh-65px)] lg:flex-col lg:items-start lg:justify-center lg:px-10 lg:pb-16 lg:pt-6 2xl:px-16">
          <span className="inline-flex animate-fade-up items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
            <Sparkles className="h-3.5 w-3.5" />
            GitHub → live portfolio + resume PDF in seconds
          </span>

          <h1 className="headline-display mt-5 animate-fade-up text-[13vw] text-white [animation-delay:80ms] sm:text-7xl lg:text-[clamp(4.5rem,min(8.2vw,14.5vh),9rem)]">
            Turn your <span className="text-primary">GitHub</span>
            <br />
            into a <span className="text-primary">live portfolio</span>
          </h1>

          <div className="mt-6 flex w-full flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl">
              <p className="max-w-xl animate-fade-up text-base text-ink/75 [animation-delay:160ms] sm:text-lg">
                Type a username. We rank your best repositories, turn READMEs into sharp
                descriptions, and publish a site and a one-page resume you can share today.
              </p>

              <form
                onSubmit={handlePreviewSubmit}
                noValidate
                className="mt-6 flex max-w-xl animate-fade-up flex-col gap-3 [animation-delay:240ms] sm:flex-row"
              >
                <label htmlFor="hero-username" className="sr-only">
                  GitHub username
                </label>
                <div className="relative flex-1">
                  <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-mono text-sm text-primary">
                    @
                  </span>
                  <input
                    id="hero-username"
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'hero-username-error' : undefined}
                    placeholder="torvalds"
                    className="input-dark h-14 pl-9 font-mono text-base"
                  />
                </div>
                <button type="submit" className="btn-lime h-14 px-7 text-base">
                  Generate
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
              {error ? (
                <p id="hero-username-error" role="alert" className="mt-2 text-sm text-danger">
                  {error}
                </p>
              ) : (
                <p className="mt-3 text-xs text-ink/55">
                  Free preview, 3 per hour ·{' '}
                  <Link href="/signup" className="font-medium text-primary hover:underline">
                    Sign up
                  </Link>{' '}
                  to edit, publish to /u/your-name and sync any time
                </p>
              )}
            </div>
            <HeroShowcase />
          </div>
        </div>
      </section>

      {/* Marquee */}
      <div className="overflow-hidden border-b border-line bg-primary py-3 text-primary-ink">
        <div className="flex w-max animate-marquee gap-10 whitespace-nowrap">
          {[...MARQUEE, ...MARQUEE].map((item, i) => (
            <span key={i} className="headline-display text-lg tracking-wide">
              {item} <span aria-hidden="true">✦</span>
            </span>
          ))}
        </div>
      </div>

      {/* How it works */}
      <section
        data-reveal
        className="w-full mx-auto max-w-[1760px] px-4 py-20 sm:px-6 lg:px-10 2xl:px-16"
      >
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">How it works</p>
        <h2 className="headline-display mt-3 text-5xl text-white sm:text-6xl">
          Four steps. <span className="text-primary">Zero busywork.</span>
        </h2>
        <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 2xl:gap-6">
          {STEPS.map((step, i) => {
            const Icon = step.icon;
            return (
              <li
                key={step.title}
                className="glow-card group relative overflow-hidden p-6 transition-transform duration-300 hover:-translate-y-1.5"
              >
                <span className="headline-display absolute -right-2 -top-4 text-8xl text-white/[0.04] transition group-hover:text-primary/10">
                  0{i + 1}
                </span>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-ink">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="headline-display mt-5 text-3xl text-white">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink/70">{step.desc}</p>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Templates */}
      <section data-reveal className="border-y border-line bg-surface/40 px-4 py-20 sm:px-6">
        <div className="w-full mx-auto max-w-[1760px]">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">Templates</p>
              <h2 className="headline-display mt-3 text-5xl text-white sm:text-6xl">
                Same data. <span className="text-primary">Four looks.</span>
              </h2>
            </div>
            <p className="max-w-sm text-sm text-ink/70">
              Switch templates any time without losing a word. Every one is responsive and built to
              load fast.
            </p>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {TEMPLATES.map((tpl) => (
              <div key={tpl.key} className="glow-card p-4">
                <div className="aspect-[4/3]">{tpl.preview}</div>
                <div className="mt-4 flex items-baseline justify-between">
                  <h3 className="headline-display text-3xl text-white">{tpl.name}</h3>
                  <span className="font-mono text-[11px] text-ink/50">{tpl.key}</span>
                </div>
                <p className="mt-1 text-sm text-ink/70">{tpl.blurb}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Sample portfolios */}
      <section
        data-reveal
        className="w-full mx-auto max-w-[1760px] px-4 py-20 sm:px-6 lg:px-10 2xl:px-16"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <h2 className="headline-display text-5xl text-white sm:text-6xl">
            Live <span className="text-primary">portfolios</span>
          </h2>
          <Link
            href="/signup"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            Build yours <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SAMPLES.map((sample) => (
            <Link
              key={sample.slug}
              href={`/u/${sample.slug}`}
              className="glow-card group flex flex-col p-5 transition-transform duration-300 hover:-translate-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="rounded-md border border-primary/30 bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                  {sample.template}
                </span>
                <ArrowUpRight className="h-4 w-4 text-ink/40 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`https://github.com/${sample.slug}.png?size=96`}
                alt={`GitHub avatar of ${sample.name}`}
                width={48}
                height={48}
                loading="lazy"
                className="mt-6 h-12 w-12 rounded-full border border-primary/40 object-cover grayscale transition group-hover:grayscale-0"
              />
              <h3 className="mt-4 text-lg font-semibold text-white">{sample.name}</h3>
              <p className="text-sm text-ink/65">{sample.role}</p>
              <p className="mt-auto pt-6 font-mono text-xs text-primary">/u/{sample.slug}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Stats */}
      <section data-reveal className="border-y border-line bg-surface/40 px-4 py-14 sm:px-6">
        <dl className="w-full mx-auto grid max-w-[1760px] grid-cols-2 gap-8 lg:grid-cols-4">
          {STATS.map((stat) => (
            <div key={stat.label}>
              <dt className="sr-only">{stat.label}</dt>
              <dd className="headline-display text-6xl text-primary">{stat.value}</dd>
              <dd className="mt-2 text-sm text-ink/70">{stat.label}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* FAQ */}
      <section data-reveal className="mx-auto max-w-3xl px-4 py-20 sm:px-6">
        <h2 className="headline-display text-center text-5xl text-white">FAQ</h2>
        <div className="mt-10 space-y-3">
          {FAQS.map((item) => (
            <details
              key={item.q}
              className="glow-card group p-5 [&_summary::-webkit-details-marker]:hidden"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-white">
                {item.q}
                <Plus className="h-4 w-4 shrink-0 text-primary transition group-open:rotate-45" />
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-ink/70">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section data-reveal className="px-4 pb-20 sm:px-6">
        <div className="w-full relative mx-auto max-w-[1760px] overflow-hidden rounded-3xl bg-primary px-6 py-14 text-primary-ink sm:px-12">
          <h2 className="headline-display max-w-2xl text-5xl sm:text-7xl">
            Your portfolio is one username away.
          </h2>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 rounded-xl bg-primary-ink px-6 py-3 text-sm font-semibold text-primary transition hover:opacity-90"
            >
              Get started free <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/u/kkpro2007"
              className="inline-flex items-center gap-2 rounded-xl border border-primary-ink/30 px-6 py-3 text-sm font-semibold transition hover:bg-primary-ink/10"
            >
              See an example
            </Link>
          </div>
        </div>
      </section>

      <footer className="overflow-hidden border-t border-line px-4 pt-10 sm:px-6 lg:px-10">
        <div className="flex flex-col justify-between gap-3 text-xs text-ink/50 sm:flex-row">
          <span>GitFolio · PS01 GitHub → Portfolio Generator · B.Tech ICP Section IB</span>
          <span>Generated from public GitHub data.</span>
        </div>
        <p
          aria-hidden="true"
          className="headline-display text-outline -mb-[0.18em] mt-6 select-none text-center text-[22vw] leading-none"
        >
          GitFolio
        </p>
      </footer>
    </div>
  );
}
