'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Download, Terminal } from 'lucide-react';
import { sanitizeText } from '@/lib/sanitize';
import { ContributionHeatmap } from '../charts/ContributionHeatmap';
import {
  GeneratedNote,
  ProjectCover,
  ProjectLinks,
  sectionLabel,
  usePortfolioView,
  useTemplateReveal,
  type PortfolioView,
  type TemplateProps,
} from './kit';

type Line = { id: number; node: ReactNode };

const COMMANDS = ['help', 'about', 'projects', 'open', 'skills', 'contact', 'resume', 'github', 'whoami', 'ls', 'clear'];

/** Text-mode bar: ███████░░░ 46% */
function bar(pct: number, width = 18) {
  const filled = Math.round((pct / 100) * width);
  return '█'.repeat(filled) + '░'.repeat(width - filled);
}

/**
 * "Terminal" - an interactive shell. The visitor can type commands (help,
 * projects, open 2, contact, resume ...) with history and tab completion,
 * or tap the quick commands. Everything is also rendered below as plain
 * sections so screen readers, search engines and ATS see all the content.
 */
export function TerminalTemplate({ portfolio, onProjectClick }: TemplateProps) {
  const view = usePortfolioView(portfolio);
  const root = useTemplateReveal<HTMLDivElement>();
  const accent = portfolio.theme?.accent || '#A3E635';
  const light = portfolio.theme?.mode === 'light';
  const user = sanitizeText(portfolio.githubUsername || 'guest').toLowerCase();

  const [lines, setLines] = useState<Line[]>([]);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [booted, setBooted] = useState(false);
  const nextId = useRef(0);
  const screen = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const dim = light ? 'text-zinc-500' : 'text-zinc-500';
  const A = ({ children }: { children: ReactNode }) => <span style={{ color: accent }}>{children}</span>;

  function push(...nodes: ReactNode[]) {
    setLines((prev) => [...prev, ...nodes.map((node) => ({ id: nextId.current++, node }))]);
  }

  // Boot: type the welcome lines one by one (instant under reduced motion).
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const boot: ReactNode[] = [
      <span key="b1" className={dim}>
        Last login: {new Date().toDateString()} on ttys001
      </span>,
      <Neofetch key="b2" view={view} accent={accent} user={user} />,
      <span key="b3">
        Type <A>help</A> to see what I can do, or tap a command below.
      </span>,
    ];
    if (reduce) {
      push(...boot);
      setBooted(true);
      return;
    }
    const timers = boot.map((node, i) => window.setTimeout(() => push(node), 250 + i * 450));
    timers.push(window.setTimeout(() => setBooted(true), 250 + boot.length * 450));
    return () => timers.forEach((t) => window.clearTimeout(t));
    // boot once per portfolio
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [portfolio.slug]);

  // keep the latest output in view
  useEffect(() => {
    screen.current?.scrollTo({ top: screen.current.scrollHeight, behavior: 'smooth' });
  }, [lines]);

  function run(raw: string) {
    const commandLine = raw.trim();
    push(
      <span>
        <A>{user}@gitfolio</A>:<span className="text-sky-400">~</span>$ {commandLine}
      </span>
    );
    if (!commandLine) return;
    setHistory((h) => [commandLine, ...h].slice(0, 50));
    setHistoryIndex(-1);

    const [cmd, ...args] = commandLine.split(/\s+/);
    switch (cmd.toLowerCase()) {
      case 'help':
        push(
          <div className="grid grid-cols-[7rem_1fr] gap-x-4 gap-y-0.5">
            {[
              ['about', 'who I am'],
              ['projects', 'list my featured work'],
              ['open <n>', 'details for project n'],
              ['skills', 'languages and tools'],
              ['contact', 'how to reach me'],
              ['resume', 'download my résumé'],
              ['github', 'open my GitHub profile'],
              ['clear', 'clear the screen'],
            ].map(([c, d]) => (
              <div key={c} className="contents">
                <A>{c}</A>
                <span className={dim}>{d}</span>
              </div>
            ))}
          </div>
        );
        break;
      case 'about':
      case 'whoami':
        push(
          <div>
            <p className="font-bold">{view.name}</p>
            {view.headline && <p style={{ color: accent }}>{view.headline}</p>}
            {view.bio && <p className="mt-1 max-w-2xl">{view.bio}</p>}
            {view.location && <p className={dim}>📍 {view.location}</p>}
          </div>
        );
        break;
      case 'ls':
      case 'projects':
        if (!view.projects.length) {
          push(<span className={dim}>total 0 - no public projects yet</span>);
          break;
        }
        push(
          <div>
            {view.projects.map((p, i) => (
              <p key={p.id}>
                <span className={dim}>[{i + 1}]</span> <A>{sanitizeText(p.title)}</A>{' '}
                <span className={dim}>★{p.stars || 0} · {(p.tags || []).slice(0, 3).join(', ')}</span>
              </p>
            ))}
            <p className={`mt-1 ${dim}`}>
              Run <A>open 1</A> for details.
            </p>
          </div>
        );
        break;
      case 'open':
      case 'cat': {
        const n = Number(args[0]);
        const project = view.projects[n - 1] || view.projects.find((p) => p.title.toLowerCase() === (args[0] || '').toLowerCase());
        if (!project) {
          push(<span className="text-red-400">open: no project {args[0] ? `"${args[0]}"` : ''} - try `projects`</span>);
          break;
        }
        push(
          <div className="max-w-2xl">
            <p className="font-bold" style={{ color: accent }}>
              {sanitizeText(project.title)}
            </p>
            <p>{sanitizeText(project.description?.value)}</p>
            <p className={dim}>
              tags: {(project.tags || []).join(', ') || '-'} · ★ {project.stars || 0} · forks {project.forks || 0}
            </p>
            <ProjectLinks
              project={project}
              onProjectClick={onProjectClick}
              className="mt-1 flex gap-4"
              linkClassName="underline"
              accent={accent}
              labels={{ repo: 'git clone ↗', live: 'open demo' }}
            />
          </div>
        );
        break;
      }
      case 'skills':
        push(
          <div>
            {view.languages.map((l) => (
              <p key={l.name} className="whitespace-pre">
                {l.name.padEnd(12, ' ')} <A>{bar(l.pct)}</A> {String(l.pct).padStart(3, ' ')}%
              </p>
            ))}
            {view.skills.length > 0 && <p className="mt-1">{view.skills.map((s) => `[${s}]`).join(' ')}</p>}
          </div>
        );
        break;
      case 'contact':
        push(
          <div>
            {view.links.map((l) => (
              <p key={l.href}>
                <span className={dim}>{l.kind.padEnd(7, ' ')}</span>{' '}
                <a href={l.href} target={l.kind === 'email' ? undefined : '_blank'} rel="noreferrer" className="underline" style={{ color: accent }}>
                  {l.label}
                </a>
              </p>
            ))}
          </div>
        );
        break;
      case 'resume':
        if (view.resumeHref) {
          window.open(view.resumeHref, '_blank', 'noopener');
          push(<span>Opening résumé.pdf …</span>);
        } else {
          push(<span className={dim}>résumé is available once this portfolio is published.</span>);
        }
        break;
      case 'github':
        if (view.links[0]) window.open(view.links[0].href, '_blank', 'noopener');
        push(<span>Opening GitHub …</span>);
        break;
      case 'clear':
        setLines([]);
        break;
      case 'sudo':
        push(
          <span>
            {args.join(' ') === 'hire-me' ? (
              <>
                <A>✔ Permission granted.</A> Run <A>contact</A> - I reply fast.
              </>
            ) : (
              <span className="text-red-400">{user} is not in the sudoers file. This incident will be reported.</span>
            )}
          </span>
        );
        break;
      default:
        push(
          <span className="text-red-400">
            command not found: {cmd} - type <A>help</A>
          </span>
        );
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      run(input);
      setInput('');
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const i = Math.min(historyIndex + 1, history.length - 1);
      if (history[i] !== undefined) {
        setHistoryIndex(i);
        setInput(history[i]);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const i = historyIndex - 1;
      setHistoryIndex(Math.max(-1, i));
      setInput(i >= 0 ? history[i] : '');
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const match = COMMANDS.find((c) => c.startsWith(input.trim().toLowerCase()));
      if (match) setInput(match + (match === 'open' ? ' ' : ''));
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault();
      setLines([]);
    }
  }

  const frame = light ? 'border-zinc-300 bg-white' : 'border-white/10 bg-[#0B0E14]';

  return (
    <div ref={root} className={`min-h-screen font-mono ${light ? 'bg-zinc-100 text-zinc-900' : 'bg-[#05070A] text-[#D6DEEB]'}`}>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        {/* Shell window */}
        <div
          className={`overflow-hidden rounded-2xl border shadow-2xl ${frame}`}
          style={{ boxShadow: light ? undefined : `0 0 0 1px ${accent}22, 0 30px 80px -20px ${accent}40` }}
        >
          <div className={`flex items-center justify-between border-b px-4 py-3 text-xs ${light ? 'border-zinc-200 bg-zinc-50' : 'border-white/10 bg-[#111620]'}`}>
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-[#FF5F57]" />
              <span className="h-3 w-3 rounded-full bg-[#FEBC2E]" />
              <span className="h-3 w-3 rounded-full bg-[#28C840]" />
              <span className={`ml-3 flex items-center gap-1.5 ${dim}`}>
                <Terminal className="h-3.5 w-3.5" style={{ color: accent }} />
                {user}@gitfolio: ~ — zsh
              </span>
            </div>
            {view.resumeHref && (
              <a
                href={view.resumeHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-semibold text-black"
                style={{ background: accent }}
              >
                <Download className="h-3.5 w-3.5" /> resume.pdf
              </a>
            )}
          </div>

          <div
            ref={screen}
            role="log"
            aria-live="polite"
            aria-label="Terminal output"
            onClick={() => inputRef.current?.focus()}
            className="h-[min(70vh,560px)] cursor-text space-y-2 overflow-y-auto p-5 text-[13px] leading-relaxed sm:p-7 sm:text-sm"
          >
            {lines.map((line) => (
              <div key={line.id}>{line.node}</div>
            ))}
            {booted && (
              <label className="flex items-center gap-2">
                <span className="shrink-0">
                  <A>{user}@gitfolio</A>:<span className="text-sky-400">~</span>$
                </span>
                <span className="sr-only">Type a command, for example help</span>
                <input
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={onKeyDown}
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  className="w-full bg-transparent outline-none focus-visible:outline-none"
                  style={{ caretColor: accent }}
                />
              </label>
            )}
            {!booted && <span className="tpl-cursor" aria-hidden="true" />}
          </div>

          {/* Quick commands (great on phones) */}
          <div className={`flex flex-wrap gap-2 border-t px-4 py-3 ${light ? 'border-zinc-200' : 'border-white/10'}`}>
            {['help', 'about', 'projects', 'skills', 'contact'].map((c) => (
              <button
                key={c}
                type="button"
                disabled={!booted}
                onClick={() => run(c)}
                className={`rounded-md border px-3 py-1 text-xs transition disabled:opacity-40 ${
                  light ? 'border-zinc-300 hover:bg-zinc-100' : 'border-white/15 hover:bg-white/5'
                }`}
              >
                <span style={{ color: accent }}>$</span> {c}
              </button>
            ))}
          </div>
        </div>

        {/* Readable "man page" - the same content without the shell */}
        <section className="mt-16">
          <h2 data-tpl-reveal className="text-sm uppercase tracking-[0.3em]" style={{ color: accent }}>
            ~/projects
          </h2>
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            {view.projects.map((p, i) => (
              <article
                key={p.id}
                data-tpl-reveal
                className={`group overflow-hidden rounded-xl border transition hover:-translate-y-1 ${frame}`}
              >
                <div className="relative h-32 overflow-hidden">
                  <ProjectCover seed={p.title} accent={accent} className="h-full w-full opacity-80 transition group-hover:opacity-100" />
                  <span className="absolute left-3 top-3 rounded bg-black/60 px-2 py-0.5 text-[11px] text-white">[{i + 1}]</span>
                </div>
                <div className="p-5">
                  <h3 className="text-base font-bold" style={{ color: accent }}>
                    ./{sanitizeText(p.title)}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed opacity-85">{sanitizeText(p.description?.value)}</p>
                  <p className={`mt-3 text-xs ${dim}`}>
                    {(p.tags || []).map((t) => `#${sanitizeText(t)}`).join(' ')} · ★ {p.stars || 0}
                  </p>
                  <ProjectLinks
                    project={p}
                    onProjectClick={onProjectClick}
                    className="mt-3 flex gap-4 text-xs"
                    linkClassName="underline"
                    accent={accent}
                    labels={{ repo: 'git ↗', live: 'demo' }}
                  />
                </div>
              </article>
            ))}
          </div>
        </section>

        <section data-tpl-reveal className="mt-16">
          <h2 className="text-sm uppercase tracking-[0.3em]" style={{ color: accent }}>
            ~/activity
          </h2>
          <div className={`mt-6 rounded-xl border p-5 ${frame}`}>
            <ContributionHeatmap
              totalContributions={portfolio.snapshot?.contributions?.totalContributions}
              weeks={portfolio.snapshot?.contributions?.weeks}
              accent={accent}
              dark={!light}
            />
          </div>
        </section>

        {view.sections.length > 0 && (
          <section className="mt-16 grid gap-6 md:grid-cols-2">
            {view.sections.map((section) => (
              <div key={section.type} data-tpl-reveal className={`rounded-xl border p-5 ${frame}`}>
                <h2 className="text-sm uppercase tracking-[0.3em]" style={{ color: accent }}>
                  ~/{sectionLabel(section.type).toLowerCase()}
                </h2>
                <ul className="mt-4 space-y-3 text-sm">
                  {section.items.map((item) => (
                    <li key={item.id}>
                      <p className="font-bold">
                        {sanitizeText(item.title)} {item.period && <span className={`font-normal ${dim}`}>({sanitizeText(item.period)})</span>}
                      </p>
                      {item.subtitle && <p className="opacity-80">{sanitizeText(item.subtitle)}</p>}
                      {item.description && <p className={`text-xs ${dim}`}>{sanitizeText(item.description)}</p>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        )}

        <GeneratedNote className={`mt-12 text-center text-xs ${dim}`} />
      </div>
    </div>
  );
}

/** neofetch-style welcome card: avatar beside key/value profile facts. */
function Neofetch({ view, accent, user }: { view: PortfolioView; accent: string; user: string }) {
  const rows: Array<[string, string]> = [
    ['Name', view.name],
    ['Role', view.headline],
    ['Location', view.location],
    ['Repos', String(view.stats.repos)],
    ['Stars', String(view.stats.stars)],
    ['Followers', String(view.stats.followers)],
    ['Stack', view.languages.slice(0, 4).map((l) => l.name).join(', ')],
  ].filter(([, v]) => v && v !== '0') as Array<[string, string]>;

  return (
    <div className="my-3 flex flex-col gap-5 sm:flex-row sm:items-center">
      {view.avatar && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={view.avatar}
          alt={`${view.name} avatar`}
          width={112}
          height={112}
          className="h-28 w-28 rounded-lg object-cover"
          style={{ outline: `2px solid ${accent}`, outlineOffset: 3 }}
        />
      )}
      <div>
        <p className="font-bold" style={{ color: accent }}>
          {user}@gitfolio
        </p>
        <p className="opacity-40">{'-'.repeat(Math.min(28, user.length + 8))}</p>
        {rows.map(([k, v]) => (
          <p key={k}>
            <span className="font-bold" style={{ color: accent }}>
              {k}
            </span>
            : {v}
          </p>
        ))}
        <p className="mt-2 flex gap-1" aria-hidden="true">
          {['#FF5F57', '#FEBC2E', '#28C840', accent, '#38BDF8', '#A78BFA'].map((c) => (
            <span key={c} className="h-3 w-6" style={{ background: c }} />
          ))}
        </p>
      </div>
    </div>
  );
}
