'use client';

import { useEffect, useState } from 'react';
import { Check, Loader2, Star } from 'lucide-react';

/** The real pipeline steps the API streams over SSE, replayed as a loop. */
const STEPS = [
  { key: 'FETCH_PROFILE', label: 'Fetching profile', meta: '1 call' },
  { key: 'FETCH_REPOS', label: '34 repos found', meta: 'paginated' },
  { key: 'SCORE_REPOS', label: 'Scoring & picking 6', meta: 'formula' },
  { key: 'FETCH_READMES', label: 'Reading 12 READMEs', meta: 'top only' },
  { key: 'AI_DESCRIBE', label: 'Writing descriptions', meta: 'zod ✓' },
  { key: 'BUILD_PORTFOLIO', label: 'Building portfolio', meta: 'ready' },
];

const LANGS = [
  { name: 'TypeScript', pct: 46, color: '#C6FF3D' },
  { name: 'JavaScript', pct: 24, color: '#E4FF9A' },
  { name: 'Python', pct: 18, color: '#7A9A2E' },
  { name: 'Other', pct: 12, color: '#2F3A1E' },
];

function usePrefersReducedMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduce(mq.matches);
    const onChange = () => setReduce(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduce;
}

function GenerationTerminal() {
  const reduce = usePrefersReducedMotion();
  // index of the step currently "running"; STEPS.length means all done
  const [active, setActive] = useState(STEPS.length);

  useEffect(() => {
    if (reduce) {
      setActive(STEPS.length);
      return;
    }
    setActive(0);
    const id = window.setInterval(() => {
      // run through the steps, hold on "done" for a beat, then start over
      setActive((a) => (a >= STEPS.length + 3 ? 0 : a + 1));
    }, 700);
    return () => window.clearInterval(id);
  }, [reduce]);

  const done = Math.min(active, STEPS.length);

  return (
    <div className="glow-card w-[300px] overflow-hidden p-0 font-mono text-[11px]">
      <div className="flex items-center gap-1.5 border-b border-line bg-surface-2 px-4 py-2.5">
        <span className="h-2.5 w-2.5 rounded-full bg-danger/70" />
        <span className="h-2.5 w-2.5 rounded-full bg-yellow-400/70" />
        <span className="h-2.5 w-2.5 rounded-full bg-primary/80" />
        <span className="ml-2 text-ink/50">GET /generations/:id/stream</span>
      </div>
      <ol className="space-y-1.5 px-4 py-3">
        {STEPS.map((step, i) => {
          const state = i < done ? 'done' : i === active ? 'running' : 'pending';
          return (
            <li key={step.key} className="flex items-center gap-2.5">
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                  state === 'done'
                    ? 'border-primary bg-primary text-primary-ink'
                    : state === 'running'
                      ? 'border-primary/60 text-primary'
                      : 'border-line text-ink/30'
                }`}
              >
                {state === 'done' ? (
                  <Check className="h-3 w-3" />
                ) : state === 'running' ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : null}
              </span>
              <span className={state === 'pending' ? 'text-ink/35' : 'text-ink/90'}>
                {step.label}
              </span>
              <span className="ml-auto text-[10px] text-ink/40">{step.meta}</span>
            </li>
          );
        })}
      </ol>
      <div className="flex items-center justify-between border-t border-line px-4 py-2.5 text-[11px]">
        <span className="text-ink/50">githubCalls</span>
        <span className="text-primary">{done === STEPS.length ? '9 · cache next: 0' : '…'}</span>
      </div>
    </div>
  );
}

function PortfolioCard() {
  return (
    <div className="glow-card w-[270px] p-4">
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="https://github.com/KKPRO2007.png?size=96"
          alt="Avatar of the sample creator"
          width={44}
          height={44}
          loading="lazy"
          className="h-11 w-11 rounded-full border border-primary/40 object-cover"
        />
        <div>
          <p className="text-sm font-semibold text-white">Krishna Koushik</p>
          <p className="font-mono text-[11px] text-primary">/u/kkpro2007</p>
        </div>
        <span className="ml-auto rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-ink">
          LIVE
        </span>
      </div>

      <div className="mt-3 space-y-1.5">
        {['gitfolio-studio', 'schedul-ai', 'edge-cache-proxy'].map((repo, i) => (
          <div
            key={repo}
            className="flex items-center justify-between rounded-lg border border-line bg-surface-2 px-3 py-2 text-xs"
          >
            <span className="text-ink/90">{repo}</span>
            <span className="flex items-center gap-1 text-ink/50">
              <Star className="h-3 w-3 text-primary" />
              {[84, 46, 31][i]}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-4">
        <div className="flex h-2 overflow-hidden rounded-full">
          {LANGS.map((l) => (
            <span key={l.name} style={{ width: `${l.pct}%`, background: l.color }} />
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-ink/55">
          {LANGS.map((l) => (
            <span key={l.name} className="flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: l.color }} />
              {l.name}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Two tilted, floating product cards shown beside the hero form on wide screens. */
export function HeroShowcase() {
  return (
    <div
      className="relative hidden h-[350px] w-[600px] shrink-0 [perspective:1400px] lg:block"
      aria-hidden="true"
    >
      <div className="absolute left-0 top-0 animate-float-slow [transform:rotateY(14deg)_rotateX(6deg)]">
        <GenerationTerminal />
      </div>
      <div className="absolute right-0 top-10 animate-float-slower [transform:rotateY(-12deg)_rotateX(4deg)]">
        <PortfolioCard />
      </div>
    </div>
  );
}
